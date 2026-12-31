// HTTP-level tenant isolation. Modes:
//   BASE_URL=http://127.0.0.1:3100  send the real tenant Host header to that origin
//   LIVE=1                          request https://<tenant host> directly
// GET only. Does not start a server.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';
import { checkPage, foreignMarkers, parseHtml, titleOf } from './html-checks.mjs';
import { TENANTS, USER_AGENTS, originOf } from './tenants.mjs';

const LIVE = process.env.LIVE === '1';
const BASE_URL = LIVE ? null : process.env.BASE_URL;
const CONCURRENCY = 6;
const TIMEOUT_MS = 20_000;

function fail(message) {
  console.error(`\n[test:seo] ${message}\n`);
  process.exit(1);
}
if (!LIVE && !BASE_URL) fail('Set BASE_URL=http://127.0.0.1:3100 (running server) or LIVE=1.');

/* ---------------------------------------------------------------- HTTP */

let active = 0;
const waiting = [];
async function limited(fn) {
  while (active >= CONCURRENCY) await new Promise((resolve) => waiting.push(resolve));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

function send(host, path, headers) {
  const target = new URL(BASE_URL ?? `https://${host}`);
  const secure = target.protocol === 'https:';
  return new Promise((resolve, reject) => {
    const req = (secure ? https : http).request(
      {
        hostname: target.hostname,
        port: target.port || undefined,
        path,
        method: 'GET',
        headers: { accept: 'text/html,*/*', 'user-agent': USER_AGENTS['desktop Chrome'], ...headers, host },
        // Keep TLS SNI on the tenant host when BASE_URL is https.
        ...(secure ? { servername: host } : {}),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('error', reject);
        res.on('end', () =>
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }),
        );
      },
    );
    req.on('error', reject);
    req.end();
  });
}

/** One retry, for network errors and timeouts only: any HTTP response is final. */
const get = (host, path, headers = {}) =>
  limited(() => send(host, path, headers).catch(() => send(host, path, headers)));

/* ----------------------------------------------------------- Discovery */

try {
  await get(TENANTS[0].host, '/robots.txt');
} catch (error) {
  fail(
    `Server unreachable at ${BASE_URL ?? originOf(TENANTS[0])}: ${error.message || error.code}. ` +
      (BASE_URL ? 'Start it first (npm run build && npm run start -- -p 3100).' : 'Check the network.'),
  );
}

async function loadSitemap(tenant) {
  try {
    const response = await get(tenant.host, '/sitemap.xml');
    const entries = [...response.body.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, block]) => ({
      loc: block.match(/<loc>\s*([^<]*?)\s*<\/loc>/)?.[1].replaceAll('&amp;', '&'),
      lastmod: block.match(/<lastmod>\s*([^<]*?)\s*<\/lastmod>/)?.[1],
    }));
    return { status: response.status, entries, fetchedAt: Date.now() };
  } catch (error) {
    return { status: error.message, entries: [], fetchedAt: Date.now() };
  }
}

const sitemaps = new Map(await Promise.all(TENANTS.map(async (t) => [t.id, await loadSitemap(t)])));

const pathsOf = (tenant) =>
  sitemaps.get(tenant.id).entries.flatMap((e) => (URL.canParse(e.loc) ? [new URL(e.loc).pathname] : []));
const recitationIds = (tenant) =>
  pathsOf(tenant).flatMap((p) => p.match(/^\/recitations\/([^/]+)\/?$/)?.[1] ?? []);

function pagePath(tenant, kind) {
  if (kind === 'home') return '/';
  if (kind === 'recitations') return '/recitations';
  const prefix = kind === 'qiraah' ? '/qiraahs/' : '/recitations/';
  return pathsOf(tenant).find((p) => p.startsWith(prefix)) ?? null;
}

/* --------------------------------------------------------------- Tests */

const parallel = { concurrency: true };

function assertBelongsTo(response, tenant, label) {
  assert.equal(response.status, 200, `${label}: status`);
  const title = titleOf(response.body);
  assert.ok(title.includes(tenant.titleIncludes), `${label}: title is "${title}"`);
  assert.deepEqual(foreignMarkers(parseHtml(response.body).head, tenant), [], `${label}: foreign markers in <head>`);
}

async function assertNotFound(host, path) {
  const response = await get(host, path);
  assert.equal(response.status, 404, `GET ${host}${path}`);
}

for (const tenant of TENANTS) {
  describe(`${tenant.host} pages`, parallel, () => {
    test('home title', async () => {
      const title = titleOf((await get(tenant.host, '/')).body);
      assert.ok(title.includes(tenant.titleIncludes), `title is "${title}"`);
    });

    for (const kind of tenant.pageKinds) {
      const path = pagePath(tenant, kind);
      for (const [agentName, userAgent] of Object.entries(USER_AGENTS)) {
        test(`${kind} ${path ?? '(missing from sitemap)'} [${agentName}]`, async () => {
          assert.ok(path, `sitemap has no ${kind} URL`);
          const response = await get(tenant.host, path, { 'user-agent': userAgent });
          assert.deepEqual(checkPage(response, tenant, path), []);
          const title = titleOf(response.body);
          assert.ok(title.includes(tenant.titleIncludes), `title does not name the site: "${title}"`);
        });
      }
    }
  });

  describe(`${tenant.host} routing`, parallel, () => {
    test('robots.txt points only at its own sitemap', async () => {
      const response = await get(tenant.host, '/robots.txt');
      assert.equal(response.status, 200);
      const lines = [...response.body.matchAll(/^sitemap:\s*(\S+)/gim)].map((m) => m[1]);
      assert.deepEqual(lines, [`${originOf(tenant)}/sitemap.xml`]);
    });

    test('sitemap.xml: own host, at least 5 unique URLs', () => {
      const { status, entries } = sitemaps.get(tenant.id);
      assert.equal(status, 200);
      const locs = entries.map((e) => e.loc);
      assert.ok(locs.length >= 5, `only ${locs.length} URLs`);
      assert.equal(new Set(locs).size, locs.length, 'duplicate <loc>');
      assert.deepEqual(locs.filter((loc) => !loc?.startsWith(`${originOf(tenant)}/`)), [], 'foreign <loc>');
    });

    test('sitemap.xml: no lastmod equal to the current moment', () => {
      const { entries, fetchedAt } = sitemaps.get(tenant.id);
      assert.ok(entries.length, 'empty sitemap');
      const stampedNow = entries.filter(
        (e) => e.lastmod && Math.abs(fetchedAt - Date.parse(e.lastmod)) < 5 * 60_000,
      );
      assert.equal(stampedNow.length, 0, `${stampedNow.length} lastmod values are "now" (${stampedNow[0]?.lastmod})`);
    });

    const skipWww = LIVE && !tenant.wwwHasDns ? 'no DNS for this www host' : false;
    test('www 301s to the bare host keeping path and query', { skip: skipWww }, async () => {
      for (const path of ['/', '/recitations?page=2&q=a%20b']) {
        const response = await get(`www.${tenant.host}`, path);
        assert.equal(response.status, 301, `GET www.${tenant.host}${path}`);
        const actual = new URL(response.headers.location);
        const expected = new URL(path, originOf(tenant));
        assert.equal(actual.origin + actual.pathname, expected.origin + expected.pathname);
        // Compared decoded: the server may re-encode %20 as + without changing the query.
        assert.deepEqual([...actual.searchParams], [...expected.searchParams], `query: ${actual.search}`);
      }
    });

    const missing = [
      '/recitations/99999999',
      '/recitations/abc',
      '/qiraahs/no-such-qiraah',
      '/no-such-page',
      // Tenant ids, plain, percent-encoded (Next decodes them after the middleware) and nested
      ...['saudi-center', 'tahbeer', 'qiraat'].flatMap((id) => [
        `/${id}`,
        `/%${id.charCodeAt(0).toString(16)}${id.slice(1)}`,
        `/%${id.charCodeAt(0).toString(16)}${id.slice(1)}/recitations`,
      ]),
      ...(tenant.pageKinds.includes('recitations') ? [] : ['/recitations']),
    ];
    for (const path of missing) {
      test(`${path} is 404`, () => assertNotFound(tenant.host, path));
    }

    const ownIds = new Set(recitationIds(tenant));
    const foreignIds = TENANTS.filter((o) => o.id !== tenant.id).map((other) => ({
      other,
      id: recitationIds(other).find((id) => !ownIds.has(id)),
    }));

    test('sitemaps offer a foreign recitation id to probe', () => {
      assert.ok(foreignIds.some((f) => f.id), 'no other tenant has an id absent from this sitemap');
    });
    for (const { other, id } of foreignIds) {
      const skip = id ? false : `no ${other.host} id that is absent here`;
      test(`recitation of ${other.host} (${id ?? '-'}) is 404`, { skip }, () =>
        assertNotFound(tenant.host, `/recitations/${id}`),
      );
    }
  });
}

describe('unconfigured and spoofed hosts', { ...parallel, skip: LIVE ? 'BASE_URL mode only' : false }, () => {
  test('unknown host is 404 without any tenant name', async () => {
    for (const host of ['example-unknown.test', 'staging--example-unknown.test']) {
      for (const path of ['/', '/recitations', '/tahbeer']) {
        const response = await get(host, path);
        assert.equal(response.status, 404, host + path);
        assert.match(String(response.headers['x-robots-tag']), /noindex/i, host + path);
        assert.deepEqual(
          TENANTS.flatMap((t) => t.nameMarkers).filter((name) => response.body.includes(name)),
          [],
        );
      }
    }
  });

  for (const tenant of TENANTS) {
    test(`workers.dev/${tenant.id} previews that tenant only, noindex`, async () => {
      const response = await get('x-publishers-landing.itqan.workers.dev', `/${tenant.id}`);
      assertBelongsTo(response, tenant, `/${tenant.id}`);
      assert.match(String(response.headers['x-robots-tag']), /noindex/i);
      const names = [...response.body.matchAll(/<script[^>]*ld\+json[^>]*>(.*?)<\/script>/gs)].map(
        (m) => JSON.parse(m[1]).url,
      );
      assert.deepEqual(names, [originOf(tenant)]);
    });

    test(`${tenant.host}: host case, trailing dot and missing user agent`, async () => {
      const kind = tenant.pageKinds.find((k) => k !== 'home');
      const path = pagePath(tenant, kind);
      for (const host of [tenant.host.toUpperCase(), `${tenant.host}.`]) {
        assert.deepEqual(checkPage(await get(host, path), tenant, path), [], host);
      }
      assert.deepEqual(checkPage(await get(tenant.host, path, { 'user-agent': '' }), tenant, path), []);
    });
  }

  test('staging host is served with noindex, localhost still works', async () => {
    const staging = await get('staging--tahbeer.net', '/robots.txt');
    assert.match(staging.body, /Disallow: \/\s*$/m);
    assert.equal((await get('localhost', '/tahbeer')).status, 200);
  });

  test('x-hostname cannot switch the sitemap to the staging API', async () => {
    const response = await get(TENANTS[0].host, '/sitemap.xml', { 'x-hostname': 'staging--x' });
    const locs = [...response.body.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    assert.deepEqual(locs.sort(), sitemaps.get(TENANTS[0].id).entries.map((e) => e.loc).sort());
  });

  test('workers.dev host is served with noindex', async () => {
    for (const path of ['/', '/recitations', pagePath(TENANTS[0], 'recitation')]) {
      const response = await get('x-publishers-landing.itqan.workers.dev', path);
      assert.equal(response.status, 200, path);
      assert.match(String(response.headers['x-robots-tag']), /noindex/i, path);
    }
  });

  for (const tenant of TENANTS) {
    for (const other of TENANTS.filter((o) => o.id !== tenant.id)) {
      test(`${tenant.host} ignores headers spoofing ${other.host}`, async () => {
        for (const path of ['/', pagePath(tenant, 'recitation')].filter(Boolean)) {
          const response = await get(tenant.host, path, {
            'x-forwarded-host': other.host,
            'x-tenant-id': other.id,
            'x-hostname': other.host,
            'x-pathname': `/${other.id}`,
            'x-base-path': `/${other.id}`,
          });
          assert.deepEqual(checkPage(response, tenant, path), [], path);
        }
      });
    }
  }
});

test('60 interleaved home requests each get their own tenant', async () => {
  const wrong = [];
  await Promise.all(
    Array.from({ length: 60 }, async (_, i) => {
      const tenant = TENANTS[i % TENANTS.length];
      try {
        assertBelongsTo(await get(tenant.host, '/'), tenant, `#${i} ${tenant.host}`);
      } catch (error) {
        wrong.push(error.message.split('\n')[0]);
      }
    }),
  );
  assert.deepEqual(wrong, []);
});
