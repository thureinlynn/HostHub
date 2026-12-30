import type {
  CategoryId,
  CountryOption,
  RawSearchResult,
  SearchResponse,
} from '../types/search';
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
}

export async function executeMetaSearch(
  params: ExecuteSearchParams,
): Promise<SearchResponse> {
  const startedAt = performance.now();
  const baseQuery = (params.rewrittenQuery || params.rawQuery).trim();
  const enhancedQuery = buildEnhancedQuery(baseQuery, params.country);

  const response = await fetch('/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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

  const data = (await response.json().catch(() => ({}))) as {
    results?: RawSearchResult[];
    enginesUsed?: string[];
    engineWarning?: string;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `Live search failed (${response.status}).`);
  }

  const rawResults = Array.isArray(data.results) ? data.results : [];
  const { results, totalUnfilteredCount } = filterAndNormalizeResults(
    rawResults,
    params.strictMyanmarFilter,
  );

  return {
    results,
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
