import { beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { cachedJson } from '../../lib/api-cache.ts';

let calls;
let respond;
let n = 0;
let url;

beforeEach(() => {
  calls = 0;
  url = `https://api.test/${n++}`; // the store outlives a test
  respond = (_, init) => Response.json({ tenant: init.headers.get('x-tenant'), lang: init.headers.get('accept-language') });
  mock.method(globalThis, 'fetch', async (...args) => (calls++, respond(...args)));
});

const as = (tenant, lang = 'ar') => cachedJson(url, { 'X-Tenant': tenant, 'Accept-Language': lang }, 300);

test('same URL is stored per tenant and per language', async () => {
  for (let round = 0; round < 2; round++) {
    assert.deepEqual(await as('a'), { tenant: 'a', lang: 'ar' });
    assert.deepEqual(await as('b'), { tenant: 'b', lang: 'ar' });
    assert.deepEqual(await as('a', 'en'), { tenant: 'a', lang: 'en' });
  }
  assert.equal(calls, 3);
});

test('refetches once the time is up', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  await as('a');
  t.mock.timers.setTime(1_000_000 + 299_000);
  await as('a');
  assert.equal(calls, 1);
  t.mock.timers.setTime(1_000_000 + 301_000);
  await as('a');
  assert.equal(calls, 2);
});

test('failures are thrown and never stored', async () => {
  const good = respond;
  respond = () => new Response('{}', { status: 503 });
  await assert.rejects(as('a'), /503/);
  respond = () => new Response('<html>');
  await assert.rejects(as('a'));
  respond = good;
  assert.equal((await as('a')).tenant, 'a');
});

test('callers cannot change the stored copy', async () => {
  (await as('a')).tenant = 'changed';
  assert.equal((await as('a')).tenant, 'a');
});
