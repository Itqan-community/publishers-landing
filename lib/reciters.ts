import { cache } from 'react';
import { cachedJson, HOME_CACHE_SECONDS } from '@/lib/api-cache';
import { getBackendUrl } from '@/lib/backend-url';
import { getApiHeaders, resolveImageUrl } from '@/lib/utils';
import { getTenantDomain } from '@/lib/tenant-domain';
import type { ReciterCardProps } from '@/components/cards/ReciterCard';
import type { RecitationItem } from '@/components/audio/AudioPlayer';
import { getReciterImageFromRecitation } from '@/lib/recitation-tracks';

/**
 * /reciters/ API does not return images; /recitation-tracks/ does.
 * Use this to enrich reciters with images from track data. Works for all tenants.
 */
export function enrichRecitersWithTrackImages(
  reciters: ReciterCardProps[],
  tracks: RecitationItem[]
): ReciterCardProps[] {
  const imageByReciterName = new Map<string, string>();
  for (const t of tracks) {
    if (t.reciterName && t.image && !imageByReciterName.has(t.reciterName)) {
      imageByReciterName.set(t.reciterName, t.image);
    }
  }
  return reciters.map((r) => ({
    ...r,
    image: r.image || imageByReciterName.get(r.name) || '',
  }));
}

/**
 * Build reciter image map by fetching tracks for multiple recitations.
 * Each recitation has one reciter; fetches with page_size=1 for minimal payload.
 * Use when there are multiple reciters (e.g. production) — featured tracks only cover the first reciter.
 * Stores by both reciter ID and name for reliable matching.
 */
export async function getReciterImageMapFromMushafs(
  tenantId: string,
  mushafs: Array<{ id: string; reciter?: { id: string; name: string } }>
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const results = await Promise.all(
    mushafs.map((m) => getReciterImageFromRecitation(m.id, tenantId))
  );
  for (const r of results) {
    if (r?.image) {
      if (r.reciterName && !map.has(r.reciterName)) map.set(r.reciterName, r.image);
      if (r.reciterId && !map.has(String(r.reciterId))) map.set(String(r.reciterId), r.image);
    }
  }
  return map;
}

/**
 * Enrich reciters with a pre-built image map (e.g. from getReciterImageMapFromMushafs).
 * Matches by reciter ID first, then by name.
 */
export function enrichRecitersWithImageMap(
  reciters: ReciterCardProps[],
  imageMap: Map<string, string>
): ReciterCardProps[] {
  return reciters.map((r) => ({
    ...r,
    image: r.image || imageMap.get(r.id) || imageMap.get(r.name) || '',
  }));
}

/**
 * API response model for reciters endpoint
 * Based on API docs: GET /reciters/ returns paginated response
 */
interface ReciterApiResponse {
  id: number;
  name: string;
  recitations_count: number;
  /** Reciter image URL from API (absolute or relative to backend). */
  image_url?: string;
  image?: string;
  avatar?: string;
}

/**
 * Paginated API response wrapper
 */
interface PaginatedResponse<T> {
  results: T[];
  count: number;
}

/**
 * Server-side data accessor for Reciters.
 * Fetches from the backend API and maps to the UI model.
 * @param basePath '' on custom domain, '/<tenantId>' on path-based; used for href.
 */
export const getReciters = cache(async (
  tenantId: string,
  basePath?: string
): Promise<ReciterCardProps[]> => {
  const pathPrefix = basePath !== undefined ? basePath : `/${tenantId}`;
  try {
    const backendUrl = await getBackendUrl(tenantId);
    const tenantDomain = await getTenantDomain(tenantId);
    const apiUrl = `${backendUrl}/reciters/?page_size=1000`; // backend maximum
    
    const data = await cachedJson<PaginatedResponse<ReciterApiResponse>>(
      apiUrl,
      getApiHeaders(tenantDomain),
      HOME_CACHE_SECONDS
    );
    const backendUrlForImages = await getBackendUrl(tenantId);

    // Map API response to ReciterCardProps; use image from API only (no mock paths)
    return data.results.map((reciter): ReciterCardProps => {
      const image =
        resolveImageUrl(reciter.image_url ?? reciter.image ?? reciter.avatar, backendUrlForImages) ?? '';
      return {
        id: String(reciter.id),
        name: reciter.name,
        title: 'قارئ وإمام',
        bio: `${reciter.name}، قارئ متميز سجل ${reciter.recitations_count} تلاوات في المركز.`,
        image,
        publisher: 'موقع دار الإسلام', // Default, could come from API
        publisherUrl: 'https://example.com', // Default, could come from API
        href: `${pathPrefix}/reciters/${reciter.id}`,
      };
    });
  } catch (error) {
    const backendUrl = await getBackendUrl(tenantId);
    const apiUrl = `${backendUrl}/reciters/`;

    const isDevelopment = process.env.NODE_ENV === 'development';
    
    if (isDevelopment) {
      // In development, use warn instead of error to reduce noise
      console.warn(`[getReciters] API unavailable (${apiUrl}), returning empty array`);
    } else {
      // In production, log as error
      if (error instanceof Error) {
        console.error(`[getReciters] Error fetching from ${apiUrl}:`, error.message);
      } else {
        console.error(`[getReciters] Unknown error fetching from ${apiUrl}:`, error);
      }
    }
    
    return [];
  }
});

