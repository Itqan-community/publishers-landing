import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  classifyHost,
  isNoindexHost,
  isRejectedHost,
  normalizeHost,
} from '@/lib/domains';
import { getDefaultTenantId } from '@/lib/tenant-config';
import {
  createTenantRequest,
  resolveTenantWithStrategy,
} from '@/lib/tenant-resolver';

/**
 * Middleware for Multi-Tenant Resolution (domain + path-based)
 *
 * - Custom domain (e.g. saudi-recitations-center.com): rewrites /, /recitations, /recitations/[id]
 *   to internal /[tenant]/... and returns 404 for /[tenantId] paths so tenant IDs are not exposed.
 * - Staging: staging--<domain> (e.g. staging--saudi-recitations-center.com) is treated as same tenant.
 * - Path-based (e.g. localhost/saudi-center): no rewrite; x-base-path set for link generation.
 */
/** Hostname the client asked for (Host header first; nextUrl.hostname is "localhost" under `next dev/start`). */
function requestHostname(request: NextRequest): string {
  // Deliberately NOT x-forwarded-host: it is client-controlled and could poison cached pages.
  const raw = request.headers.get('host')?.trim() || request.nextUrl.hostname;
  return normalizeHost(raw);
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hostname = requestHostname(request);

  // Unconfigured hosts must not render any tenant (they used to show the default one).
  // `next dev` is exempt so the site can be opened from a phone by LAN IP.
  if (process.env.NODE_ENV !== 'development' && isRejectedHost(hostname)) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  const host = classifyHost(hostname);

  // www.<tenant host> → 301 to the tenant's canonical host (never serve a second copy)
  if (host.kind === 'www-redirect' && host.redirectOrigin) {
    const target = new URL(host.redirectOrigin);
    target.pathname = pathname;
    target.search = search ?? '';
    return NextResponse.redirect(target, 301);
  }

  const response = routeTenant(request);

  // Preview (*.workers.dev) and staging hosts are served but must never be indexed.
  if (isNoindexHost(host.kind)) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

function routeTenant(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const hostname = requestHostname(request);

  const tenantRequest = createTenantRequest(hostname, pathname);
  const { tenantId, strategy } = resolveTenantWithStrategy(tenantRequest);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);
  requestHeaders.set('x-hostname', hostname);
  requestHeaders.set('x-tenant-id', tenantId);
  // Next streams metadata into <body> when there is no user agent, ignoring htmlLimitedBots
  if (!requestHeaders.get('user-agent')) requestHeaders.set('user-agent', 'unknown');

  const isCustomDomain = strategy === 'domain';
  const isLocalhost = classifyHost(hostname).kind === 'local';

  // Non-localhost clean URLs (e.g. staging /recitations): rewrite to default tenant so links work without /tenant in path
  if (!isLocalhost && !isCustomDomain) {
    const base = request.nextUrl.origin;
    const search = request.nextUrl.search ?? '';
    if (pathname === '/' || pathname === '') {
      const defaultTenant = getDefaultTenantId();
      requestHeaders.set('x-custom-domain', 'true');
      requestHeaders.set('x-base-path', '');
      return NextResponse.rewrite(new URL(`/${defaultTenant}${search}`, base), {
        request: { headers: requestHeaders },
      });
    }
    if (pathname === '/recitations') {
      const defaultTenant = getDefaultTenantId();
      requestHeaders.set('x-custom-domain', 'true');
      requestHeaders.set('x-base-path', '');
      const rewriteUrl = new URL(`/${defaultTenant}/recitations${search}`, base);
      return NextResponse.rewrite(rewriteUrl, {
        request: { headers: requestHeaders },
      });
    }
    const recitationMatch = pathname.match(/^\/recitations\/([^/]+)(?:\/)?$/);
    if (recitationMatch) {
      const defaultTenant = getDefaultTenantId();
      requestHeaders.set('x-custom-domain', 'true');
      requestHeaders.set('x-base-path', '');
      const rewriteUrl = new URL(`/${defaultTenant}/recitations/${recitationMatch[1]}${search}`, base);
      return NextResponse.rewrite(rewriteUrl, {
        request: { headers: requestHeaders },
      });
    }
    if (pathname === '/hadiths') {
      const defaultTenant = getDefaultTenantId();
      requestHeaders.set('x-custom-domain', 'true');
      requestHeaders.set('x-base-path', '');
      const rewriteUrl = new URL(`/${defaultTenant}/hadiths${search}`, base);
      return NextResponse.rewrite(rewriteUrl, {
        request: { headers: requestHeaders },
      });
    }
  }

  if (isCustomDomain) {
    // Rewrite clean URLs to internal [tenant] routes (browser URL stays clean); preserve query string
    const base = request.nextUrl.origin;
    const search = request.nextUrl.search ?? '';
    if (pathname === '/' || pathname === '') {
      requestHeaders.set('x-custom-domain', 'true');
      requestHeaders.set('x-base-path', '');
      return NextResponse.rewrite(new URL(`/${tenantId}${search}`, base), {
        request: { headers: requestHeaders },
      });
    }
    if (pathname === '/recitations') {
      requestHeaders.set('x-custom-domain', 'true');
      requestHeaders.set('x-base-path', '');
      return NextResponse.rewrite(new URL(`/${tenantId}/recitations${search}`, base), {
        request: { headers: requestHeaders },
      });
    }
    const recitationMatch = pathname.match(/^\/recitations\/([^/]+)(?:\/)?$/);
    if (recitationMatch) {
      requestHeaders.set('x-custom-domain', 'true');
      requestHeaders.set('x-base-path', '');
      return NextResponse.rewrite(
        new URL(`/${tenantId}/recitations/${recitationMatch[1]}${search}`, base),
        { request: { headers: requestHeaders } }
      );
    }
    if (pathname === '/hadiths') {
      requestHeaders.set('x-custom-domain', 'true');
      requestHeaders.set('x-base-path', '');
      return NextResponse.rewrite(new URL(`/${tenantId}/hadiths${search}`, base), {
        request: { headers: requestHeaders },
      });
    }
    const qiraahSlugMatch = pathname.match(/^\/qiraahs\/([^/]+)(?:\/)?$/);
    if (qiraahSlugMatch) {
      requestHeaders.set('x-custom-domain', 'true');
      requestHeaders.set('x-base-path', '');
      return NextResponse.rewrite(new URL(`/${tenantId}/qiraahs/${qiraahSlugMatch[1]}${search}`, base), {
        request: { headers: requestHeaders },
      });
    }

    // Anything else is 404 on a custom domain. An allow-list, not a check for tenant ids:
    // Next decodes the path later, so /%74ahbeer would slip past and render another tenant.
    return NextResponse.rewrite(new URL('/__404__', request.url), {
      request: { headers: requestHeaders },
    });
  }

  // Path-based or subdomain: set base path for link generation (no rewrite)
  // Use tenant path prefix only on localhost; on staging/production use clean URLs (no /tenant in links)
  if (strategy === 'path' && pathname.startsWith(`/${tenantId}`)) {
    if (isLocalhost) {
      requestHeaders.set('x-base-path', `/${tenantId}`);
    } else {
      requestHeaders.set('x-custom-domain', 'true');
      requestHeaders.set('x-base-path', '');
    }
  } else {
    requestHeaders.set('x-base-path', '');
  }

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|not-found|.*\\..*|api).*)',
  ],
};
