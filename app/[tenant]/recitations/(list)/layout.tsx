import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { loadTenantConfig } from '@/lib/tenant-config';
import { getBasePathFromHeaders } from '@/lib/tenant-resolver';
import { getAllRecordedMushafs } from '@/lib/recorded-mushafs';
import { isTenQiraahsTemplate } from '@/lib/ten-qiraahs-template';

/**
 * 404 and outage check for the listing. It lives in a layout because only code above loading.tsx can
 * still set the response status; inside the page it is already sent as 200.
 * An API failure throws here and becomes a 5xx, not an indexable empty list.
 */
export default async function RecitationsListLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: tenantId } = await params;
  const tenant = await loadTenantConfig(tenantId);

  // Tahbeer / Qiraat use /qiraahs, they have no recitations listing
  if (!tenant || isTenQiraahsTemplate(tenant.template)) {
    notFound();
  }

  await getAllRecordedMushafs(tenantId, getBasePathFromHeaders(await headers()));

  return children;
}
