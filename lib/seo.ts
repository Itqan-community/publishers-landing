import { Metadata } from 'next';
import { TenantConfig } from '@/types/tenant.types';
import { getCanonicalOrigin } from '@/lib/domains';

/**
 * Origin every SEO URL (canonical, og:url, JSON-LD, sitemap) is built on.
 * Always the tenant's canonical host — never the request host, otherwise every
 * alias / www / preview host declares itself canonical and competes in search.
 */
export function resolveSiteOrigin(tenant: TenantConfig): string {
  return getCanonicalOrigin(tenant);
}

/**
 * JSON-LD body for a `<script type="application/ld+json">` tag. `<` is escaped so API
 * strings cannot close the script element.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/**
 * Generate metadata for a tenant page
 */
export function generateTenantMetadata(
  tenant: TenantConfig,
  options?: {
    title?: string;
    description?: string;
    /** Clean public path, e.g. `/recitations/12` — never prefixed with the tenant id */
    path?: string;
    /** Thin / placeholder pages that must stay out of the index */
    noindex?: boolean;
  }
): Metadata {
  const seo = tenant.seo || {};
  const baseUrl = resolveSiteOrigin(tenant);

  const description = options?.description || seo.description || '';
  const path = options?.path ?? '';
  const normalizedPath = path === '/' ? '' : path;
  const url = normalizedPath ? `${baseUrl}${normalizedPath}` : baseUrl;

  // Inner pages name their site; the same page exists on several tenants
  const siteName = tenant.shortName || tenant.name;
  const pageTitle = options?.title || seo.title || tenant.name;
  const title =
    normalizedPath && !pageTitle.includes(siteName) ? `${pageTitle} | ${siteName}` : pageTitle;

  // Relative paths + metadataBase → absolute URLs on the host being scraped
  const ogImagePath = seo.ogImage;
  const twitterImagePath = seo.twitterImage || seo.ogImage;

  // Icons (favicon) — Qiraat gets full icon set; others keep single favicon
  const icons: Metadata['icons'] =
    tenant.template === 'qiraat'
      ? {
          icon: [
            { url: '/favicons/qiraat.ico', sizes: 'any' },
            { url: '/favicons/qiraat-16x16.png', sizes: '16x16', type: 'image/png' },
            { url: '/favicons/qiraat-32x32.png', sizes: '32x32', type: 'image/png' },
          ],
          apple: [{ url: '/favicons/qiraat-apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
        }
      : {
          icon: tenant.branding?.favicon || '/favicon.ico',
        };

  return {
    metadataBase: new URL(baseUrl),
    title,
    description,
    keywords: seo.keywords,

    openGraph: {
      title,
      description,
      url: url || baseUrl,
      siteName: tenant.name,
      images: ogImagePath
        ? [{ url: ogImagePath, alt: title }]
        : [],
      locale: 'ar_SA',
      type: 'website',
    },

    twitter: {
      card: (seo.twitterCard as 'summary' | 'summary_large_image') || 'summary_large_image',
      title,
      description,
      images: twitterImagePath ? [twitterImagePath] : [],
    },

    alternates: {
      canonical: url || baseUrl,
    },

    icons,
    ...(tenant.template === 'qiraat' ? { manifest: '/favicons/qiraat.webmanifest' } : {}),

    robots: options?.noindex
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

/**
 * Generate structured data (JSON-LD) for organization
 */
export function generateOrganizationSchema(tenant: TenantConfig) {
  const baseUrl = resolveSiteOrigin(tenant);

  const logo = tenant.branding?.logo
    ? `${baseUrl}${tenant.branding.logo}`
    : undefined;

  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: tenant.name,
    url: baseUrl,
    logo: logo,
    description: tenant.seo?.description || tenant.content?.hero?.description,
    contactPoint: tenant.content?.footer?.contact
      ? {
          '@type': 'ContactPoint',
          email: tenant.content.footer.contact.email,
          telephone: tenant.content.footer.contact.phone,
          contactType: 'Customer Service',
        }
      : undefined,
    sameAs: tenant.content?.footer?.social?.map((s) => s.url) || [],
  };
}

/**
 * Generate breadcrumb structured data
 */
export function generateBreadcrumbSchema(
  items: Array<{ name: string; url: string }>
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
