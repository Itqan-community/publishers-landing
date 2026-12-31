// Preloaded into `next start` by outage.test.mjs: replaces the backend API, one behaviour per tenant.
//   saudi-center: every call fails with 503
//   tahbeer:      one recitation whose name tries to break out of the JSON-LD <script>
//   qiraat:       claims more recitations than it returns (a truncated list)
const realFetch = globalThis.fetch;
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export const HOSTILE = '</script><script>globalThis.pwned=1</script>';

const recitation = {
  id: 1,
  name: HOSTILE,
  reciter: { id: 1, name: 'قارئ' },
  riwayah: { id: 1, name: 'ورش' },
  surahs_count: 114,
};

globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' ? input : (input.url ?? input));
  if (!url.hostname.endsWith('api.cms.itqan.dev')) return realFetch(input, init);
  const tenant = new Headers(init?.headers).get('x-tenant') ?? '';
  if (tenant.includes('saudi')) return json({ error_name: 'stub_outage' }, 503);
  if (!url.pathname.endsWith('/recitations/')) return json({ results: [], count: 0 });
  if (tenant.includes('quranqiraat')) return json({ results: [recitation], count: 5000 });
  return json({ results: [recitation], count: 1 });
};
