import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Loader2, Plus, Search, Store } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import type { LanguageCode } from '../data/i18n';
import type { CategoryId, Listing } from '../types/listing';
import type { StateInfo } from '../types/state';
import { ListingCard } from './ListingCard';

interface PagesViewProps {
  listings: Listing[];
  states: StateInfo[];
  favoriteByListingId: Map<string, string>;
  favoriteCategories: string[];
  language: LanguageCode;
  onSaveWithCategory: (id: string, categoryLabel: string) => void;
  onRemoveFavorite: (id: string) => void;
  onNavigate: (hash: string) => void;
  onOpenCreatePage: () => void;
}

type PagesSort = 'newest' | 'highest-rated' | 'name-az';

const BATCH_SIZE = 12;

export function PagesView({
  listings,
  states,
  favoriteByListingId,
  favoriteCategories,
  language,
  onSaveWithCategory,
  onRemoveFavorite,
  onNavigate,
  onOpenCreatePage,
}: PagesViewProps) {
  const isMm = language === 'mm';
  const [queryText, setQueryText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [selectedState, setSelectedState] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<PagesSort>('newest');
  const [visibleCount, setVisibleCount] = useState<number>(BATCH_SIZE);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);

  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const loadTimerRef = useRef<number | null>(null);

  const filteredListings = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const list = listings.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (selectedState !== 'ALL' && item.state.toUpperCase() !== selectedState.toUpperCase()) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.name_en,
        item.name_mm ?? '',
        item.city,
        item.state,
        item.category,
        ...(item.tags ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sortBy === 'newest') {
      sorted.sort((a, b) => {
        const aOwnerBoost = a.createdBy ? 1 : 0;
        const bOwnerBoost = b.createdBy ? 1 : 0;
        if (bOwnerBoost !== aOwnerBoost) return bOwnerBoost - aOwnerBoost;
        const ta = Date.parse(a.updated_at || '') || 0;
        const tb = Date.parse(b.updated_at || '') || 0;
        return tb - ta;
      });
    } else if (sortBy === 'highest-rated') {
      sorted.sort(
        (a, b) =>
          (b.avg_rating || 0) - (a.avg_rating || 0) ||
          (b.review_count || 0) - (a.review_count || 0),
      );
    } else {
      sorted.sort((a, b) => a.name_en.localeCompare(b.name_en));
    }
    return sorted;
  }, [listings, queryText, selectedCategory, selectedState, sortBy]);

  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
    setLoadingMore(false);
  }, [queryText, selectedCategory, selectedState, sortBy]);

  const hasMore = visibleCount < filteredListings.length;

  const triggerLoadMore = useCallback(() => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    if (loadTimerRef.current) window.clearTimeout(loadTimerRef.current);
    loadTimerRef.current = window.setTimeout(() => {
      setVisibleCount((prev) => Math.min(filteredListings.length, prev + BATCH_SIZE));
      setLoadingMore(false);
    }, 180);
  }, [hasMore, loadingMore, filteredListings.length]);

  useEffect(() => {
    return () => {
      if (loadTimerRef.current) window.clearTimeout(loadTimerRef.current);
    };
  }, []);

  // Scroll & IntersectionObserver loading when browsing business pages
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          triggerLoadMore();
        }
      },
      { rootMargin: '260px 0px' },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, triggerLoadMore]);

  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY;
      setShowBackToTop(scrolled > 320);
      if (hasMore && !loadingMore) {
        const bottomGap =
          document.documentElement.scrollHeight - (window.innerHeight + window.scrollY);
        if (bottomGap < 340) {
          triggerLoadMore();
        }
      }
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasMore, loadingMore, triggerLoadMore]);

  const visibleListings = useMemo(
    () => filteredListings.slice(0, visibleCount),
    [filteredListings, visibleCount],
  );

  const activeStates = useMemo(
    () => states.filter((s) => s.status === 'active' || listings.some((l) => l.state === s.code)),
    [states, listings],
  );

  return (
    <main
      data-testid="pages-view"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-6 animate-snappy-enter"
    >
      {/* Upper Section: Title + Create Page CTA */}
      <section className="liquid-glass rounded-3xl p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#048A4B] dark:text-emerald-400">
            <Store className="h-4 w-4" aria-hidden="true" />
            <span>
              {isMm ? 'မြန်မာလုပ်ငန်း စာမျက်နှာများ' : 'Burmese Business Pages'}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {isMm ? 'လုပ်ငန်းနှင့် ဝန်ဆောင်မှု စာမျက်နှာများ' : 'Browse All Business Pages'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {isMm
              ? `စုစုပေါင်း လုပ်ငန်း ${filteredListings.length} ခုကို အောက်သို့ဆွဲကြည့်၍ ရှာဖွေနိုင်ပါသည်။ သင့်လုပ်ငန်းကိုလည်း ကိုယ်တိုင်ထည့်သွင်းနိုင်ပါသည်။`
              : `Explore ${filteredListings.length} Burmese businesses across the US or add your own business page.`}
          </p>
        </div>

        <button
          type="button"
          data-testid="create-page-btn"
          onClick={onOpenCreatePage}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-sm font-semibold shadow-sm btn-snappy whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{isMm ? 'စာမျက်နှာ ဖန်တီးမည်' : 'Create Page'}</span>
        </button>
      </section>

      {/* Filter & Search Strip */}
      <section className="liquid-glass rounded-2xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="pages-search-input"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={
              isMm
                ? 'လုပ်ငန်းအမည်၊ မြို့ သို့မဟုတ် ဝန်ဆောင်မှုဖြင့် ရှာရန်...'
                : 'Filter business pages by name, city, or tag...'
            }
            className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={isMm ? 'ကဏ္ဍ ရွေးရန်' : 'Filter by category'}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as CategoryId | 'all')}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="all">{isMm ? 'ကဏ္ဍအားလုံး' : 'All Categories'}</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {isMm ? c.name_mm : c.name_en}
              </option>
            ))}
          </select>

          <select
            aria-label={isMm ? 'ပြည်နယ် ရွေးရန်' : 'Filter by state'}
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="ALL">{isMm ? 'ပြည်နယ်အားလုံး' : 'All States'}</option>
            {activeStates.map((st) => (
              <option key={st.code} value={st.code}>
                {st.code} — {st.name}
              </option>
            ))}
          </select>

          <select
            aria-label={isMm ? 'စီစဉ်မှု' : 'Sort pages'}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as PagesSort)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="newest">{isMm ? 'နောက်ဆုံးထည့်သွင်းမှု' : 'Newest Pages'}</option>
            <option value="highest-rated">{isMm ? 'အမှတ်အများဆုံး' : 'Highest Rated'}</option>
            <option value="name-az">{isMm ? 'အမည်အစဉ် (A–Z)' : 'Name (A–Z)'}</option>
          </select>
        </div>
      </section>

      {/* Businesses Grid */}
      {filteredListings.length === 0 ? (
        <div className="liquid-glass rounded-2xl p-10 text-center space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {isMm ? 'ကိုက်ညီသော လုပ်ငန်းမတွေ့ပါ' : 'No matching business pages'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {isMm
              ? 'စစ်ထုတ်မှုများကို ပြန်လည်ရှင်းလင်းပါ သို့မဟုတ် လုပ်ငန်းအသစ် ဖန်တီးပါ။'
              : 'Try adjusting your search or create the first listing here.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                setSelectedCategory('all');
                setSelectedState('ALL');
              }}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold btn-snappy cursor-pointer"
            >
              {isMm ? 'အားလုံးပြန်ကြည့်မည်' : 'Clear Filters'}
            </button>
            <button
              type="button"
              onClick={onOpenCreatePage}
              className="px-4 py-2 rounded-xl bg-[#048A4B] text-white text-xs font-semibold btn-snappy cursor-pointer"
            >
              {isMm ? '+ စာမျက်နှာ ဖန်တီးမည်' : '+ Create Page'}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div
            data-testid="pages-listings-grid"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {visibleListings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                savedCategory={favoriteByListingId.get(listing.id) ?? null}
                favoriteCategories={favoriteCategories}
                language={language}
                displayRating={listing.avg_rating}
                displayReviewCount={listing.review_count}
                onSaveWithCategory={onSaveWithCategory}
                onRemoveFavorite={onRemoveFavorite}
                onNavigate={onNavigate}
              />
            ))}
          </div>

          {loadingMore && (
            <div
              data-testid="pages-loading-skeleton"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              aria-live="polite"
            >
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-52 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 p-5 space-y-3 animate-pulse"
                >
                  <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-5 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
                </div>
              ))}
            </div>
          )}

          {/* Scroll Sentinel & Fallback Load More */}
          <div ref={loadMoreRef} className="pt-2 flex flex-col items-center gap-2 text-center">
            {hasMore ? (
              <button
                type="button"
                data-testid="pages-load-more-btn"
                onClick={triggerLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#048A4B] text-xs font-semibold text-slate-700 dark:text-slate-200 btn-snappy cursor-pointer"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>
                  {loadingMore
                    ? isMm
                      ? 'ထပ်မံဖော်ပြနေသည်...'
                      : 'Loading more businesses...'
                    : isMm
                      ? `နောက်ထပ် ကြည့်ရန် (${filteredListings.length - visibleListings.length} ခု ကျန်ရှိ)`
                      : `Load more (${filteredListings.length - visibleListings.length} remaining)`}
                </span>
              </button>
            ) : (
              <p className="text-xs text-slate-400 dark:text-slate-500 py-2 tabular-nums">
                {isMm
                  ? `လုပ်ငန်းစာမျက်နှာ ${filteredListings.length} ခုလုံးကို ပြသပြီးပါပြီ။`
                  : `Showing all ${filteredListings.length} business pages.`}
              </p>
            )}
          </div>
        </>
      )}

      {/* Floating Scroll-to-Top button when scrolled down */}
      {showBackToTop && (
        <button
          type="button"
          data-testid="pages-scroll-top-btn"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={isMm ? 'အပေါ်သို့ ပြန်တက်ရန်' : 'Scroll back to top'}
          className="fixed bottom-20 md:bottom-8 right-4 sm:right-8 z-30 h-11 px-4 rounded-full bg-slate-900 dark:bg-[#048A4B] text-white text-xs font-semibold shadow-lg inline-flex items-center gap-1.5 btn-snappy cursor-pointer"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
          <span>{isMm ? 'အပေါ်သို့' : 'Top'}</span>
        </button>
      )}
    </main>
  );
}
