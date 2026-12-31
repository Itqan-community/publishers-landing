// Proves the HTML checks fail on bad input. Runs without a server.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPage } from './html-checks.mjs';
import { TENANTS } from './tenants.mjs';

const tenant = TENANTS.find((t) => t.id === 'tahbeer');
const canonical = '<link rel="canonical" href="https://tahbeer.net/recitations/1"/>';
const organization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'تحبير',
  url: 'https://tahbeer.net',
};
const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;

function page({ head = '', body = '', link = canonical, jsonLd = ld(organization) } = {}) {
  return {
    status: 200,
    headers: {},
    body:
      '<!DOCTYPE html><html><head><title>تحبير</title>' +
      '<meta name="robots" content="index, follow"/>' +
      '<meta property="og:url" content="https://tahbeer.net/recitations/1"/>' +
      `${link}${head}</head><body><svg><title>icon</title></svg>` +
      '<script>self.__next_f.push(["<title>x</title><link rel=\\"canonical\\">"])</script>' +
      `${jsonLd}${body}</body></html>`,
  };
}

const problemsOf = (response) => checkPage(response, tenant, '/recitations/1');

function assertFails(response, pattern) {
  const problems = problemsOf(response);
  assert.ok(
    problems.some((p) => pattern.test(p)),
    `expected a problem matching ${pattern}, got ${JSON.stringify(problems)}`,
  );
}

describe('HTML checks self-test', () => {
  test('a good page passes (SVG titles and flight data are ignored)', () => {
    assert.deepEqual(problemsOf(page()), []);
  });

  test('canonical in body', () => {
    assertFails(page({ link: '', body: canonical }), /\[canonical\] is after <\/head>/);
  });

  test('duplicate canonical', () => {
    assertFails(page({ head: canonical }), /\[canonical\] expected exactly one, found 2/);
  });

  test('foreign hostname in canonical and head', () => {
    const response = page({ link: '<link rel="canonical" href="https://qhc.itqan.dev/recitations/1"/>' });
    assertFails(response, /\[canonical\] expected https:\/\/tahbeer\.net/);
    assertFails(response, /\[foreign\] <head> mentions "qhc\.itqan\.dev"/);
  });

  test('foreign tenant name in JSON-LD', () => {
    const jsonLd = ld({ ...organization, description: 'قراءات القرآن' });
    assertFails(page({ jsonLd }), /\[foreign\] JSON-LD/);
  });

  for (const value of [
    'placeholder@x.com',
    'hello@Saudi.sa',
    '05632222222',
    '+966XXXXXXXXX',
    'https://twitter.com/saudicenter',
  ]) {
    test(`placeholder contact: ${value}`, () => {
      assertFails(page({ jsonLd: ld({ ...organization, sameAs: [value] }) }), /\[placeholder\]/);
    });
  }

  test('JSON-LD only mentioned inside flight data', () => {
    const jsonLd =
      '<script>self.__next_f.push(["application/ld+json {\\"@type\\":\\"Organization\\"}"])</script>';
    assertFails(page({ jsonLd }), /\[jsonld\] no <script/);
  });

  test('invalid JSON-LD', () => {
    const jsonLd = '<script type="application/ld+json">{oops</script>';
    assertFails(page({ jsonLd }), /\[jsonld\] invalid JSON/);
  });

  test('noindex in meta or header', () => {
    assertFails(page({ head: '<meta name="robots" content="noindex"/>' }), /\[robots\] meta contains noindex/);
    assertFails({ ...page(), headers: { 'x-robots-tag': 'noindex' } }, /\[robots\] X-Robots-Tag/);
  });
});
