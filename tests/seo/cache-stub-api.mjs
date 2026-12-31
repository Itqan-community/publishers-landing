// Preloaded into `next start` by home-cache.test.mjs. Every tenant gets the same ids with its
// own reciter names, and each call is logged. The first Saudi recitations call fails.
const realFetch = globalThis.fetch;
let failed = false;

globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' ? input : (input.url ?? input));
  if (!url.hostname.endsWith('api.cms.itqan.dev')) return realFetch(input, init);
  const tenant = new Headers(init?.headers).get('x-tenant') ?? '';
  const mark = tenant.includes('saudi') ? 'SAUDIDATA' : tenant.includes('tahbeer') ? 'TAHBEERDATA' : 'QIRAATDATA';
  process.stderr.write(`API ${mark} ${url.pathname}\n`); // console.log output does not reach the test
  const list = (results) => Response.json({ results, count: results.length });

  if (url.pathname.endsWith('/recitations/')) {
    if (mark === 'SAUDIDATA' && !failed) {
      failed = true;
      return Response.json({}, { status: 503 });
    }
    return list(
      [1, 2].map((id) => ({ id, name: `${mark} ${id}`, reciter: { id, name: `${mark} reciter ${id}` }, riwayah: { id: 1, name: 'ورش' } }))
    );
  }
  if (url.pathname.endsWith('/reciters/')) {
    return list([1, 2].map((id) => ({ id, name: `${mark} reciter ${id}`, recitations_count: 1 })));
  }
  if (url.pathname.includes('/recitation-tracks/')) {
    // Only the photo lookup (page_size=1) has a photo, so the details page must use that cached call
    const image_url =
      url.searchParams.get('page_size') === '1' ? `https://storage.cms.itqan.dev/${mark}-photo.png` : null;
    return list([{ surah_number: 1, surah_name: `${mark} surah`, duration_ms: 1000, audio_url: '', reciter: { id: 1, name: `${mark} reciter 1`, image_url } }]);
  }
  if (url.pathname.endsWith('/qiraahs/')) {
    return list([{ id: 1, name: `${mark} qiraah`, slug: 'q', bio: '', is_active: true, riwayahs: [] }]);
  }
  return list([]);
};
