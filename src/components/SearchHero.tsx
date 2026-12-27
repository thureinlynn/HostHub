import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, MapPin, Search, Sparkles, TrendingUp, X } from 'lucide-react';
import { UI_COPY, type LanguageCode } from '../data/i18n';
import { buildDetailHash } from '../routing/hashRouter';
import type { Listing } from '../types/listing';
import type { StateInfo } from '../types/state';

interface SearchHeroProps {
  query: string;
  selectedState: string;
  states: StateInfo[];
  totalIndexedCount: number;
  language: LanguageCode;
  normalizedCityLabel: string | null;
  didYouMean: string[];
  instantMatches: Listing[];
  preloadedSuggestions: Listing[];
  onQueryChange: (q: string) => void;
  onStateChange: (stateCode: string) => void;
  onSearchSubmit: () => void;
  onNavigate: (hash: string) => void;
}

const QUICK_SEARCHES = [
  'mohinga',
  'nyc',
  'indianapolis',
  'TPS lawyer',
  'monastery',
  'daly city',
  'fort wayne',
];

const ANIMATED_HINTS_EN = [
  'Search mohinga in Queens...',
  'Find a Burmese TPS immigration lawyer...',
  'Explore Burmese groceries in Indianapolis...',
  'Locate monasteries near Daly City...',
  'Search Burmese tax & accounting...',
];

const ANIMATED_HINTS_MM = [
  'မုန့်ဟင်းခါးဆိုင် ရှာရန်...',
  'လူဝင်မှုကြီးကြပ်ရေး ရှေ့နေ ရှာရန်...',
  'မြန်မာကုန်စုံဆိုင်များ ရှာရန်...',
  'ဘုန်းကြီးကျောင်းများ ရှာရန်...',
];

export function SearchHero({
  query,
  selectedState,
  states,
  totalIndexedCount,
  language,
  normalizedCityLabel,
  didYouMean,
  instantMatches,
  preloadedSuggestions,
  onQueryChange,
  onStateChange,
  onSearchSubmit,
  onNavigate,
}: SearchHeroProps) {
  const [focused, setFocused] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const activeStatesCount = states.filter((s) => s.status === 'active').length;
  const activeStateInfo =
    selectedState === 'ALL' ? null : states.find((s) => s.code === selectedState);
  const t = UI_COPY[language];
  const isMm = language === 'mm';
  const hints = isMm ? ANIMATED_HINTS_MM : ANIMATED_HINTS_EN;

  // Typewriter animation for idle search placeholder text
  useEffect(() => {
    if (focused || query.length > 0) return;

    const currentPhrase = hints[hintIndex % hints.length] || hints[0];
    let delay = deleting ? 28 : 55;

    if (!deleting && typedText === currentPhrase) {
      delay = 1600;
    } else if (deleting && typedText === '') {
      delay = 220;
    }

    const timer = window.setTimeout(() => {
      if (!deleting && typedText === currentPhrase) {
        setDeleting(true);
      } else if (deleting && typedText === '') {
        setDeleting(false);
        setHintIndex((prev) => (prev + 1) % hints.length);
      } else if (deleting) {
        setTypedText(currentPhrase.slice(0, Math.max(0, typedText.length - 1)));
      } else {
        setTypedText(currentPhrase.slice(0, typedText.length + 1));
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [focused, query, hintIndex, typedText, deleting, hints]);

  // Keyboard "/" shortcut to focus Google-style search bar immediately
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        setFocused(true);
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close instant / preloaded suggestions dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  const isSearchActive = focused || query.trim().length > 0;
  const showSuggestionsPopover = focused;
  const hasTypedQuery = query.trim().length > 0;
  const displaySuggestions = hasTypedQuery ? instantMatches : preloadedSuggestions;

  const activateSearch = () => {
    setFocused(true);
    inputRef.current?.focus();
  };

  return (
    <section className="relative border-b border-slate-200/70 dark:border-white/10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-6 sm:pt-7 sm:pb-8">
        {/* Centered Brand Wordmark above Smaller Fancy Subtitle */}
        <div className="text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-white/10 text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-3 shadow-2xs">
            <Sparkles className="h-3 w-3 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
            <span className="text-[#048A4B] dark:text-emerald-400">
              {selectedState === 'ALL'
                ? `${t.allActiveStates} (${activeStatesCount})`
                : isMm
                  ? `${activeStateInfo?.name_mm ?? selectedState} (${selectedState})`
                  : `${activeStateInfo?.name ?? selectedState} (${selectedState})`}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span className="tabular-nums">
              {totalIndexedCount} {totalIndexedCount === 1 ? t.servicesSingular : t.servicesPlural}
            </span>
          </div>

          <div
            data-testid="hero-brand-title"
            className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-none"
          >
            <span className="text-[#DC2626]">Host</span>
            <span className="text-[#D97706]">Hub</span>
          </div>

          <h1 className="mt-1.5 font-fancy italic text-sm sm:text-base font-medium tracking-wide text-slate-600 dark:text-slate-300 text-balance">
            {t.heroHeadline}
          </h1>
        </div>

        {/* Interactive Animated Google-Style Search Capsule */}
        <div ref={wrapperRef} className="relative mt-5 max-w-4xl mx-auto z-30">
          <form
            data-testid="search-capsule-form"
            data-active={isSearchActive ? 'true' : 'false'}
            onSubmit={(e) => {
              e.preventDefault();
              setFocused(false);
              onSearchSubmit();
            }}
            className={`liquid-glass-strong rounded-[26px] p-2 transition-all duration-200 ${
              isSearchActive
                ? 'ring-2 ring-[#048A4B] dark:ring-emerald-400 scale-[1.01] shadow-[0_18px_40px_-10px_rgba(4,138,75,0.28)]'
                : 'ring-1 ring-emerald-500/20 dark:ring-emerald-400/20 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.12)] hover:ring-emerald-500/40'
            }`}
            role="search"
            aria-label="Search US Burmese Services"
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              {/* Prominent Animated Search Field */}
              <div
                className="relative flex-1 min-w-0"
                onClick={activateSearch}
                onTouchStart={activateSearch}
              >
                <label htmlFor="hosthub-search-input" className="sr-only">
                  {t.searchPlaceholder}
                </label>
                <Search
                  className={`h-5 w-5 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-transform duration-200 ${
                    isSearchActive
                      ? 'text-[#048A4B] dark:text-emerald-400 scale-110'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                  aria-hidden="true"
                />

                {/* Animated Typewriter Overlay when idle */}
                {!focused && query.length === 0 && (
                  <div
                    aria-hidden="true"
                    data-testid="search-animated-hint"
                    className="pointer-events-none absolute inset-y-0 left-12 right-12 flex items-center overflow-hidden text-sm sm:text-base font-medium text-slate-400 dark:text-slate-400 select-none"
                  >
                    <span className="truncate">{typedText || hints[0]}</span>
                    <span
                      className="ml-0.5 inline-block w-0.5 h-4 sm:h-5 bg-[#048A4B] dark:bg-emerald-400 animate-caret-blink shrink-0"
                    />
                  </div>
                )}

                <input
                  ref={inputRef}
                  id="hosthub-search-input"
                  type="search"
                  value={query}
                  onFocus={() => setFocused(true)}
                  onTouchStart={() => setFocused(true)}
                  onChange={(e) => {
                    onQueryChange(e.target.value);
                    setFocused(true);
                  }}
                  placeholder={focused ? t.searchPlaceholder : ''}
                  className={`w-full h-13 sm:h-14 pl-12 pr-14 rounded-2xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-400 text-sm sm:text-base font-medium focus:outline-none transition-colors ${
                    isSearchActive
                      ? 'bg-white dark:bg-slate-900'
                      : 'bg-white/90 dark:bg-slate-900/75'
                  }`}
                />

                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                  {query ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQueryChange('');
                        inputRef.current?.focus();
                      }}
                      aria-label="Clear search query"
                      className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 btn-snappy cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <kbd className="hidden md:inline-flex items-center px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-mono text-slate-400">
                      /
                    </kbd>
                  )}
                </div>
              </div>

              <div className="hidden sm:block h-8 w-px bg-slate-200/90 dark:bg-slate-700 shrink-0" aria-hidden="true" />

              {/* State Selector + Prominent Search Button */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex-1 sm:flex-initial sm:w-60">
                  <label htmlFor="hosthub-state-select" className="sr-only">
                    Select US State
                  </label>
                  <MapPin
                    className="h-4 w-4 text-[#DC2626] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <select
                    id="hosthub-state-select"
                    value={selectedState}
                    onChange={(e) => onStateChange(e.target.value)}
                    className="w-full h-12 sm:h-13 pl-9 pr-6 rounded-2xl bg-white/90 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm font-semibold focus:outline-none focus:border-[#048A4B] cursor-pointer transition-colors"
                  >
                    <option value="ALL">
                      {t.allActiveStates} ({activeStatesCount})
                    </option>
                    {states.map((st) => (
                      <option key={st.code} value={st.code}>
                        {isMm ? st.name_mm : st.name} ({st.code}) — {st.status === 'active' ? 'Active' : 'Coming Soon'}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="h-12 sm:h-13 px-6 rounded-2xl bg-gradient-to-r from-[#048A4B] to-[#059669] hover:from-[#036E3C] hover:to-[#048A4B] text-white text-sm font-bold shadow-[0_6px_20px_-4px_rgba(4,138,75,0.5)] btn-snappy whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.searchBtn}
                </button>
              </div>
            </div>
          </form>

          {/* Preloaded & Instant Search Suggestions Popover */}
          {showSuggestionsPopover && (
            <div
              data-testid="search-suggestions-popover"
              className="absolute left-0 right-0 mt-2 liquid-glass-strong rounded-2xl p-3 shadow-2xl animate-snappy-enter"
            >
              {!hasTypedQuery && (
                <div className="mb-2.5 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                  <div className="px-2 pb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#048A4B] dark:text-emerald-400">
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isMm ? 'လူကြိုက်များသော ရှာဖွေမှုများ' : 'Quick Preloaded Searches'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 px-1">
                    {QUICK_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          onQueryChange(term);
                          inputRef.current?.focus();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-100/90 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 hover:text-[#048A4B] dark:hover:text-emerald-300 btn-snappy cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="px-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {hasTypedQuery
                  ? isMm
                    ? 'တိုက်ရိုက်တွေ့ရှိမှုများ'
                    : `Matching Services (${displaySuggestions.length})`
                  : isMm
                    ? 'အကြံပြု ဝန်ဆောင်မှုများ'
                    : 'Preloaded Top Services'}
              </div>

              {displaySuggestions.length === 0 ? (
                <p className="px-2 py-3 text-xs text-slate-500 dark:text-slate-400">
                  No direct matches for &ldquo;{query}&rdquo;. Try a broader city or keyword above.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200/60 dark:divide-slate-800">
                  {displaySuggestions.slice(0, 5).map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setFocused(false);
                          onNavigate(buildDetailHash(item.slug));
                        }}
                        className="w-full px-2.5 py-2.5 rounded-xl hover:bg-emerald-50/80 dark:hover:bg-emerald-950/50 flex items-center justify-between gap-3 text-left btn-snappy cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {isMm && item.name_mm ? item.name_mm : item.name_en}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {item.city}, {item.state} · {item.tags.slice(0, 3).join(' · ')}
                          </p>
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-[#048A4B] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Snappy Quick Search Prompts */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400 font-medium">{t.tryLabel}</span>
          {QUICK_SEARCHES.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                onQueryChange(term);
                setFocused(true);
              }}
              className="px-3 py-1.5 rounded-xl liquid-glass text-slate-700 dark:text-slate-200 hover:text-[#048A4B] dark:hover:text-emerald-400 hover:border-emerald-300 dark:hover:border-emerald-600 font-semibold btn-snappy whitespace-nowrap cursor-pointer"
            >
              {term}
            </button>
          ))}
        </div>

        {/* Smart Search Feedback: Alias normalization & Did you mean */}
        {(normalizedCityLabel || didYouMean.length > 0) && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
            {normalizedCityLabel && (
              <span className="px-3 py-1 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-emerald-200 dark:border-emerald-800">
                Smart match: <strong className="text-slate-900 dark:text-white">{normalizedCityLabel}</strong>
              </span>
            )}
            {didYouMean.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 px-3 py-1 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800">
                <span>Did you mean:</span>
                {didYouMean.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => onQueryChange(suggestion)}
                    className="font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
