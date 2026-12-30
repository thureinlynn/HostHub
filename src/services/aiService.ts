import type {
  AISummaryResponse,
  CategoryId,
  CountryOption,
  SearchResult,
  SummaryLanguage,
} from '../types/search';

export interface RewriteQueryResult {
  rewrittenQuery: string;
  detectedLanguage: 'en' | 'mm' | 'mixed';
  intentNote?: string;
}

const rewriteCache = new Map<string, RewriteQueryResult>();

export async function rewriteSearchQuery(params: {
  query: string;
  country: CountryOption;
  category: CategoryId;
}): Promise<RewriteQueryResult> {
  const clean = params.query.trim();
  const cacheKey = `${clean}__${params.country}__${params.category}`;
  const cached = rewriteCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const fallback: RewriteQueryResult = {
    rewrittenQuery: clean,
    detectedLanguage: /[\u1000-\u109F]/.test(params.query) ? 'mm' : 'en',
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const res = await fetch('/api/ai/rewrite-query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(params),
    });
    clearTimeout(timer);

    if (!res.ok) {
      return fallback;
    }

    const data = (await res.json()) as Partial<RewriteQueryResult>;
    if (data && typeof data.rewrittenQuery === 'string' && data.rewrittenQuery.trim()) {
      const normalized: RewriteQueryResult = {
        rewrittenQuery: data.rewrittenQuery.trim(),
        detectedLanguage:
          data.detectedLanguage === 'mm' || data.detectedLanguage === 'mixed'
            ? data.detectedLanguage
            : 'en',
        intentNote: typeof data.intentNote === 'string' ? data.intentNote : undefined,
      };
      rewriteCache.set(cacheKey, normalized);
      return normalized;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export async function generateAISummary(params: {
  query: string;
  enhancedQuery: string;
  country: CountryOption;
  language: SummaryLanguage;
  results: SearchResult[];
}): Promise<AISummaryResponse> {
  const res = await fetch('/api/ai/summarize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: params.query,
      enhancedQuery: params.enhancedQuery,
      country: params.country,
      language: params.language,
      results: params.results.slice(0, 8).map((r) => ({
        position: r.position,
        title: r.title,
        link: r.link,
        domain: r.domain,
        snippet: r.snippet,
        myanmarRelevance: r.myanmarRelevance,
      })),
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<AISummaryResponse> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Unable to generate AI summary (${res.status}).`);
  }

  return {
    summary: typeof data.summary === 'string' ? data.summary : '',
    language: data.language === 'mm' ? 'mm' : 'en',
    citedPositions: Array.isArray(data.citedPositions) ? data.citedPositions : [],
    model: typeof data.model === 'string' ? data.model : 'Gemini',
  };
}
