/**
 * Domain → Tenant mapping for custom-domain multi-tenancy.
 * Built from config/tenants.json. Supports staging--<domain> (Netlify-style).
 */

import tenantConfigs from '@/config/tenants.json';
import type { TenantConfig } from '@/types/tenant.types';

const TENANT_IDS = Object.keys(tenantConfigs) as string[];

/** Staging prefix for branch/preview domains (e.g. staging--saudi-recitations-center.com) */
const STAGING_PREFIX = 'staging--';

let domainMapCache: Record<string, string> | null = null;

/**
 * Build domain → tenantId map from tenants that have a "domain" field.
 * Also maps staging--<domain> to the same tenant for staging deployments.
 * Supports multiple domains per tenant via "domains" array.
 */
function buildDomainMap(): Record<string, string> {
  if (domainMapCache) return domainMapCache;

  const map: Record<string, string> = {};

  for (const id of TENANT_IDS) {
    const config = (tenantConfigs as Record<string, TenantConfig>)[id];
    
    // Collect all domains for this tenant (primary + additional)
    const allDomains: string[] = [];
    
    // Add primary domain if exists
    if (config?.domain && typeof config.domain === 'string') {
      allDomains.push(config.domain);
    }
    
    // Add additional domains if exists
    if (config?.domains && Array.isArray(config.domains)) {
      allDomains.push(...config.domains.filter((d): d is string => typeof d === 'string'));
    }

    // Map each domain (production + staging) to tenant ID
    for (const domain of allDomains) {
      // Strip protocol (http://, https://) to get clean hostname
      const cleanDomain = domain.replace(/^https?:\/\//, '');

      // Map both production and staging domains
      map[cleanDomain] = id;
      map[STAGING_PREFIX + cleanDomain] = id;
    }
  }

  domainMapCache = map;
  return map;
}

/**
 * Get tenant ID for a hostname (custom domain or staging--domain).
 * Returns null if hostname is not in the map.
 */
export function getTenantIdByHostname(hostname: string): string | null {
  return buildDomainMap()[hostname] ?? null;
}

/**
 * Domain map for use in tenant-resolver (same source of truth).
 */
export function getDomainMap(): Record<string, string> {
  return buildDomainMap();
}

/**
 * All tenant IDs (sync, for middleware 404 check).
 */
export function getTenantIdsSync(): string[] {
  return TENANT_IDS;
}

/**
 * Clear cache (e.g. in tests or hot reload).
 */
export function clearDomainMapCache(): void {
  domainMapCache = null;
}

/* ------------------------------------------------------------------ */
/* SEO host classification                                             */
/* ------------------------------------------------------------------ */

function toOrigin(domain: string): string {
  const withProto = domain.startsWith('http') ? domain : `https://${domain}`;
  return new URL(withProto).origin;
}

/**
 * Public origin a tenant should be indexed under (canonical, og:url, sitemap, robots).
 * `canonicalDomain` wins over `domain` (which also feeds the X-Tenant API header).
 */
export function getCanonicalOrigin(config: Pick<TenantConfig, 'canonicalDomain' | 'domain'>): string {
  const d = config.canonicalDomain || config.domain;
  if (d) return toOrigin(d);
  return process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
}

export function getCanonicalOriginById(tenantId: string): string | null {
  const config = (tenantConfigs as Record<string, TenantConfig>)[tenantId];
  return config ? getCanonicalOrigin(config) : null;
}

export type HostKind =
  /** localhost / 127.0.0.1 / *.localhost — dev, never indexed anyway */
  | 'local'
  /** The tenant's canonical public host — the only host that should be indexed */
  | 'canonical'
  /** Another production host of the tenant — served, but canonical tags point at the canonical host */
  | 'alias'
  /** www.<tenant host> — must 301 to the canonical host */
  | 'www-redirect'
  /** staging--<tenant host> — never indexed */
  | 'staging'
  /** Not configured for any tenant (preview deploys, workers.dev, stray DNS) — never indexed */
  | 'unknown';

export interface HostClassification {
  kind: HostKind;
  /** Tenant the host belongs to (null for local/unknown) */
  tenantId: string | null;
  /** Only for www-redirect: origin to 301 to */
  redirectOrigin?: string;
}

export function normalizeHost(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
}

/**
 * Classify a request hostname for SEO purposes.
 * Unknown hosts must NOT silently look like a real tenant to search engines
 * (that is how www.tahbeer.net got indexed as the Saudi Center).
 */
export function classifyHost(hostname: string): HostClassification {
  const host = normalizeHost(hostname);
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host.endsWith('.localhost')
  ) {
    return { kind: 'local', tenantId: null };
  }

  const map = buildDomainMap();

  if (host.startsWith(STAGING_PREFIX)) {
    return { kind: 'staging', tenantId: map[host] ?? null };
  }

  const direct = map[host];
  if (direct) {
    const canonicalOrigin = getCanonicalOriginById(direct)!;
    const canonicalHost = new URL(canonicalOrigin).host;
    if (host === canonicalHost) return { kind: 'canonical', tenantId: direct };
    if (host === `www.${canonicalHost}`) {
      return { kind: 'www-redirect', tenantId: direct, redirectOrigin: canonicalOrigin };
    }
    return { kind: 'alias', tenantId: direct };
  }

  if (host.startsWith('www.') && !host.slice(4).startsWith(STAGING_PREFIX)) {
    const bare = map[host.slice(4)];
    if (bare) {
      return { kind: 'www-redirect', tenantId: bare, redirectOrigin: getCanonicalOriginById(bare)! };
    }
  }

  return { kind: 'unknown', tenantId: null };
}

/**
 * Hosts that get a 404 instead of a tenant site: anything not configured, including
 * staging--<unconfigured>. `*.workers.dev` (Cloudflare preview deployments) stays served.
 */
export function isRejectedHost(hostname: string): boolean {
  const host = normalizeHost(hostname);
  if (host.endsWith('.workers.dev')) return false;
  const { kind, tenantId } = classifyHost(host);
  return kind === 'unknown' || (kind === 'staging' && !tenantId);
}

/** Hosts whose pages must carry `noindex` (preview/staging/unconfigured). */
export function isNoindexHost(kind: HostKind): boolean {
  return kind === 'staging' || kind === 'unknown';
}
