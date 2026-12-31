import { cache } from 'react';
import { cachedJson, HOME_CACHE_SECONDS, PHOTO_CACHE_SECONDS } from '@/lib/api-cache';
import { getBackendUrl } from '@/lib/backend-url';
import { getApiHeaders, resolveImageUrl } from '@/lib/utils';
import { getTenantDomain } from '@/lib/tenant-domain';
import type { RecitationItem } from '@/components/audio/AudioPlayer';
import { RecitationQualityNotFoundError } from '@/lib/recitation-qualities';

/**
 * API response model for recitation tracks endpoint
 * Based on PR #177, this returns individual audio tracks (recitation-track)
 */
interface RecitationTrackApiResponse {
  id: string;
  title?: string;
  surah_name?: string;
  surah_number?: number;
  reciter?: {
    id: string;
    name: string;
  };
  recitation?: {
    id: string;
    name: string;
  };
  duration?: string;
  audio_url?: string;
  thumbnail_url?: string;
  // Add other fields as needed based on actual API response
}

/**
 * API response model for recitation tracks by asset_id
 * Based on API docs: GET /recitation-tracks/{asset_id}/
 */
interface RecitationTrackByAssetApiResponse {
  surah_number: number;
  surah_name: string;
  surah_name_en: string;
  audio_url: string;
  duration_ms: number;
  size_bytes: number;
  revelation_order: number;
  revelation_place: 'Makkah' | 'Madinah';
  ayahs_count: number;
  reciter?: {
    id: number;
    name: string;
    image_url?: string;
    bio?: string;
  };
  ayahs_timings?: Array<{
    ayah_key: string;
    start_ms: number;
    end_ms: number;
    duration_ms: number;
  }>;
}

/**
 * Paginated API response wrapper
 */
interface PaginatedResponse<T> {
  results: T[];
  count: number;
}

/**
 * Format duration from milliseconds to MM:SS or HH:MM:SS
 */
function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Normalize audio URL - convert relative URLs to absolute if needed
 */
function normalizeAudioUrl(audioUrl: string | undefined, baseUrl?: string): string {
  if (!audioUrl || audioUrl.trim() === '') {
    return '';
  }

  const trimmed = audioUrl.trim();

  // If it's already an absolute URL, return it
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  // If it's a relative URL starting with /, use the base URL
  if (trimmed.startsWith('/') && baseUrl) {
    try {
      const base = new URL(baseUrl);
      return new URL(trimmed, base.origin).href;
    } catch {
      // If baseUrl is invalid, just return the original
      return trimmed;
    }
  }

  // Return as-is (might be a relative path without leading /)
  return trimmed;
}

function mapTracks(
  results: RecitationTrackByAssetApiResponse[],
  reciterName?: string,
  reciterImage?: string,
  qualitySlug?: string
): RecitationItem[] {
  // Extract reciter image from the first track if not provided via parameter
  const trackReciterImage = results[0]?.reciter?.image_url || '';
  const effectiveReciterImage = reciterImage || trackReciterImage;
  const effectiveReciterName = reciterName || results[0]?.reciter?.name || 'غير معروف';
  const idPrefix = qualitySlug || 'default';

  return results.map((track): RecitationItem => {
    const title = track.surah_number 
      ? `${track.surah_number}. ${track.surah_name}`
      : track.surah_name || 'سورة';
    
    const surahInfo = track.ayahs_count 
      ? `${track.ayahs_count} آية • ${track.revelation_place === 'Makkah' ? 'مكية' : 'مدنية'}`
      : undefined;

    const audioUrl = track.audio_url || '';

    return {
      id: `track-${idPrefix}-${track.surah_number}`,
      title,
      reciterName: effectiveReciterName,
      duration: formatDuration(track.duration_ms),
      audioUrl,
      image: track.reciter?.image_url || effectiveReciterImage,
      surahInfo,
    };
  });
}

/**
 * First tracks of a recitation, for the home page. Returns [] when the API fails.
 * Takes the recitation the caller already loaded, so the home page doesn't fetch it again.
 */
export async function getFeaturedRecitationTracks(
  tenantId: string,
  limit: number,
  recitation: { id: string; reciter: { name: string; avatarImage?: string } }
): Promise<RecitationItem[]> {
  try {
    const backendUrl = await getBackendUrl(tenantId);
    const data = await cachedJson<PaginatedResponse<RecitationTrackByAssetApiResponse>>(
      `${backendUrl}/recitation-tracks/${recitation.id}/?page_size=${limit}`,
      getApiHeaders(await getTenantDomain(tenantId)),
      HOME_CACHE_SECONDS
    );
    return mapTracks(data.results, recitation.reciter.name, recitation.reciter.avatarImage);
  } catch (error) {
    console.error('[getFeaturedRecitationTracks] Error fetching tracks:', error);
    return [];
  }
}

/**
 * Fetches reciter image from a recitation's tracks (page_size=1 for minimal payload).
 * Used to build reciter image map for home page when /reciters/ API doesn't return images.
 */
export const getReciterImageFromRecitation = cache(async (
  assetId: string | number,
  tenantId?: string
): Promise<{ reciterName: string; reciterId: number; image: string } | null> => {
  try {
    const backendUrl = await getBackendUrl(tenantId);
    const tenantDomain = await getTenantDomain(tenantId || 'default');
    const assetIdStr = String(assetId);
    const apiUrl = `${backendUrl}/recitation-tracks/${assetIdStr}/?page_size=1`;

    const data = await cachedJson<PaginatedResponse<RecitationTrackByAssetApiResponse>>(
      apiUrl,
      getApiHeaders(tenantDomain),
      PHOTO_CACHE_SECONDS
    );
    const first = data.results?.[0];
    if (!first?.reciter) return null;

    const image = first.reciter.image_url || '';
    const reciterName = first.reciter.name || 'غير معروف';
    const reciterId = first.reciter.id ?? 0;
    return { reciterName, reciterId, image };
  } catch {
    return null;
  }
});

/**
 * Server-side data accessor for Recitation Tracks by Asset ID.
 * Fetches tracks for a specific recitation from GET /recitation-tracks/{asset_id}/
 * 
 * @param assetId - The recitation asset ID
 * @param reciterName - Optional reciter name to include in the response (for display)
 * @param reciterImage - Optional reciter image URL to include in the response
 * @param tenantId - Tenant ID for backend URL (uses default tenant if omitted)
 * @param qualitySlug - Recitation quality slug. Omit for the default quality.
 * @returns Array of RecitationItem objects representing the tracks
 */
export const getRecitationTracksByAssetId = cache(async (
  assetId: string | number,
  reciterName?: string,
  reciterImage?: string,
  tenantId?: string,
  qualitySlug?: string
): Promise<RecitationItem[]> => {
  try {
    const backendUrl = await getBackendUrl(tenantId);
    const tenantDomain = await getTenantDomain(tenantId || 'default');
    
    // Ensure assetId is properly converted to string for URL
    const assetIdStr = String(assetId);
    const searchParams = new URLSearchParams({ page_size: '120' });
    if (qualitySlug) {
      searchParams.set('quality', qualitySlug);
    }
    const apiUrl = `${backendUrl}/recitation-tracks/${assetIdStr}/?${searchParams.toString()}`;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    
    try {
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: getApiHeaders(tenantDomain),
        signal: controller.signal,
        cache: 'no-store',
      });
      
      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 404) {
          let errorName: string | undefined;
          try {
            const body = (await response.json()) as { error_name?: string };
            errorName = body?.error_name;
          } catch {
            errorName = undefined;
          }
          if (errorName === 'quality_not_found') {
            throw new RecitationQualityNotFoundError();
          }
        }
        console.error(`[getRecitationTracksByAssetId] API error: ${response.status} ${response.statusText}`);
        return [];
      }

      const data: PaginatedResponse<RecitationTrackByAssetApiResponse> = await response.json();

      return mapTracks(data.results, reciterName, reciterImage, qualitySlug);
    } catch (fetchError) {
      clearTimeout(timeoutId);

      if (fetchError instanceof RecitationQualityNotFoundError) {
        throw fetchError;
      }
      
      if (fetchError instanceof Error && fetchError.name === 'AbortError') {
        console.error(`[getRecitationTracksByAssetId] Request timeout for ${apiUrl}`);
        throw new Error(`API request timeout: ${apiUrl}`);
      }
      throw fetchError;
    }
  } catch (error) {
    if (error instanceof RecitationQualityNotFoundError) {
      throw error;
    }

    const backendUrl = await getBackendUrl(tenantId);
    const apiUrl = `${backendUrl}/recitation-tracks/${assetId}/`;
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    if (isDevelopment) {
      console.warn(`[getRecitationTracksByAssetId] API unavailable (${apiUrl}), returning empty array`);
    } else {
      if (error instanceof Error) {
        console.error(`[getRecitationTracksByAssetId] Error fetching from ${apiUrl}:`, error.message);
      } else {
        console.error(`[getRecitationTracksByAssetId] Unknown error fetching from ${apiUrl}:`, error);
      }
    }
    
    return [];
  }
});

