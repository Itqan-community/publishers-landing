import { MetadataRoute } from 'next';
import { getCanonicalOriginById } from '@/lib/domains';
import { classifyRequestHost } from '@/lib/seo-host';

/**
 * Per-host robots.txt. Every tenant domain points at ITS OWN sitemap on its canonical
 * host (previously all of them pointed at the Saudi Center's dead Netlify sitemap).
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = await classifyRequestHost();

  // Staging branch deploys: keep crawlers out entirely.
  if (host.kind === 'staging') {
    return { rules: { userAgent: '*', disallow: '/' } };
  }

  const rules: MetadataRoute.Robots['rules'] = {
    userAgent: '*',
    allow: '/',
    disallow: ['/api/', '/admin/'],
  };

  // Unknown hosts stay crawlable so bots can see their X-Robots-Tag: noindex,
  // but they advertise no sitemap.
  const origin = host.tenantId ? getCanonicalOriginById(host.tenantId) : null;
  if (!origin || host.kind === 'unknown' || host.kind === 'local') {
    return { rules };
  }

  return { rules, sitemap: `${origin}/sitemap.xml`, host: origin };
}
