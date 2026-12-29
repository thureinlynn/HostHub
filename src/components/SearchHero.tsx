import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Bot, MapPin, Search, Sparkles, TrendingUp, X } from 'lucide-react';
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
  onAskAiSearch: (question: string) => void;
  onOpenAiPopup: () => void;
  onScrollToResults: () => void;
  onNavigate: (hash: string) => void;
}

const QUICK_SEARCHES = [
  'Where can I get mohinga in Queens?',
  'TPS lawyer in NYC',
  'Burmese doctor near Elmhurst',
  'How do I add my business page?',
  'monastery',
  'fort wayne',
];

const ANIMATED_HINTS_EN = [
  'Ask AI: Where can I find mohinga in Queens?',
  'Ask AI: Find a Burmese TPS immigration lawyer...',
  'Ask AI: How do I add my business page to HostHub?',
  'Explore Burmese groceries in Indianapolis...',
  'Locate monasteries near Daly City...',
];

const ANIMATED_HINTS_MM = [
  'AI ကိုမေးရန်: Queens မှာ မုန့်ဟင်းခါးဆိုင် ဘယ်မှာရှိလဲ...',
  'AI ကိုမေးရန်: လူဝင်မှုကြီးကြပ်ရေး ရှေ့နေ ရှာပေးပါ...',
  'AI ကိုမေးရန်: ကိုယ့်လုပ်ငန်းစာမျက်နှာ ဘယ်လိုထည့်ရမလဲ...',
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
  onAskAiSearch,
  onOpenAiPopup,
  onScrollToResults,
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
        <div className="flex flex-col items-center text-center max-w-2xl mx-auto">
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
            className="relative inline-flex items-baseline justify-center font-logo text-4xl sm:text-[52px] font-extrabold tracking-[-0.045em] leading-[1.02] select-none pr-1 drop-shadow-[0_2px_10px_rgba(217,119,6,0.14)] dark:drop-shadow-[0_3px_14px_rgba(0,0,0,0.45)]"
          >
            <span className="bg-gradient-to-b from-[#EF3B36] via-[#DC2626] to-[#B91C1C] dark:from-[#F87171] dark:via-[#EF4444] dark:to-[#DC2626] bg-clip-text text-transparent pb-0.5">
              Host
            </span>
            <span className="bg-gradient-to-b from-[#FBBF24] via-[#F59E0B] to-[#D97706] dark:from-[#FDE047] dark:via-[#FBBF24] dark:to-[#D97706] bg-clip-text text-transparent pb-0.5">
              Hub
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="pointer-events-none absolute -top-0.5 -right-2.5 sm:-right-3 h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#F59E0B] dark:text-[#FBBF24]"
              fill="currentColor"
            >
              <path d="M12 0C12.7 6.8 17.2 11.3 24 12C17.2 12.7 12.7 17.2 12 24C11.3 17.2 6.8 12.7 0 12C6.8 11.3 11.3 6.8 12 0Z" />
            </svg>
          </div>

          <h1 className="mt-1.5 font-roboto text-sm sm:text-base font-medium tracking-tight text-slate-600 dark:text-slate-300 text-balance">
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
              onScrollToResults();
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
                  className={`w-full h-13 sm:h-14 pl-12 pr-24 rounded-2xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-400 text-sm sm:text-base font-medium focus:outline-none transition-colors ${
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
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFocused(false);
                      if (query.trim()) {
                        onAskAiSearch(query.trim());
                      } else {
                        onOpenAiPopup();
                      }
                    }}
                    aria-label="Ask HostHub AI"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 border border-emerald-200/80 dark:border-emerald-800/70 text-[11px] font-bold text-[#048A4B] dark:text-emerald-300 btn-snappy cursor-pointer"
                  >
                    <Bot className="h-3 w-3" aria-hidden="true" />
                    <span>AI</span>
                  </button>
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
                  className="h-12 sm:h-13 px-5 sm:px-6 rounded-2xl bg-gradient-to-r from-[#048A4B] to-[#059669] hover:from-[#036E3C] hover:to-[#048A4B] text-white text-sm font-bold shadow-[0_6px_20px_-4px_rgba(4,138,75,0.5)] btn-snappy whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>{t.searchBtn}</span>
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
              {hasTypedQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setFocused(false);
                    onAskAiSearch(query.trim());
                  }}
                  className="mb-2.5 w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50/70 dark:from-emerald-950/60 dark:to-teal-950/40 border border-emerald-200/90 dark:border-emerald-800/70 hover:border-[#048A4B] flex items-center justify-between gap-3 text-left btn-snappy cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-7 w-7 rounded-lg bg-[#048A4B] text-white flex items-center justify-center shrink-0">
                      <Bot className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {isMm ? `HostHub AI ကိုမေးရန်: "${query.trim()}"` : `Ask HostHub AI: "${query.trim()}"`}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        {isMm
                          ? 'ဝန်ဆောင်မှုများနှင့် ဝက်ဘ်ဆိုဒ်အချက်အလက်များမှ ရှာဖွေဖြေကြားပေးမည်'
                          : 'Answers from HostHub directory & website knowledge'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[#048A4B] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <div className="mb-2.5 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                  <div className="px-2 pb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#048A4B] dark:text-emerald-400">
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isMm ? 'လူကြိုက်များသော ရှာဖွေမှုများ' : 'Quick AI Searches'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 px-1">
                    {QUICK_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          onQueryChange(term);
                          setFocused(false);
                          onAskAiSearch(term);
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

        {/* Snappy Quick Searches */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400 font-medium">{t.tryLabel}</span>
          {QUICK_SEARCHES.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                onQueryChange(term);
                setFocused(false);
                if (term.includes('?') || term.toLowerCase().startsWith('how ') || term.toLowerCase().startsWith('where ')) {
                  onAskAiSearch(term);
                } else {
                  onScrollToResults();
                }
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
                    onClick={() => {
                      onQueryChange(suggestion);
                      onAskAiSearch(suggestion);
                    }}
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
