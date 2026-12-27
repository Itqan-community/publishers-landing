/**
 * Tenant Home Page
 * Renders the tenant template. Layout provides TenantProvider/ThemeProvider.
 */

import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { loadTenantConfig, getAllTenantIds } from '@/lib/tenant-config';
import { getBasePathFromHeaders } from '@/lib/tenant-resolver';
import { getTemplate } from '@/templates';
import type { Metadata } from 'next';
import { generateTenantMetadata } from '@/lib/seo';

/**
 * Generate static params for all tenants (optional, for static export)
 */
export async function generateStaticParams() {
  const tenantIds = await getAllTenantIds();
  return tenantIds.map((tenant) => ({
    tenant,
  }));
}

/**
 * Generate metadata for SEO (runs on server)
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string }>;
}): Promise<Metadata> {
  const { tenant: tenantId } = await params;

  if (!tenantId) {
    return {
      title: 'Welcome',
      description: 'Multi-tenant landing platform',
    };
  }

  const tenant = await loadTenantConfig(tenantId);

  if (!tenant) {
    return {
      title: 'Not Found',
      description: 'Tenant not found',
    };
  }

  // Same canonical metadata for every tenant: seo.title, canonical host, og:url, robots.
  // (Previously only Qiraat got this; Saudi Center / Tahbeer homes had no canonical at all.)
  return generateTenantMetadata(tenant, {
    title: tenant.seo?.title || tenant.name,
    description: tenant.seo?.description || tenant.content.hero.description,
    path: '/',
  });
}

/**
 * Tenant Page Component (Server Component)
 */
export default async function TenantPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: tenantId } = await params;

  if (!tenantId) {
    notFound();
  }

  const headersList = await headers();
  const basePath = getBasePathFromHeaders(headersList);
  const tenant = await loadTenantConfig(tenantId);

  if (!tenant) {
    notFound();
  }

  const TemplateComponent = getTemplate(tenant.template);

  return (
    <TemplateComponent
      tenant={tenant}
      basePath={basePath}
    />
  );
}

