// The Saudi home page reuses API data; that must never carry one site's data to another, nor
// keep an outage. Needs `npm run build`.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './server.mjs';

const MARKS = { 'qhc.itqan.dev': 'SAUDIDATA', 'tahbeer.net': 'TAHBEERDATA', 'quranqiraat.com': 'QIRAATDATA' };
let server;

before(async () => {
  server = await startServer('./cache-stub-api.mjs', Number(process.env.PORT || 3199) + 1);
});
after(() => server?.stop());

// Log lines can arrive after the response they belong to
const saudiCalls = async () => {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return server.log().split('\n').filter((line) => line.startsWith('API SAUDIDATA')).length;
};

test('a failed call is retried on the next request, then the data is reused', async () => {
  const first = await server.get('qhc.itqan.dev', '/');
  assert.ok(!first.body.includes('SAUDIDATA surah'), 'the first recitations call should have failed');
  const second = await server.get('qhc.itqan.dev', '/');
  assert.ok(second.body.includes('SAUDIDATA surah'), 'the failure was kept');

  const before = await saudiCalls();
  assert.ok(before > 0, 'no API calls were counted');
  const third = await server.get('qhc.itqan.dev', '/');
  assert.ok(third.body.includes('SAUDIDATA surah'));
  assert.equal(await saudiCalls(), before, 'the third request should not call the API');
});

test('the recitations listing still asks the API every time', async () => {
  await server.get('qhc.itqan.dev', '/recitations');
  const before = await saudiCalls();
  await server.get('qhc.itqan.dev', '/recitations');
  assert.ok((await saudiCalls()) > before);
});

test('60 interleaved requests on a warm cache only show their own data', async () => {
  const jobs = Array.from({ length: 60 }, (_, i) => {
    const [host, mark] = Object.entries(MARKS)[i % 3];
    const path = i % 2 ? '/' : '/recitations/1';
    return server.get(host, path).then(({ status, body }) => {
      assert.equal(status, 200, `${host}${path}`);
      if (path !== '/') assert.ok(body.includes(`${mark}-photo`), `${host}${path} lacks its own photo`);
      for (const other of Object.values(MARKS)) {
        if (other !== mark) assert.ok(!body.includes(other), `${host}${path} shows ${other}`);
      }
    });
  });
  await Promise.all(jobs);
});
