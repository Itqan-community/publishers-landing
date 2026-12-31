// Backend failures must be 5xx, never a 404 or an indexable empty page. Needs `npm run build`.
// Starts its own `next start` on PORT (default 3199) with the API replaced by stub-api.mjs.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HOSTILE } from './stub-api.mjs';

const PORT = process.env.PORT || '3199';
const root = fileURLToPath(new URL('../../', import.meta.url));
const stub = new URL('./stub-api.mjs', import.meta.url).href;
let server;
let log = '';

const get = (host, path) =>
  new Promise((resolve, reject) => {
    http
      .get({ hostname: '127.0.0.1', port: PORT, path, headers: { host }, timeout: 20_000 }, (res) => {
        let body = '';
        res.setEncoding('utf8').on('data', (chunk) => (body += chunk)).on('end', () => resolve({ status: res.statusCode, body }));
      })
      .on('error', reject);
  });

before(async () => {
  server = spawn(process.execPath, ['--import', stub, 'node_modules/next/dist/bin/next', 'start', '-p', PORT], { cwd: root });
  for (const stream of [server.stdout, server.stderr]) stream.on('data', (chunk) => (log += chunk));
  for (let i = 0; i < 60; i++) {
    if (server.exitCode != null) break;
    if (await get('tahbeer.net', '/robots.txt').then(() => true, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`next start did not become ready:\n${log.slice(-2000)}`);
});
after(() => server?.kill());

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
