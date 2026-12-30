export type CountryOption =
  | 'Global'
  | 'United States'
  | 'Thailand'
  | 'Singapore'
  | 'Japan'
  | 'United Kingdom'
  | 'Australia'
  | 'South Korea';

export type CategoryId =
  | 'all'
  | 'lawyers'
  | 'doctors'
  | 'housing'
  | 'jobs'
  | 'food'
  | 'news';

export type SearchProviderMode = 'live' | 'demo';
export type SummaryLanguage = 'en' | 'mm';

export type MyanmarRelevanceReason =
  | 'Myanmar Unicode'
  | 'Burmese Keyword Match'
  | 'Web Result';

export interface RawSearchResult {
  title: string;
  link: string;
  snippet: string;
  position?: number;
  date?: string;
}

export interface SearchResult {
  id: string;
  position: number;
  title: string;
  link: string;
  domain: string;
  breadcrumbUrl: string;
  snippet: string;
  date?: string;
  myanmarRelevance: MyanmarRelevanceReason;
  matchedTerms: string[];
  countryTag?: CountryOption;
  categoryTag?: CategoryId;
}

export interface SearchResponse {
  results: SearchResult[];
  totalUnfilteredCount: number;
  rawQuery: string;
  rewrittenQuery?: string;
  enhancedQuery: string;
  country: CountryOption;
  provider: SearchProviderMode;
  fallbackNotice?: string;
  latencyMs: number;
}

export interface AISummaryResponse {
  summary: string;
  language: SummaryLanguage;
  citedPositions: number[];
  model: string;
}

export interface AppSettings {
  serperApiKey: string;
  providerMode: SearchProviderMode;
  summaryLanguage: SummaryLanguage;
}

export interface SearchHistoryItem {
  id: string;
  query: string;
  country: CountryOption;
  category: CategoryId;
  timestamp: number;
}
