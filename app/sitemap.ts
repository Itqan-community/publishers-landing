import { MetadataRoute } from 'next';
import { loadTenantConfig } from '@/lib/tenant-config';
import { getCanonicalOrigin, getDomainMap } from '@/lib/domains';
import { getRecordedMushafs } from '@/lib/recorded-mushafs';
import { getQiraahs } from '@/lib/qiraahs';
import { isTenQiraahsTemplate } from '@/lib/ten-qiraahs-template';
import { classifyRequestHost } from '@/lib/seo-host';
import { getDefaultTenantId } from '@/lib/tenant-config';

export const dynamic = 'force-dynamic';

/**
 * Per-host sitemap: only the tenant that owns the requesting host, only on its canonical
 * origin, only clean public URLs that actually exist.
 *
 * Previously one global sitemap listed every tenant (incl. demo tenants on localhost) under
 * `/<tenantId>/...` paths that 404 on the real domains.
 *
 * No lastModified: the API exposes no dates. API failures are not caught, so crawlers get a
 * 5xx and retry instead of a valid-looking sitemap with pages missing.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const host = await classifyRequestHost();

  let tenantId = host.tenantId;
  // Local dev: show the default tenant so the output can be checked.
  if (host.kind === 'local') tenantId = getDefaultTenantId();
  // Unknown / staging hosts advertise nothing.
  if (!tenantId || host.kind === 'unknown' || host.kind === 'staging') return [];
  // Only tenants that have a real public domain get a sitemap.
  if (!Object.values(getDomainMap()).includes(tenantId)) return [];

  const tenant = await loadTenantConfig(tenantId);
  if (!tenant) return [];

  const origin = getCanonicalOrigin(tenant);
  const entries: MetadataRoute.Sitemap = [
    { url: `${origin}/`, changeFrequency: 'weekly', priority: 1.0 },
  ];

  const tenQiraahs = isTenQiraahsTemplate(tenant.template);

  if (!tenQiraahs) {
    entries.push({
      url: `${origin}/recitations`,
      changeFrequency: 'daily',
      priority: 0.9,
    });
  } else {
    const qiraahs = await getQiraahs(tenantId, 'sitemap', true);
    for (const q of qiraahs) {
      if (!q.slug) continue;
      entries.push({
        url: `${origin}/qiraahs/${encodeURIComponent(q.slug)}`,
        changeFrequency: 'weekly',
        priority: 0.9,
      });
    }
  }

  const recitations = await getRecordedMushafs(tenantId, {}, undefined, 'sitemap', {
    throwOnError: true,
  });
  for (const rec of recitations) {
    entries.push({
      url: `${origin}/recitations/${rec.id}`,
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }

  return entries;
}
