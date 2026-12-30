import { VERIFIED_DIRECTORY } from '../data/verifiedDirectory';
import type {
  CategoryId,
  CountryOption,
  RawSearchResult,
  SearchResponse,
  VerifiedListing,
} from '../types/search';
import { searchVerifiedDirectory } from '../utils/directorySearch';
import {
  buildEnhancedQuery,
  filterAndNormalizeResults,
  getCountryGlCode,
} from '../utils/myanmarFilter';

export interface ExecuteSearchParams {
  rawQuery: string;
  rewrittenQuery?: string;
  country: CountryOption;
  category: CategoryId;
  serperApiKey: string;
  strictMyanmarFilter: boolean;
  userSubmittedListings?: VerifiedListing[];
}

export async function executeMetaSearch(
  params: ExecuteSearchParams,
): Promise<SearchResponse> {
  const startedAt = performance.now();
  const baseQuery = (params.rewrittenQuery || params.rawQuery).trim();
  const enhancedQuery = buildEnhancedQuery(baseQuery, params.country);

  const directoryPool = [
    ...(params.userSubmittedListings ?? []),
    ...VERIFIED_DIRECTORY,
  ];

  const verifiedResults = searchVerifiedDirectory(directoryPool, {
    rawQuery: params.rawQuery,
    rewrittenQuery: params.rewrittenQuery,
    country: params.country,
    category: params.category,
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 14000);

  let data: {
    results?: RawSearchResult[];
    enginesUsed?: string[];
    engineWarning?: string;
    error?: string;
  } = {};

  try {
    const response = await fetch('/api/search', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        query: enhancedQuery,
        rawQuery: params.rawQuery,
        rewrittenQuery: params.rewrittenQuery,
        country: params.country,
        category: params.category,
        gl: getCountryGlCode(params.country),
        clientSerperKey: params.serperApiKey.trim() || undefined,
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(
        `Unexpected response from search server (${response.status}). Please refresh and retry.`,
      );
    }

    data = (await response.json().catch(() => ({}))) as typeof data;

    if (!response.ok) {
      throw new Error(data.error || `Live search failed (${response.status}).`);
    }
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Live web search timed out. Please try again.'
          : err.message
        : 'Unable to reach live web search.';

    if (verifiedResults.length > 0) {
      return {
        results: [],
        verifiedResults,
        totalUnfilteredCount: 0,
        rawQuery: params.rawQuery,
        rewrittenQuery: params.rewrittenQuery,
        enhancedQuery,
        country: params.country,
        enginesUsed: ['HostHub Directory'],
        engineWarning: `${message} Showing matching HostHub Verified Directory listings.`,
        latencyMs: Math.round(performance.now() - startedAt),
      };
    }

    throw new Error(message);
  } finally {
    clearTimeout(timeoutId);
  }

  const rawResults = Array.isArray(data.results) ? data.results : [];
  const { results, totalUnfilteredCount } = filterAndNormalizeResults(
    rawResults,
    params.strictMyanmarFilter,
  );

  return {
    results,
    verifiedResults,
    totalUnfilteredCount,
    rawQuery: params.rawQuery,
    rewrittenQuery: params.rewrittenQuery,
    enhancedQuery,
    country: params.country,
    enginesUsed: Array.isArray(data.enginesUsed) ? data.enginesUsed : [],
    engineWarning: typeof data.engineWarning === 'string' ? data.engineWarning : undefined,
    latencyMs: Math.round(performance.now() - startedAt),
  };
}
