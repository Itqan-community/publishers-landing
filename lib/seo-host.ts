import 'server-only';
import { headers } from 'next/headers';
import { classifyHost, type HostClassification } from '@/lib/domains';

/**
 * Classify the host of the current request (for robots.txt / sitemap.xml, which the
 * middleware does not run on).
 */
export async function classifyRequestHost(): Promise<HostClassification> {
  const h = await headers();
  // Deliberately NOT x-forwarded-host (client-controlled).
  const host = h.get('host')?.trim() || '';
  return classifyHost(host);
}
