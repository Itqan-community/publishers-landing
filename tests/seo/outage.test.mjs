// Backend failures must be 5xx, never a 404 or an indexable empty page. Needs `npm run build`.
// Starts its own `next start` on PORT (default 3199) with the API replaced by stub-api.mjs.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { HOSTILE } from './stub-api.mjs';
import { startServer } from './server.mjs';

let server;
let get;

before(async () => {
  server = await startServer('./stub-api.mjs', process.env.PORT || 3199);
  get = server.get;
});
after(() => server?.stop());

for (const path of ['/recitations', '/recitations/11', '/sitemap.xml']) {
  test(`API outage: ${path} is 5xx`, async () => {
    const { status } = await get('qhc.itqan.dev', path);
    assert.ok(status >= 500, `status ${status}`);
  });
}

test('truncated API list: sitemap is 5xx', async () => {
  const { status } = await get('quranqiraat.com', '/sitemap.xml');
  assert.ok(status >= 500, `status ${status}`);
});

test('API strings cannot break out of JSON-LD', async () => {
  const { status, body } = await get('tahbeer.net', '/recitations/1');
  assert.equal(status, 200);
  assert.ok(!body.includes(HOSTILE), 'raw payload in HTML');
  const blocks = [...body.matchAll(/<script[^>]*ld\+json[^>]*>(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  assert.ok(blocks.some((b) => JSON.stringify(b).includes('globalThis.pwned')), 'payload missing from JSON-LD');
});
