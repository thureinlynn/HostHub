import {
  CheckCircle2,
  Globe,
  Moon,
  PlusCircle,
  Settings,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AISummaryPanel } from './components/AISummaryPanel';
import { CategoryChips } from './components/CategoryChips';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { ResultCard } from './components/ResultCard';
import { SearchBar } from './components/SearchBar';
import { SettingsModal } from './components/SettingsModal';
import { SubmitListingModal } from './components/SubmitListingModal';
import { VerifiedDirectorySection } from './components/VerifiedDirectorySection';
import { UI_COPY } from './i18n/translations';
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
  UiLanguage,
  VerifiedListing,
} from './types/search';
import { addSearchHistoryItem, CATEGORY_DEFINITIONS } from './utils/myanmarFilter';

const SETTINGS_STORAGE_KEY = 'hosthub_settings_v1';
const HISTORY_STORAGE_KEY = 'hosthub_recent_searches_v1';
const THEME_STORAGE_KEY = 'hosthub_theme';
const USER_LISTINGS_STORAGE_KEY = 'hosthub_user_listings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  serperApiKey: '',
  summaryLanguage: 'en',
  uiLanguage: 'en',
};

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      serperApiKey: typeof parsed.serperApiKey === 'string' ? parsed.serperApiKey : '',
      summaryLanguage: parsed.summaryLanguage === 'mm' ? 'mm' : 'en',
      uiLanguage: parsed.uiLanguage === 'mm' ? 'mm' : 'en',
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
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SearchHistoryItem =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof item.query === 'string' &&
              item.query.trim().length > 0,
          ),
      )
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `hist-${idx}`,
        query: item.query.trim(),
        country: (typeof item.country === 'string' && item.country
          ? item.country
          : 'Global') as CountryOption,
        category: (typeof item.category === 'string' && item.category
          ? item.category
          : 'all') as CategoryId,
        timestamp: typeof item.timestamp === 'number' ? item.timestamp : Date.now(),
      }))
      .slice(0, 10);
  } catch {
    return [];
  }
}

function loadUserListings(): VerifiedListing[] {
  try {
    const raw = localStorage.getItem(USER_LISTINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VerifiedListing =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof item.id === 'string' &&
            typeof item.name === 'string' &&
            typeof item.city === 'string' &&
            typeof item.country === 'string' &&
            typeof item.description === 'string',
        ),
    );
  } catch {
    return [];
  }
}

const STARTER_EXAMPLES: Array<{
  labelEn: string;
  labelMm: string;
  query: string;
  country: CountryOption;
  category: CategoryId;
}> = [
  {
    labelEn: 'US immigration lawyer',
    labelMm: 'အမေရိကန် ရှေ့နေ',
    query: 'immigration lawyer',
    country: 'United States',
    category: 'lawyers',
  },
  {
    labelEn: 'Bangkok condo rental',
    labelMm: 'ဘန်ကောက် အခန်းငှား',
    query: 'Bangkok condo rental',
    country: 'Thailand',
    category: 'housing',
  },
  {
    labelEn: 'Singapore Burmese food',
    labelMm: 'စင်ကာပူ မြန်မာအစားအစာ',
    query: 'Burmese restaurant Peninsula Plaza',
    country: 'Singapore',
    category: 'food',
  },
  {
    labelEn: 'Tokyo doctor clinic',
    labelMm: 'တိုကျို ဆေးခန်း',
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
  const [userListings, setUserListings] = useState<VerifiedListing[]>(loadUserListings);

  const [uiLanguage, setUiLanguage] = useState<UiLanguage>(settings.uiLanguage);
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
  const [isSubmitListingOpen, setIsSubmitListingOpen] = useState(false);
  const [recentAddedListing, setRecentAddedListing] = useState<VerifiedListing | null>(null);

  const activeRunIdRef = useRef(0);
  const t = UI_COPY[uiLanguage];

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
    setUiLanguage(next.uiLanguage);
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

  const handleToggleUiLanguage = (nextLang: UiLanguage) => {
    const updated: AppSettings = {
      ...settings,
      uiLanguage: nextLang,
      summaryLanguage: nextLang,
    };
    persistSettings(updated);
    if (searchResponse && searchResponse.results.length > 0) {
      void runSummaryForResponse(searchResponse, nextLang, activeRunIdRef.current);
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
      targetUserListings?: VerifiedListing[];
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
      const effectiveListings = opts.targetUserListings ?? userListings;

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
          userSubmittedListings: effectiveListings,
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
    [
      country,
      activeCategory,
      strictFilter,
      settings,
      summaryLanguage,
      userListings,
      runSummaryForResponse,
    ],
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

  const handleAddUserListing = (listing: VerifiedListing) => {
    const nextListings = [listing, ...userListings];
    setUserListings(nextListings);
    setRecentAddedListing(listing);
    try {
      localStorage.setItem(USER_LISTINGS_STORAGE_KEY, JSON.stringify(nextListings));
    } catch {
      // ignore storage error
    }
  };

  const isCompletelyEmpty =
    Boolean(searchResponse) &&
    searchResponse!.results.length === 0 &&
    searchResponse!.verifiedResults.length === 0;

  return (
    <div className="min-h-screen flex flex-col hosthub-mesh text-slate-900 dark:text-slate-100 overflow-x-clip">
      {/* Top Bar */}
      <header
        className={`${
          hasSearched
            ? 'sticky top-0 z-30 bg-[#F6F9FC]/90 dark:bg-[#080C12]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80'
            : 'border-b border-transparent'
        }`}
      >
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-6">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={handleResetHome}
            aria-label="HostHub Home"
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40 rounded-lg"
          >
            <HostHubSymbol size={hasSearched ? 28 : 32} />
            {hasSearched && (
              <span className="hidden sm:inline-flex">
                <HostHubWordmark height={19} />
              </span>
            )}
          </button>

          {/* Compact Search Bar in Results View */}
          {hasSearched && (
            <div className="hidden md:block flex-1 max-w-2xl">
              <SearchBar
                compact
                query={query}
                country={country}
                uiLanguage={uiLanguage}
                onQueryChange={setQuery}
                onCountryChange={handleCountryChange}
                onSubmit={(q) => void runSearch({ queryText: q ?? query })}
                isLoading={isSearching}
              />
            </div>
          )}

          {/* Action Zone */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Submit a Listing CTA Button */}
            <button
              type="button"
              onClick={() => setIsSubmitListingOpen(true)}
              data-testid="submit-listing-btn"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-teal-600 via-emerald-600 to-teal-700 hover:from-teal-500 hover:via-emerald-500 hover:to-teal-600 shadow-sm shadow-teal-600/20 hover:shadow-md active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0 myanmar-text"
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.submitListing}</span>
              <span className="sm:hidden">{uiLanguage === 'mm' ? 'ထည့်မည်' : 'Submit'}</span>
            </button>

            {/* Language Toggle (EN / မြန်မာ) */}
            <div
              role="group"
              aria-label={t.switchLangLabel}
              data-testid="ui-language-toggle"
              className="inline-flex items-center p-0.5 rounded-xl bg-white/90 dark:bg-[#111824] border border-slate-200/90 dark:border-slate-800 shadow-2xs shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1 hidden sm:block" aria-hidden="true" />
              <button
                type="button"
                data-testid="ui-lang-en-btn"
                onClick={() => handleToggleUiLanguage('en')}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer leading-none ${
                  uiLanguage === 'en'
                    ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                data-testid="ui-lang-mm-btn"
                onClick={() => handleToggleUiLanguage('mm')}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer leading-relaxed ${
                  uiLanguage === 'mm'
                    ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                မြန်မာ
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              data-testid="theme-toggle-btn"
              className="p-2 rounded-xl bg-white/80 dark:bg-[#111824]/80 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-400/60 hover:text-teal-700 dark:hover:text-teal-300 transition-all cursor-pointer min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Open Search Settings"
              data-testid="settings-btn"
              className="p-2 rounded-xl bg-white/80 dark:bg-[#111824]/80 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-400/60 hover:text-teal-700 dark:hover:text-teal-300 transition-all cursor-pointer min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Compact Search Input inside Results Header */}
        {hasSearched && (
          <div className="md:hidden px-4 pb-2.5">
            <SearchBar
              compact
              query={query}
              country={country}
              uiLanguage={uiLanguage}
              onQueryChange={setQuery}
              onCountryChange={handleCountryChange}
              onSubmit={(q) => void runSearch({ queryText: q ?? query })}
              isLoading={isSearching}
            />
          </div>
        )}
      </header>

      {/* Submitted Listing Confirmation Banner */}
      {recentAddedListing && (
        <div className="max-w-3xl w-full mx-auto px-4 mt-2">
          <div
            data-testid="listing-added-banner"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50/95 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 shadow-xs"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="myanmar-text">
                <strong>{recentAddedListing.name}</strong> ({recentAddedListing.city},{' '}
                {recentAddedListing.country}){' '}
                {uiLanguage === 'mm'
                  ? 'ကို HostHub လမ်းညွှန်သို့ ထည့်သွင်းပြီးပါပြီ။'
                  : 'was added to your HostHub Directory.'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = recentAddedListing;
                  setQuery(target.name);
                  setCountry(target.country);
                  setActiveCategory(target.category);
                  setRecentAddedListing(null);
                  void runSearch({
                    queryText: target.name,
                    targetCountry: target.country,
                    targetCategory: target.category,
                  });
                }}
                className="font-semibold underline hover:text-emerald-700 dark:hover:text-white cursor-pointer"
              >
                {uiLanguage === 'mm' ? 'ရှာကြည့်ရန်' : 'Search now'}
              </button>
              <button
                type="button"
                onClick={() => setRecentAddedListing(null)}
                className="text-emerald-700/70 dark:text-emerald-300/70 hover:text-emerald-900 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      {!hasSearched ? (
        <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-14">
          <div className="w-full max-w-3xl mx-auto text-center">
            {/* Full Stacked Symbol + Wordmark Logo & Bilingual Tagline */}
            <h1 className="flex items-center justify-center mb-3.5">
              <img
                src={HOSTHUB_FULL_LOGO_SRC}
                alt="HostHub"
                className="h-36 sm:h-44 w-auto object-contain select-none drop-shadow-xs"
              />
            </h1>

            <p className="text-sm sm:text-base font-medium text-slate-600 dark:text-slate-300 mb-7 myanmar-text text-balance">
              {t.tagline}
            </p>

            {/* Primary Search Bar with Animated Typewriter Description */}
            <div className="mb-5 text-left">
              <SearchBar
                query={query}
                country={country}
                uiLanguage={uiLanguage}
                onQueryChange={setQuery}
                onCountryChange={handleCountryChange}
                onSubmit={(q) => void runSearch({ queryText: q ?? query })}
                isLoading={isSearching}
                autoFocus
              />
            </div>

            {/* Colorful Single-Language Category Buttons with Icons */}
            <div className="mb-8">
              <CategoryChips
                variant="home"
                activeCategory={activeCategory}
                uiLanguage={uiLanguage}
                onSelectCategory={handleCategorySelect}
              />
            </div>

            {/* Recent Searches or Starter Examples */}
            {history.length > 0 ? (
              <section aria-label={t.recentSearches} className="text-left max-w-2xl mx-auto pt-2">
                <div className="flex items-center justify-between mb-2.5">
                  <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 myanmar-text">
                    {t.recentSearches}
                  </h2>
                  <button
                    type="button"
                    onClick={() => persistHistory([])}
                    className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer myanmar-text"
                  >
                    {t.clear}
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
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs bg-white/90 dark:bg-[#111824]/90 border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-teal-500/50 hover:-translate-y-0.5 shadow-2xs transition-all cursor-pointer myanmar-text"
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
              <section aria-label={t.trySearching} className="max-w-2xl mx-auto pt-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5 myanmar-text">
                  {t.trySearching}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {STARTER_EXAMPLES.map((ex) => (
                    <button
                      key={ex.labelEn}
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
                      className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white/90 dark:bg-[#111824]/90 border border-slate-200/90 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-500/50 hover:text-teal-700 dark:hover:text-teal-300 hover:-translate-y-0.5 shadow-2xs transition-all cursor-pointer myanmar-text"
                    >
                      {uiLanguage === 'mm' ? ex.labelMm : ex.labelEn}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>
      ) : (
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
          {/* Category Tabs Bar + Strict Myanmar Filter Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800/80">
            <CategoryChips
              variant="bar"
              activeCategory={activeCategory}
              uiLanguage={uiLanguage}
              onSelectCategory={handleCategorySelect}
            />

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleStrictToggle}
                aria-pressed={strictFilter}
                data-testid="strict-filter-toggle"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer whitespace-nowrap shrink-0 myanmar-text ${
                  strictFilter
                    ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300'
                    : 'bg-white dark:bg-[#111824] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {strictFilter ? (
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {t.strictFilter}: {strictFilter ? t.on : t.off}
                </span>
              </button>
            </div>
          </div>

          {/* Search Status Meta Line */}
          {searchResponse && !isSearching && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums myanmar-text">
                  {searchResponse.verifiedResults.length + searchResponse.results.length}{' '}
                  {uiLanguage === 'mm'
                    ? t.resultsWord
                    : searchResponse.verifiedResults.length + searchResponse.results.length === 1
                      ? t.resultWord
                      : t.resultsWord}
                </span>
                {strictFilter &&
                  searchResponse.totalUnfilteredCount > searchResponse.results.length && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums myanmar-text">
                        {searchResponse.totalUnfilteredCount - searchResponse.results.length}{' '}
                        {t.filteredOutSuffix}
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
                  {searchResponse.engineWarning.toLowerCase().includes('serper') ? (
                    <button
                      type="button"
                      onClick={() => setIsSettingsOpen(true)}
                      className="underline font-medium cursor-pointer"
                    >
                      Manage key in Settings
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void runSearch({ queryText: query, saveHistory: false })}
                      className="underline font-medium cursor-pointer"
                    >
                      Retry live web search
                    </button>
                  )}
                </p>
              )}
            </div>
          )}

          {/* Main Results Area */}
          {isSearching ? (
            <LoadingSkeleton />
          ) : searchError ? (
            <div className="rounded-2xl bg-white dark:bg-[#111824] border border-red-200 dark:border-red-900/60 p-6 max-w-2xl">
              <h2 className="text-base font-semibold text-red-700 dark:text-red-400 mb-1.5">
                Search request could not be completed
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">{searchError}</p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void runSearch({ queryText: query, saveHistory: false })}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:brightness-110 cursor-pointer"
                >
                  Retry Search
                </button>
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Open Settings
                </button>
              </div>
            </div>
          ) : isCompletelyEmpty ? (
            <div
              data-testid="empty-results-state"
              className="rounded-2xl bg-white dark:bg-[#111824] border border-slate-200 dark:border-slate-800 p-8 max-w-2xl text-center mx-auto my-6"
            >
              <Sparkles
                className="w-7 h-7 text-teal-600 dark:text-teal-400 mx-auto mb-3"
                aria-hidden="true"
              />
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-2 myanmar-text">
                {t.emptyTitle} ({searchResponse?.country})
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 myanmar-text">
                {t.emptyFallbackHint}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {strictFilter && (
                  <button
                    type="button"
                    onClick={handleStrictToggle}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:brightness-110 cursor-pointer myanmar-text"
                  >
                    {t.turnOffStrict}
                  </button>
                )}
                {country !== 'Global' && (
                  <button
                    type="button"
                    onClick={() => handleCountryChange('Global')}
                    className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer myanmar-text"
                  >
                    {t.searchGlobalInstead}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetHome}
                  className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer myanmar-text"
                >
                  {t.backToHome}
                </button>
              </div>
            </div>
          ) : searchResponse ? (
            <div className="space-y-6">
              {/* Pinned HostHub Verified Directory Section ABOVE regular web results */}
              <VerifiedDirectorySection
                listings={searchResponse.verifiedResults}
                uiLanguage={uiLanguage}
              />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Right Sidebar on Desktop */}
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

                {/* Left / Main Live Web Results Column */}
                <section
                  aria-label={t.webResultsHeading}
                  className="lg:col-span-8 lg:order-1 space-y-4"
                >
                  {searchResponse.verifiedResults.length > 0 && searchResponse.results.length > 0 && (
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 myanmar-text">
                      {t.webResultsHeading}
                    </h2>
                  )}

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
            </div>
          ) : null}
        </main>
      )}

      <footer className="border-t border-slate-200/70 dark:border-slate-800/70 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 myanmar-text">
            <HostHubSymbol size={16} />
            <HostHubWordmark height={12} />
            <span aria-hidden="true">·</span>
            <span>{t.footerNote}</span>
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            HostHub Verified + Live Web Hybrid Search
          </span>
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

      <SubmitListingModal
        isOpen={isSubmitListingOpen}
        uiLanguage={uiLanguage}
        onClose={() => setIsSubmitListingOpen(false)}
        onAddListing={handleAddUserListing}
      />
    </div>
  );
}

export default App;
