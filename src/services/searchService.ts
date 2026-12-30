import { queryDemoSearchRecords } from '../data/demoResults';
import type {
  CategoryId,
  CountryOption,
  RawSearchResult,
  SearchProviderMode,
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
  providerMode: SearchProviderMode;
  serperApiKey: string;
  strictMyanmarFilter: boolean;
}

export async function executeMetaSearch(
  params: ExecuteSearchParams,
): Promise<SearchResponse> {
  const startedAt = performance.now();
  const baseQuery = (params.rewrittenQuery || params.rawQuery).trim();
  const enhancedQuery = buildEnhancedQuery(baseQuery, params.country);

  let rawResults: RawSearchResult[] = [];
  let actualProvider: SearchProviderMode = params.providerMode;
  let fallbackNotice: string | undefined;

  if (params.providerMode === 'live') {
    const response = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: enhancedQuery,
        rawQuery: params.rawQuery,
        country: params.country,
        gl: getCountryGlCode(params.country),
        clientSerperKey: params.serperApiKey.trim() || undefined,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      results?: RawSearchResult[];
      error?: string;
      code?: string;
    };

    if (!response.ok) {
      if (response.status === 400 || response.status === 503 || data.code === 'MISSING_SERPER_KEY') {
        // Gracefully surface clear feedback while offering realistic demo results
        rawResults = queryDemoSearchRecords(
          `${params.rawQuery} ${params.rewrittenQuery ?? ''}`,
          params.country,
          params.category,
        );
        actualProvider = 'demo';
        fallbackNotice =
          data.error ||
          'Serper.dev API key is not configured yet. Showing Demo Mode results instead.';
      } else {
        throw new Error(data.error || `Live search failed (${response.status}).`);
      }
    } else {
      rawResults = Array.isArray(data.results) ? data.results : [];
    }
  } else {
    // Brief natural feel in demo mode
    await new Promise((resolve) => setTimeout(resolve, 260));
    rawResults = queryDemoSearchRecords(
      `${params.rawQuery} ${params.rewrittenQuery ?? ''}`,
      params.country,
      params.category,
    );
  }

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
    provider: actualProvider,
    fallbackNotice,
    latencyMs: Math.round(performance.now() - startedAt),
  };
}
