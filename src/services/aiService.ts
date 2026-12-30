import type {
  AISummaryResponse,
  CategoryId,
  CountryOption,
  SearchResult,
  SummaryLanguage,
} from '../types/search';
import { expandBurmeseSearchFallback, hasMyanmarUnicode } from '../utils/myanmarFilter';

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
  const hasMm = hasMyanmarUnicode(clean);
  const wordCount = clean.split(/\s+/).filter(Boolean).length;

  // Multi-word English queries are already ready for live search — avoid blocking on AI rewrite
  if (!hasMm && wordCount >= 2) {
    return {
      rewrittenQuery: clean,
      detectedLanguage: 'en',
    };
  }

  const cacheKey = `${clean}__${params.country}__${params.category}`;
  const cached = rewriteCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const expandedLocal = hasMm ? expandBurmeseSearchFallback(clean, params.country) : clean;
  const fallback: RewriteQueryResult = {
    rewrittenQuery: expandedLocal || clean,
    detectedLanguage: hasMm ? 'mm' : 'en',
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2600);
    const res = await fetch('/api/ai/rewrite-query', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(params),
    });
    clearTimeout(timer);

    if (!res.ok) {
      return fallback;
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return fallback;
    }

    const data = (await res.json()) as Partial<RewriteQueryResult>;
    if (data && typeof data.rewrittenQuery === 'string' && data.rewrittenQuery.trim()) {
      const normalized: RewriteQueryResult = {
        rewrittenQuery: data.rewrittenQuery.trim(),
        detectedLanguage:
          data.detectedLanguage === 'mm' || data.detectedLanguage === 'mixed'
            ? data.detectedLanguage
            : hasMm
              ? 'mm'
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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch('/api/ai/summarize', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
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
  } finally {
    clearTimeout(timer);
  }
}
