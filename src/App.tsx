import { Moon, Settings, ShieldCheck, ShieldOff, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AISummaryPanel } from './components/AISummaryPanel';
import { CategoryChips } from './components/CategoryChips';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { ResultCard } from './components/ResultCard';
import { SearchBar } from './components/SearchBar';
import { SettingsModal } from './components/SettingsModal';
import { generateAISummary, rewriteSearchQuery } from './services/aiService';
import { executeMetaSearch } from './services/searchService';
import type {
  AISummaryResponse,
  AppSettings,
  CategoryId,
  CountryOption,
  SearchHistoryItem,
  SearchResponse,
  SummaryLanguage,
} from './types/search';
import { addSearchHistoryItem, CATEGORY_DEFINITIONS } from './utils/myanmarFilter';

const SETTINGS_STORAGE_KEY = 'hosthub_settings_v1';
const HISTORY_STORAGE_KEY = 'hosthub_recent_searches_v1';
const THEME_STORAGE_KEY = 'hosthub_theme';

const DEFAULT_SETTINGS: AppSettings = {
  serperApiKey: '',
  summaryLanguage: 'en',
};

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      serperApiKey: typeof parsed.serperApiKey === 'string' ? parsed.serperApiKey : '',
      summaryLanguage: parsed.summaryLanguage === 'mm' ? 'mm' : 'en',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadInitialHistory(): SearchHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

const STARTER_EXAMPLES: Array<{
  label: string;
  query: string;
  country: CountryOption;
  category: CategoryId;
}> = [
  {
    label: 'US immigration lawyer',
    query: 'immigration lawyer',
    country: 'United States',
    category: 'lawyers',
  },
  {
    label: 'Bangkok condo rental',
    query: 'Bangkok condo rental',
    country: 'Thailand',
    category: 'housing',
  },
  {
    label: 'Singapore S Pass jobs',
    query: 'Singapore S Pass jobs',
    country: 'Singapore',
    category: 'jobs',
  },
  {
    label: 'တိုကျို ဆေးခန်း (Tokyo doctor)',
    query: 'တိုကျို ဆေးခန်း',
    country: 'Japan',
    category: 'doctors',
  },
];

const HOSTHUB_SYMBOL_SRC = '/assets/hosthub-symbol.png';
const HOSTHUB_WORDMARK_SRC = '/assets/hosthub-wordmark.png';
const HOSTHUB_FULL_LOGO_SRC = '/assets/hosthub-logo-full.png';

function HostHubSymbol({ size = 28 }: { size?: number }) {
  return (
    <img
      src={HOSTHUB_SYMBOL_SRC}
      alt=""
      width={size}
      height={size}
      className="shrink-0 object-contain select-none"
      style={{ width: size, height: size }}
    />
  );
}

function HostHubWordmark({ height = 20 }: { height?: number }) {
  return (
    <img
      src={HOSTHUB_WORDMARK_SRC}
      alt="HostHub"
      className="shrink-0 w-auto object-contain select-none"
      style={{ height }}
    />
  );
}

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [history, setHistory] = useState<SearchHistoryItem[]>(loadInitialHistory);

  const [query, setQuery] = useState('');
  const [country, setCountry] = useState<CountryOption>('Global');
  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [strictFilter, setStrictFilter] = useState(true);

  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResponse, setSearchResponse] = useState<SearchResponse | null>(null);

  const [summaryData, setSummaryData] = useState<AISummaryResponse | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [summaryLanguage, setSummaryLanguage] = useState<SummaryLanguage>(
    settings.summaryLanguage,
  );

  const [highlightedPos, setHighlightedPos] = useState<number | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const activeRunIdRef = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage failure
    }
  }, [darkMode]);

  const persistSettings = (next: AppSettings) => {
    setSettings(next);
    setSummaryLanguage(next.summaryLanguage);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage failure
    }
  };

  const persistHistory = (next: SearchHistoryItem[]) => {
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage failure
    }
  };

  const runSummaryForResponse = useCallback(
    async (
      response: SearchResponse,
      lang: SummaryLanguage,
      runId: number,
    ) => {
      if (response.results.length === 0) {
        setSummaryData(null);
        setSummaryError(null);
        setIsSummarizing(false);
        return;
      }

      setIsSummarizing(true);
      setSummaryError(null);

      try {
        const aiSummary = await generateAISummary({
          query: response.rawQuery,
          enhancedQuery: response.enhancedQuery,
          country: response.country,
          language: lang,
          results: response.results,
        });
        if (activeRunIdRef.current !== runId) return;
        setSummaryData(aiSummary);
      } catch (err) {
        if (activeRunIdRef.current !== runId) return;
        setSummaryData(null);
        setSummaryError(
          err instanceof Error ? err.message : 'Unable to generate Gemini summary right now.',
        );
      } finally {
        if (activeRunIdRef.current === runId) {
          setIsSummarizing(false);
        }
      }
    },
    [],
  );

  const runSearch = useCallback(
    async (opts: {
      queryText: string;
      targetCountry?: CountryOption;
      targetCategory?: CategoryId;
      targetStrict?: boolean;
      targetSettings?: AppSettings;
      targetSummaryLang?: SummaryLanguage;
      saveHistory?: boolean;
    }) => {
      const clean = opts.queryText.trim();
      if (!clean) return;

      const runId = ++activeRunIdRef.current;
      const effectiveCountry = opts.targetCountry ?? country;
      const effectiveCategory = opts.targetCategory ?? activeCategory;
      const effectiveStrict = opts.targetStrict ?? strictFilter;
      const effectiveSettings = opts.targetSettings ?? settings;
      const effectiveLang = opts.targetSummaryLang ?? summaryLanguage;

      setHasSearched(true);
      setIsSearching(true);
      setSearchError(null);
      setSummaryData(null);
      setSummaryError(null);

      if (opts.saveHistory !== false) {
        setHistory((prev) => {
          const next = addSearchHistoryItem(prev, {
            query: clean,
            country: effectiveCountry,
            category: effectiveCategory,
          });
          try {
            localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }

      try {
        const rewrite = await rewriteSearchQuery({
          query: clean,
          country: effectiveCountry,
          category: effectiveCategory,
        });

        if (activeRunIdRef.current !== runId) return;

        const resultResponse = await executeMetaSearch({
          rawQuery: clean,
          rewrittenQuery:
            rewrite.rewrittenQuery && rewrite.rewrittenQuery !== clean
              ? rewrite.rewrittenQuery
              : undefined,
          country: effectiveCountry,
          category: effectiveCategory,
          serperApiKey: effectiveSettings.serperApiKey,
          strictMyanmarFilter: effectiveStrict,
        });

        if (activeRunIdRef.current !== runId) return;

        setSearchResponse(resultResponse);
        setIsSearching(false);

        void runSummaryForResponse(resultResponse, effectiveLang, runId);
      } catch (err) {
        if (activeRunIdRef.current !== runId) return;
        setSearchResponse(null);
        setSearchError(err instanceof Error ? err.message : 'Search failed.');
        setIsSearching(false);
        setIsSummarizing(false);
      }
    },
    [country, activeCategory, strictFilter, settings, summaryLanguage, runSummaryForResponse],
  );

  const handleCategorySelect = (catId: CategoryId) => {
    setActiveCategory(catId);
    const def = CATEGORY_DEFINITIONS.find((c) => c.id === catId);
    if (!def) return;
    const smartQuery = def.smartQuery[country] || def.smartQuery.Global;
    setQuery(smartQuery);
    void runSearch({
      queryText: smartQuery,
      targetCountry: country,
      targetCategory: catId,
    });
  };

  const handleCountryChange = (nextCountry: CountryOption) => {
    setCountry(nextCountry);
    if (hasSearched && query.trim()) {
      void runSearch({
        queryText: query,
        targetCountry: nextCountry,
        targetCategory: activeCategory,
      });
    }
  };

  const handleStrictToggle = () => {
    const nextStrict = !strictFilter;
    setStrictFilter(nextStrict);
    if (hasSearched && query.trim()) {
      void runSearch({
        queryText: query,
        targetCountry: country,
        targetCategory: activeCategory,
        targetStrict: nextStrict,
        saveHistory: false,
      });
    }
  };

  const handleSummaryLangToggle = (lang: SummaryLanguage) => {
    setSummaryLanguage(lang);
    if (searchResponse && searchResponse.results.length > 0) {
      void runSummaryForResponse(searchResponse, lang, activeRunIdRef.current);
    }
  };

  const handleCiteClick = (position: number) => {
    setHighlightedPos(position);
    const el = document.getElementById(`result-card-${position}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setTimeout(() => {
      setHighlightedPos((curr) => (curr === position ? null : curr));
    }, 1600);
  };

  const handleResetHome = () => {
    activeRunIdRef.current += 1;
    setHasSearched(false);
    setSearchResponse(null);
    setSearchError(null);
    setSummaryData(null);
    setSummaryError(null);
    setQuery('');
    setActiveCategory('all');
  };

  const handleSaveSettings = (next: AppSettings) => {
    persistSettings(next);
    if (hasSearched && query.trim()) {
      void runSearch({
        queryText: query,
        targetSettings: next,
        targetSummaryLang: next.summaryLanguage,
        saveHistory: false,
      });
    }
  };

  const providerLabel = searchResponse?.enginesUsed?.includes('Google')
    ? 'Live Search · Google + Web'
    : 'Live Search · Multi-Engine';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFB] dark:bg-[#0B0F14] text-slate-900 dark:text-slate-100">
      {/* Top Bar: Compact sticky bar in Results mode, clean minimal bar on Home */}
      <header
        className={`${
          hasSearched
            ? 'sticky top-0 z-30 bg-[#F8FAFB]/95 dark:bg-[#0B0F14]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800'
            : 'border-b border-transparent'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4 sm:gap-8">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={handleResetHome}
            aria-label="HostHub Home"
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40 rounded-lg"
          >
            <HostHubSymbol size={hasSearched ? 30 : 32} />
            {hasSearched && <HostHubWordmark height={19} />}
          </button>

          {/* Compact Search Bar in Results View */}
          {hasSearched && (
            <div className="hidden md:block flex-1 max-w-2xl">
              <SearchBar
                compact
                query={query}
                country={country}
                onQueryChange={setQuery}
                onCountryChange={handleCountryChange}
                onSubmit={(q) => void runSearch({ queryText: q ?? query })}
                isLoading={isSearching}
              />
            </div>
          )}

          {/* Action Zone */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              data-testid="provider-status-pill"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {providerLabel}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              data-testid="theme-toggle-btn"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px] min-w-[40px] inline-flex items-center justify-center"
            >
              <Moon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Open Search Settings"
              data-testid="settings-btn"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px] min-w-[40px] inline-flex items-center justify-center"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Compact Search Input inside Results Header (kept tight so total mobile sticky height stays well under 15%) */}
        {hasSearched && (
          <div className="md:hidden px-4 pb-2.5">
            <SearchBar
              compact
              query={query}
              country={country}
              onQueryChange={setQuery}
              onCountryChange={handleCountryChange}
              onSubmit={(q) => void runSearch({ queryText: q ?? query })}
              isLoading={isSearching}
            />
          </div>
        )}
      </header>

      {/* Main Content */}
      {!hasSearched ? (
        <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-10 sm:py-16">
          <div className="w-full max-w-3xl mx-auto text-center">
            {/* Full Stacked Symbol + Wordmark Logo & Bilingual Tagline */}
            <h1 className="flex items-center justify-center mb-4">
              <img
                src={HOSTHUB_FULL_LOGO_SRC}
                alt="HostHub"
                className="h-36 sm:h-44 w-auto object-contain select-none"
              />
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mb-8 myanmar-text text-balance">
              Myanmar-focused Search Engine — မြန်မာများအတွက် သီးသန့်ရှာဖွေရေး
            </p>

            {/* Primary Search Bar with Integrated Country Selector */}
            <div className="mb-5 text-left">
              <SearchBar
                query={query}
                country={country}
                onQueryChange={setQuery}
                onCountryChange={handleCountryChange}
                onSubmit={(q) => void runSearch({ queryText: q ?? query })}
                isLoading={isSearching}
                autoFocus
              />
            </div>

            {/* Quick Category Filter Chips */}
            <div className="mb-8">
              <CategoryChips
                variant="home"
                activeCategory={activeCategory}
                onSelectCategory={handleCategorySelect}
              />
            </div>

            {/* Recent Searches (up to 10 in localStorage) or Starter Examples */}
            {history.length > 0 ? (
              <section aria-label="Recent Searches" className="text-left max-w-2xl mx-auto pt-2">
                <div className="flex items-center justify-between mb-2.5">
                  <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Recent Searches
                  </h2>
                  <button
                    type="button"
                    onClick={() => persistHistory([])}
                    className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {history.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid="recent-search-chip"
                      onClick={() => {
                        setQuery(item.query);
                        setCountry(item.country);
                        setActiveCategory(item.category);
                        void runSearch({
                          queryText: item.query,
                          targetCountry: item.country,
                          targetCategory: item.category,
                        });
                      }}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-teal-600/50 dark:hover:border-teal-500/50 transition-colors cursor-pointer myanmar-text"
                    >
                      <span className="truncate max-w-[22ch]">{item.query}</span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="text-slate-400 dark:text-slate-500 whitespace-nowrap">
                        {item.country}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <section aria-label="Popular diaspora searches" className="max-w-2xl mx-auto pt-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
                  Try searching across regions
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {STARTER_EXAMPLES.map((ex) => (
                    <button
                      key={ex.label}
                      type="button"
                      onClick={() => {
                        setQuery(ex.query);
                        setCountry(ex.country);
                        setActiveCategory(ex.category);
                        void runSearch({
                          queryText: ex.query,
                          targetCountry: ex.country,
                          targetCategory: ex.category,
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-600/50 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer myanmar-text"
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>
      ) : (
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
          {/* Category Tabs Bar + Strict Myanmar Filter Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <CategoryChips
              variant="bar"
              activeCategory={activeCategory}
              onSelectCategory={handleCategorySelect}
            />

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleStrictToggle}
                aria-pressed={strictFilter}
                data-testid="strict-filter-toggle"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  strictFilter
                    ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300'
                    : 'bg-white dark:bg-[#121820] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {strictFilter ? (
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Strict Myanmar Filter: {strictFilter ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Live</span>
              </button>
            </div>
          </div>

          {/* Search Status / Enhanced Query Meta Line (Zero-pill clean inline typography) */}
          {searchResponse && !isSearching && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                  {searchResponse.results.length}{' '}
                  {searchResponse.results.length === 1 ? 'result' : 'results'}
                </span>
                {strictFilter &&
                  searchResponse.totalUnfilteredCount > searchResponse.results.length && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {searchResponse.totalUnfilteredCount - searchResponse.results.length}{' '}
                        non-Myanmar links filtered out
                      </span>
                    </>
                  )}
                <span aria-hidden="true">·</span>
                <span>{searchResponse.country}</span>
                {searchResponse.enginesUsed.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{searchResponse.enginesUsed.join(', ')}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{searchResponse.latencyMs} ms</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-code text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-full sm:max-w-lg">
                  {searchResponse.enhancedQuery}
                </span>
              </div>

              {searchResponse.engineWarning && (
                <p
                  data-testid="engine-warning-notice"
                  className="text-xs text-amber-700 dark:text-amber-300"
                >
                  {searchResponse.engineWarning}{' '}
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="underline font-medium cursor-pointer"
                  >
                    Manage key in Settings
                  </button>
                </p>
              )}
            </div>
          )}

          {/* Main Results Area */}
          {isSearching ? (
            <LoadingSkeleton />
          ) : searchError ? (
            <div className="rounded-xl bg-white dark:bg-[#121820] border border-red-200 dark:border-red-900/60 p-6 max-w-2xl">
              <h2 className="text-base font-semibold text-red-700 dark:text-red-400 mb-1.5">
                Search request could not be completed
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">{searchError}</p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void runSearch({ queryText: query, saveHistory: false })}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 cursor-pointer"
                >
                  Retry Search
                </button>
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Open Settings
                </button>
              </div>
            </div>
          ) : searchResponse && searchResponse.results.length === 0 ? (
            <div
              data-testid="empty-results-state"
              className="rounded-xl bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 p-8 max-w-2xl text-center mx-auto my-6"
            >
              <Sparkles
                className="w-7 h-7 text-teal-700 dark:text-teal-400 mx-auto mb-3"
                aria-hidden="true"
              />
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-2">
                No Myanmar-relevant results matched in {searchResponse.country}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 myanmar-text">
                {strictFilter && searchResponse.totalUnfilteredCount > 0
                  ? `${searchResponse.totalUnfilteredCount} general web links were hidden by the Strict Myanmar Filter.`
                  : 'Try broader English or Myanmar keywords, switch country to Global, or toggle off Strict Myanmar Filter.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {strictFilter && (
                  <button
                    type="button"
                    onClick={handleStrictToggle}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 cursor-pointer"
                  >
                    Turn Off Strict Myanmar Filter
                  </button>
                )}
                {country !== 'Global' && (
                  <button
                    type="button"
                    onClick={() => handleCountryChange('Global')}
                    className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Search Global Instead
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetHome}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Back to Home
                </button>
              </div>
            </div>
          ) : searchResponse ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Right Sidebar on Desktop (Top card on Mobile) */}
              <div className="lg:col-span-4 lg:order-2 lg:sticky lg:top-20">
                <AISummaryPanel
                  summaryData={summaryData}
                  isLoading={isSummarizing}
                  error={summaryError}
                  language={summaryLanguage}
                  results={searchResponse.results}
                  onToggleLanguage={handleSummaryLangToggle}
                  onRetry={() =>
                    void runSummaryForResponse(
                      searchResponse,
                      summaryLanguage,
                      activeRunIdRef.current,
                    )
                  }
                  onCiteClick={handleCiteClick}
                />
              </div>

              {/* Left / Main Results Column */}
              <section
                aria-label="Search results"
                className="lg:col-span-8 lg:order-1 space-y-4"
              >
                {searchResponse.results.map((result) => (
                  <ResultCard
                    key={result.id}
                    result={result}
                    highlightQuery={searchResponse.rawQuery}
                    isHighlighted={highlightedPos === result.position}
                  />
                ))}
              </section>
            </div>
          ) : null}
        </main>
      )}

      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <HostHubSymbol size={16} />
            <HostHubWordmark height={12} />
            <span aria-hidden="true">·</span>
            <span>Global Myanmar Diaspora Meta-Search</span>
          </span>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            {providerLabel}
          </button>
        </div>
      </footer>

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        historyCount={history.length}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
        onClearHistory={() => persistHistory([])}
      />
    </div>
  );
}

export default App;
