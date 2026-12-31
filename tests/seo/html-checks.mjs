// Pure checks on raw server HTML (no DOM, no dependencies).
import { TENANTS, originOf } from './tenants.mjs';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, ref) => {
    if (ref[0] !== '#') return ENTITIES[ref.toLowerCase()] ?? match;
    const code = ref[1].toLowerCase() === 'x' ? parseInt(ref.slice(2), 16) : Number(ref.slice(1));
    return String.fromCodePoint(code);
  });
}

// Comments, raw-text elements (their content is not markup: Next flight data lives in
// <script>), inline SVG (has its own <title>), then ordinary tags with quoted attributes.
const TOKEN =
  /<!--[\s\S]*?-->|<(script|style|title)\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/\1\s*>|<svg\b[\s\S]*?<\/svg\s*>|<(\/?[a-z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;

function parseAttrs(source) {
  const attrs = {};
  for (const m of source.matchAll(/([^\s=/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
    attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

export function parseHtml(html) {
  const tags = [];
  let headStart = -1;
  let headEnd = -1;
  for (const m of html.matchAll(TOKEN)) {
    const name = (m[1] ?? m[4])?.toLowerCase();
    if (!name) continue;
    if (name === 'head' && headStart < 0) headStart = m.index;
    else if (name === '/head' && headEnd < 0) headEnd = m.index;
    else tags.push({ name, attrs: parseAttrs(m[2] ?? m[5] ?? ''), content: m[3] ?? '', index: m.index });
  }
  return {
    tags,
    headEnd,
    head: headStart >= 0 && headEnd > headStart ? html.slice(headStart, headEnd) : '',
  };
}

export function titleOf(html) {
  return decodeEntities(parseHtml(html).tags.find((t) => t.name === 'title')?.content ?? '');
}

/** Other tenants' hostnames / names found in `text`. */
export function foreignMarkers(text, tenant) {
  const haystack = decodeEntities(text);
  const lower = haystack.toLowerCase();
  return TENANTS.filter((other) => other.id !== tenant.id).flatMap((other) => [
    ...other.hosts.filter((host) => lower.includes(host)),
    ...other.nameMarkers.filter((name) => haystack.includes(name)),
  ]);
}

const PLACEHOLDERS = [/placeholder/i, /hello@saudi\.sa/i, /05632222222/, /XXXX/i, /\/@?saudicenter\b/i];

function collectNodes(value, out = []) {
  if (Array.isArray(value)) value.forEach((v) => collectNodes(v, out));
  else if (value && typeof value === 'object') {
    out.push(value);
    Object.values(value).forEach((v) => collectNodes(v, out));
  }
  return out;
}

function checkJsonLd(tags, tenant) {
  const problems = [];
  const scripts = tags.filter(
    (t) => t.name === 'script' && t.attrs.type?.toLowerCase() === 'application/ld+json',
  );
  if (!scripts.length) return ['[jsonld] no <script type="application/ld+json"> tag in raw HTML'];

  const nodes = [];
  for (const script of scripts) {
    let data;
    try {
      data = JSON.parse(script.content);
    } catch (error) {
      problems.push(`[jsonld] invalid JSON: ${error.message}`);
      continue;
    }
    collectNodes(data, nodes);
    const text = JSON.stringify(data);
    for (const pattern of PLACEHOLDERS) {
      if (pattern.test(text)) problems.push(`[placeholder] JSON-LD matches ${pattern}`);
    }
    for (const marker of foreignMarkers(text, tenant)) {
      problems.push(`[foreign] JSON-LD mentions "${marker}"`);
    }
  }

  const origin = originOf(tenant);
  const organizations = nodes.filter((n) => [n['@type']].flat().includes('Organization'));
  const own = organizations.some(
    (n) => (n.url === origin || n.url === `${origin}/`) && n.name === tenant.name,
  );
  if (!own) {
    const seen = organizations.map((n) => `${n.name} <${n.url}>`).join('; ') || 'none';
    problems.push(`[jsonld] no Organization "${tenant.name}" <${origin}> (found: ${seen})`);
  }
  return problems;
}

/** Returns a list of problems; empty means the page passes. */
export function checkPage({ status, headers = {}, body }, tenant, path) {
  const problems = [];
  if (status !== 200) problems.push(`[status] expected 200, got ${status}`);
  if (/noindex|\bnone\b/i.test(String(headers['x-robots-tag'] ?? ''))) {
    problems.push(`[robots] X-Robots-Tag: ${headers['x-robots-tag']}`);
  }

  const { tags, head, headEnd } = parseHtml(body);
  if (headEnd < 0) problems.push('[head] no </head>');
  const inHead = (tag) => headEnd >= 0 && tag.index < headEnd;

  const one = (label, matches) => {
    if (matches.length !== 1) problems.push(`[${label}] expected exactly one, found ${matches.length}`);
    else if (!inHead(matches[0])) problems.push(`[${label}] is after </head>`);
    return matches[0];
  };

  one('title', tags.filter((t) => t.name === 'title'));

  const canonical = one(
    'canonical',
    tags.filter((t) => t.name === 'link' && t.attrs.rel?.toLowerCase() === 'canonical'),
  );
  const origin = originOf(tenant);
  const allowed = path === '/' ? [origin, `${origin}/`] : [`${origin}${path}`];
  if (canonical && !allowed.includes(canonical.attrs.href)) {
    problems.push(`[canonical] expected ${allowed[0]}, got ${canonical.attrs.href}`);
  }

  const robots = tags.filter(
    (t) => t.name === 'meta' && ['robots', 'googlebot', 'bingbot'].includes(t.attrs.name?.toLowerCase()),
  );
  const directives = (t) => (t.attrs.content ?? '').toLowerCase().split(/[\s,]+/);
  if (robots.some((t) => directives(t).some((d) => d === 'noindex' || d === 'none'))) {
    problems.push('[robots] meta contains noindex');
  }
  const indexable = robots.filter(
    (t) => t.attrs.name.toLowerCase() === 'robots' && directives(t).includes('index'),
  );
  if (!indexable.length) problems.push('[robots] no robots meta containing "index"');
  else if (!indexable.some(inHead)) problems.push('[robots] robots meta is after </head>');

  const ogUrl = tags.find((t) => t.name === 'meta' && t.attrs.property === 'og:url')?.attrs.content;
  const ogHost = URL.canParse(ogUrl ?? '') ? new URL(ogUrl).host : null;
  if (ogHost !== tenant.host) {
    problems.push(`[og:url] expected host ${tenant.host}, got ${ogUrl ?? 'no og:url'}`);
  }

  for (const marker of foreignMarkers(head, tenant)) {
    problems.push(`[foreign] <head> mentions "${marker}"`);
  }
  problems.push(...checkJsonLd(tags, tenant));
  return problems;
}
