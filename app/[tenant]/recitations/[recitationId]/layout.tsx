import { notFound } from 'next/navigation';
import { loadTenantConfig } from '@/lib/tenant-config';
import { getRecitationById } from '@/lib/recorded-mushafs';

/**
 * 404 check for a recitation. It lives in a layout because only code above loading.tsx can
 * still set the response status; inside the page it is already sent as 200.
 * An API failure throws here and becomes a 5xx. The fetch is shared with the page (cache()).
 */
export default async function RecitationLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenant: string; recitationId: string }>;
}) {
  const { tenant: tenantId, recitationId } = await params;

  if (!(await loadTenantConfig(tenantId)) || !(await getRecitationById(recitationId, tenantId))) {
    notFound();
  }

  return children;
}
