import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { AddImportModal } from './components/AddImportModal';
import { AdminConsole } from './components/AdminConsole';
import { AuthModal } from './components/AuthModal';
import { ExploreVisuals } from './components/ExploreVisuals';
import { FilterBar } from './components/FilterBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ListingCard } from './components/ListingCard';
import { ListingDetail } from './components/ListingDetail';
import { RequestDataModal } from './components/RequestDataModal';
import { SavedView } from './components/SavedView';
import { SearchHero } from './components/SearchHero';
import { SettingsView } from './components/SettingsView';
import { StatesDirectory } from './components/StatesDirectory';
import { SuggestEditModal } from './components/SuggestEditModal';
import { UI_COPY, type LanguageCode, type ThemeMode } from './data/i18n';
import {
  deduplicateListings,
  getBundledListingsForState,
  loadStateListings,
  loadStatesIndex,
} from './data/loader';
import { STATES_SEED } from './data/statesSeed';
import { navigateToHash, parseHashRoute, type AppRoute } from './routing/hashRouter';
import { searchListings } from './search/engine';
import { defaultAuthAdapter, isConsoleAuthorized } from './storage/authAdapter';
import { defaultRepository } from './storage/localStorageRepository';
import type { AiTrainingConfig } from './types/aiTraining';
import type { SavedFavorite, UserAccount, UserRole } from './types/auth';
import type { Review, SuggestedEdit, UserPointsSummary } from './types/community';
import type { CategoryId, Listing, SearchFilters, SortOption } from './types/listing';
import type { StateDataRequest, StateInfo } from './types/state';

const THEME_STORAGE_KEY = 'hosthub_theme_v1';
const LANGUAGE_STORAGE_KEY = 'hosthub_language_v1';
const PAGE_SIZE = 20;

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  return stored === 'dark' ? 'dark' : 'light';
}

function readInitialLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'en';
  const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  return stored === 'mm' ? 'mm' : 'en';
}

function downloadJsonFile(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseHashRoute(window.location.hash) : { view: 'directory' },
  );
  const [states, setStates] = useState<StateInfo[]>(STATES_SEED);
  const [selectedState, setSelectedState] = useState<string>('ALL');
  const [baseStateListings, setBaseStateListings] = useState<Listing[]>(() =>
    getBundledListingsForState('ALL'),
  );
  const [loadingListings, setLoadingListings] = useState<boolean>(false);

  // Theme & Single-Language preferences
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [language, setLanguage] = useState<LanguageCode>(readInitialLanguage);

  // User account & Staff directory state (Firebase Auth adapter-ready)
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    defaultAuthAdapter.getCurrentUser(),
  );
  const [usersList, setUsersList] = useState<UserAccount[]>(() =>
    defaultAuthAdapter.listUsers(),
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Search filters & Pagination (20 posts per page)
  const [filters, setFilters] = useState<SearchFilters>({
    query: '',
    state: 'ALL',
    category: 'all',
    verifiedOnly: false,
    savedOnly: false,
    sort: 'relevance',
  });
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Repository-backed localStorage state
  const [favorites, setFavorites] = useState<SavedFavorite[]>(() =>
    defaultRepository.getFavorites(),
  );
  const [favoriteCategories, setFavoriteCategories] = useState<string[]>(() =>
    defaultRepository.getFavoriteCategories(),
  );
  const [activatedStateCodes, setActivatedStateCodes] = useState<string[]>(() =>
    defaultRepository.getActivatedStateCodes(),
  );

  const [customListings, setCustomListings] = useState<Listing[]>(() =>
    defaultRepository.getCustomListings(),
  );
  const [reviews, setReviews] = useState<Review[]>(() => defaultRepository.getReviews());
  const [votedReviewIds, setVotedReviewIds] = useState<string[]>(() =>
    defaultRepository.getVotedReviewIds(),
  );
  const [suggestedEdits, setSuggestedEdits] = useState<SuggestedEdit[]>(() =>
    defaultRepository.getSuggestedEdits(),
  );
  const [stateRequests, setStateRequests] = useState<StateDataRequest[]>(() =>
    defaultRepository.getStateRequests(),
  );
  const [pointsSummary, setPointsSummary] = useState<UserPointsSummary>(() =>
    defaultRepository.getPointsSummary(),
  );
  const [aiTraining, setAiTraining] = useState<AiTrainingConfig>(() =>
    defaultRepository.getAiTrainingConfig(),
  );

  // Modals state
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestModalState, setRequestModalState] = useState<string | undefined>(undefined);
  const [addImportModalOpen, setAddImportModalOpen] = useState(false);
  const [suggestEditListing, setSuggestEditListing] = useState<Listing | null>(null);

  const t = UI_COPY[language];
  const isMm = language === 'mm';

  // Sync theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  // Persist language choice
  useEffect(() => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  }, [language]);

  // Hash routing sync
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Load 50-state index
  useEffect(() => {
    let active = true;
    loadStatesIndex().then((list) => {
      if (active) setStates(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const effectiveStates = useMemo(
    () =>
      states.map((st) =>
        activatedStateCodes.includes(st.code) ? { ...st, status: 'active' as const } : st,
      ),
    [states, activatedStateCodes],
  );

  // Load active state dataset modularly
  useEffect(() => {
    let active = true;
    setLoadingListings(true);
    loadStateListings(selectedState, effectiveStates).then((items) => {
      if (active) {
        setBaseStateListings(items);
        setLoadingListings(false);
      }
    });
    return () => {
      active = false;
    };
  }, [selectedState, effectiveStates]);

  // Reviews grouped by listing ID for aggregated metrics
  const reviewsByListing = useMemo(() => {
    const map = new Map<string, Review[]>();
    for (const r of reviews) {
      const list = map.get(r.listing_id) ?? [];
      list.push(r);
      map.set(r.listing_id, list);
    }
    return map;
  }, [reviews]);

  // Merged listings with aggregated review stats + deduplication
  const mergedAllListings = useMemo(() => {
    const combined = deduplicateListings([...customListings, ...baseStateListings]);
    return combined.map((item) => {
      const userRevs = reviewsByListing.get(item.id) ?? [];
      if (userRevs.length === 0) return item;
      const baseCount = item.review_count || 0;
      const baseRating = item.avg_rating || 0;
      const totalCount = baseCount + userRevs.length;
      const userSum = userRevs.reduce((s, r) => s + r.rating, 0);
      const nextAvg =
        totalCount > 0 ? Number(((baseCount * baseRating + userSum) / totalCount).toFixed(1)) : 0;
      return {
        ...item,
        review_count: totalCount,
        avg_rating: nextAvg,
      };
    });
  }, [customListings, baseStateListings, reviewsByListing]);

  const favoriteByListingId = useMemo(() => {
    const map = new Map<string, string>();
    for (const fav of favorites) {
      map.set(fav.listingId, fav.categoryLabel);
    }
    return map;
  }, [favorites]);

  const savedIdSet = useMemo(() => new Set(favorites.map((f) => f.listingId)), [favorites]);

  const activeStateInfo = useMemo(
    () =>
      selectedState === 'ALL' ? undefined : effectiveStates.find((s) => s.code === selectedState),
    [effectiveStates, selectedState],
  );

  // Category counts for current state scope (before category filter)
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of mergedAllListings) {
      if (
        selectedState !== 'ALL' &&
        item.state.toUpperCase() !== selectedState.toUpperCase()
      ) {
        continue;
      }
      if (filters.verifiedOnly && !item.verified) continue;
      if (filters.savedOnly && !savedIdSet.has(item.id)) continue;
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [mergedAllListings, selectedState, filters.verifiedOnly, filters.savedOnly, savedIdSet]);

  const searchBundle = useMemo(
    () =>
      searchListings(
        mergedAllListings,
        { ...filters, state: selectedState },
        savedIdSet,
        Date.now(),
        aiTraining,
      ),
    [mergedAllListings, filters, selectedState, savedIdSet, aiTraining],
  );

  const instantMatches = useMemo(() => {
    if (!filters.query.trim()) return [];
    return searchBundle.results.slice(0, 5).map((r) => r.listing);
  }, [filters.query, searchBundle.results]);

  const preloadedSuggestions = useMemo(() => {
    const picked: Listing[] = [];
    const seenCat = new Set<string>();
    const sorted = [...mergedAllListings].sort(
      (a, b) => (b.base_points || 0) + (b.avg_rating || 0) * 10 - ((a.base_points || 0) + (a.avg_rating || 0) * 10),
    );
    for (const item of sorted) {
      if (!seenCat.has(item.category)) {
        picked.push(item);
        seenCat.add(item.category);
      }
      if (picked.length >= 5) break;
    }
    return picked.length > 0 ? picked : sorted.slice(0, 5);
  }, [mergedAllListings]);

  const totalPages = Math.max(1, Math.ceil(searchBundle.results.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedResults = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return searchBundle.results.slice(start, start + PAGE_SIZE);
  }, [searchBundle.results, safePage]);

  // Reset pagination to page 1 when search/filters/state change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    filters.query,
    filters.category,
    filters.verifiedOnly,
    filters.savedOnly,
    filters.sort,
    selectedState,
  ]);

  const savedListingsAll = useMemo(
    () => mergedAllListings.filter((item) => savedIdSet.has(item.id)),
    [mergedAllListings, savedIdSet],
  );

  const detailListing = useMemo(() => {
    if (route.view !== 'detail') return null;
    return mergedAllListings.find((item) => item.slug === route.slug) ?? null;
  }, [route, mergedAllListings]);

  const handleNavigate = useCallback((hash: string) => {
    navigateToHash(hash);
    setRoute(parseHashRoute(hash));
  }, []);

  const handleStateChange = useCallback((code: string) => {
    const upper = code.toUpperCase();
    setSelectedState(upper);
    setFilters((prev) => ({ ...prev, state: upper, category: 'all' }));
  }, []);

  const handleSaveWithCategory = useCallback((listingId: string, categoryLabel: string) => {
    const nextFavs = defaultRepository.saveFavorite(listingId, categoryLabel);
    setFavorites(nextFavs);
    setFavoriteCategories(defaultRepository.getFavoriteCategories());
  }, []);

  const handleUpdateFavoriteNote = useCallback((listingId: string, note: string) => {
    const nextFavs = defaultRepository.updateFavoriteNote(listingId, note);
    setFavorites(nextFavs);
  }, []);

  const handleRemoveFavorite = useCallback((listingId: string) => {
    const nextFavs = defaultRepository.removeFavorite(listingId);
    setFavorites(nextFavs);
  }, []);

  const handleAddCategory = useCallback((label: string) => {
    const next = defaultRepository.addFavoriteCategory(label);
    setFavoriteCategories(next);
  }, []);

  const handleRenameCategory = useCallback((oldLabel: string, newLabel: string) => {
    const res = defaultRepository.renameFavoriteCategory(oldLabel, newLabel);
    setFavoriteCategories(res.categories);
    setFavorites(res.favorites);
  }, []);

  const handleDeleteCategory = useCallback((label: string) => {
    const res = defaultRepository.deleteFavoriteCategory(label);
    setFavoriteCategories(res.categories);
    setFavorites(res.favorites);
  }, []);

  const handleToggleStateActivation = useCallback((code: string) => {
    const next = defaultRepository.toggleStateActivation(code);
    setActivatedStateCodes(next);
  }, []);

  const handleCreateStaffAccount = useCallback(
    (input: {
      displayName: string;
      email: string;
      password: string;
      role: 'admin' | 'moderator';
    }) => {
      const res = defaultAuthAdapter.createStaffAccount(input);
      if (res.user) {
        setUsersList(defaultAuthAdapter.listUsers());
      }
      return res;
    },
    [],
  );

  const handleUpdateUserRole = useCallback((uid: string, nextRole: UserRole) => {
    const res = defaultAuthAdapter.updateUserRole(uid, nextRole);
    setUsersList(res.users);
    setCurrentUser(defaultAuthAdapter.getCurrentUser());
    return res;
  }, []);

  const handleDeleteUserAccount = useCallback((uid: string) => {
    const res = defaultAuthAdapter.deleteUserAccount(uid);
    setUsersList(res.users);
    return res;
  }, []);

  const handleAddReview = useCallback(
    (input: {
      listing_id: string;
      user_id?: string;
      author_name: string;
      author_avatar?: string;
      rating: number;
      comment: string;
    }) => {
      const { pointsSummary: nextPoints } = defaultRepository.addReview(input);
      setReviews(defaultRepository.getReviews());
      setPointsSummary(nextPoints);
    },
    [],
  );

  const handleVoteHelpful = useCallback((reviewId: string) => {
    const { alreadyVoted, pointsSummary: nextPoints } = defaultRepository.voteReviewHelpful(reviewId);
    if (!alreadyVoted) {
      setReviews(defaultRepository.getReviews());
      setVotedReviewIds(defaultRepository.getVotedReviewIds());
      setPointsSummary(nextPoints);
    }
  }, []);

  const handleAddSuggestedEdit = useCallback(
    (input: {
      listing_id: string;
      listing_name: string;
      field: string;
      suggested_value: string;
      reason: string;
      source_url: string | null;
    }) => {
      const { pointsSummary: nextPoints } = defaultRepository.addSuggestedEdit(input);
      setSuggestedEdits(defaultRepository.getSuggestedEdits());
      setPointsSummary(nextPoints);
    },
    [],
  );

  const handleUpdateEditStatus = useCallback((editId: string, status: 'pending' | 'applied') => {
    const next = defaultRepository.updateSuggestedEditStatus(editId, status);
    setSuggestedEdits(next);
  }, []);

  const handleAddStateRequest = useCallback(
    (input: {
      state_code: string;
      state_name: string;
      city?: string;
      categories: string[];
      note: string;
    }) => {
      defaultRepository.addStateRequest(input);
      setStateRequests(defaultRepository.getStateRequests());
    },
    [],
  );

  const handleImportListings = useCallback(
    (candidates: Listing[]) => {
      const res = defaultRepository.addListings(candidates, baseStateListings);
      setCustomListings(defaultRepository.getCustomListings());
      const firstState = res.added[0]?.state;
      if (firstState && firstState !== selectedState && selectedState !== 'ALL') {
        setSelectedState(firstState);
        setFilters((prev) => ({ ...prev, state: firstState }));
      }
      return {
        addedCount: res.added.length,
        duplicateCount: res.duplicates.length,
        targetState: firstState,
      };
    },
    [baseStateListings, selectedState],
  );

  const handleDeleteCustomListing = useCallback((id: string) => {
    const next = defaultRepository.deleteCustomListing(id);
    setCustomListings(next);
  }, []);

  const handleAddSynonymRule = useCallback(
    (input: { trigger: string; canonical: string; expandedTerms: string[] }) => {
      const next = defaultRepository.addSynonymRule(input);
      setAiTraining(next);
    },
    [],
  );

  const handleToggleSynonymRule = useCallback((ruleId: string) => {
    const next = defaultRepository.toggleSynonymRule(ruleId);
    setAiTraining(next);
  }, []);

  const handleDeleteSynonymRule = useCallback((ruleId: string) => {
    const next = defaultRepository.deleteSynonymRule(ruleId);
    setAiTraining(next);
  }, []);

  const handleSaveAiTraining = useCallback((config: AiTrainingConfig) => {
    const next = defaultRepository.saveAiTrainingConfig(config);
    setAiTraining(next);
  }, []);

  const handleExportCurrentState = useCallback(() => {
    if (selectedState === 'ALL') {
      downloadJsonFile('hosthub-all-active-states-services.json', mergedAllListings);
      return;
    }
    const stateItems = mergedAllListings.filter(
      (i) => i.state.toUpperCase() === selectedState.toUpperCase(),
    );
    downloadJsonFile(`hosthub-${selectedState.toLowerCase()}-services.json`, stateItems);
  }, [mergedAllListings, selectedState]);

  const handleExportAllCustom = useCallback(() => {
    downloadJsonFile('hosthub-imported-services.json', customListings);
  }, [customListings]);

  const scrollToResults = useCallback(() => {
    const el = document.getElementById('results-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const stateListingsCount =
    selectedState === 'ALL'
      ? mergedAllListings.length
      : mergedAllListings.filter((i) => i.state.toUpperCase() === selectedState.toUpperCase()).length;

  const isComingSoonEmpty =
    Boolean(activeStateInfo) && activeStateInfo?.status === 'coming_soon' && stateListingsCount === 0;
  const hasConsoleAccess = isConsoleAuthorized(currentUser);

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-slate-900 dark:text-slate-100">
      <Header
        route={route}
        savedCount={favorites.length}
        pointsSummary={pointsSummary}
        currentUser={currentUser}
        language={language}
        onNavigate={handleNavigate}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <div className="flex-1">
        {route.view === 'admin' &&
          (hasConsoleAccess && currentUser ? (
            <AdminConsole
              states={effectiveStates}
              selectedState={selectedState}
              allListings={mergedAllListings}
              customListings={customListings}
              suggestedEdits={suggestedEdits}
              stateRequests={stateRequests}
              aiTraining={aiTraining}
              currentUser={currentUser}
              usersList={usersList}
              activatedStateCodes={activatedStateCodes}
              language={language}
              onBack={() => handleNavigate('#/')}
              onImportListings={handleImportListings}
              onDeleteCustomListing={handleDeleteCustomListing}
              onExportCurrentState={handleExportCurrentState}
              onExportAllCustom={handleExportAllCustom}
              onAddSynonymRule={handleAddSynonymRule}
              onToggleSynonymRule={handleToggleSynonymRule}
              onDeleteSynonymRule={handleDeleteSynonymRule}
              onSaveAiTraining={handleSaveAiTraining}
              onUpdateEditStatus={handleUpdateEditStatus}
              onToggleStateActivation={handleToggleStateActivation}
              onCreateStaffAccount={handleCreateStaffAccount}
              onUpdateUserRole={handleUpdateUserRole}
              onDeleteUserAccount={handleDeleteUserAccount}
            />
          ) : (
            <main className="max-w-xl mx-auto px-4 py-16">
              <div
                data-testid="admin-access-restricted"
                className="liquid-glass-strong rounded-2xl p-8 text-center space-y-4"
              >
                <div className="mx-auto h-12 w-12 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 flex items-center justify-center">
                  <Lock className="h-6 w-6 text-[#DC2626]" aria-hidden="true" />
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                  Admin Access Required
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  The HostHub Console is restricted to authorized Admin and Moderator accounts.
                  Sign in with an admin or moderator account via your Profile menu.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="px-5 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs sm:text-sm font-semibold btn-snappy cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('#/')}
                    className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold btn-snappy cursor-pointer"
                  >
                    {t.backToSearch}
                  </button>
                </div>
              </div>
            </main>
          ))}

        {route.view === 'settings' && (
          <SettingsView
            theme={theme}
            language={language}
            currentUser={currentUser}
            pointsSummary={pointsSummary}
            onSetTheme={setTheme}
            onSetLanguage={setLanguage}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onOpenAdminConsole={() => handleNavigate('#/admin')}
            onBack={() => handleNavigate('#/')}
          />
        )}

        {route.view === 'detail' &&
          (detailListing ? (
            <ListingDetail
              listing={detailListing}
              allStateListings={mergedAllListings.filter(
                (i) => i.state.toUpperCase() === detailListing.state.toUpperCase(),
              )}
              savedCategory={favoriteByListingId.get(detailListing.id) ?? null}
              favoriteCategories={favoriteCategories}
              currentUser={currentUser}
              language={language}
              reviews={reviewsByListing.get(detailListing.id) ?? []}
              votedReviewIds={votedReviewIds}
              suggestedEdits={suggestedEdits.filter((e) => e.listing_id === detailListing.id)}
              onBack={() => handleNavigate('#/')}
              onNavigate={handleNavigate}
              onSaveWithCategory={handleSaveWithCategory}
              onRemoveFavorite={handleRemoveFavorite}
              onAddReview={handleAddReview}
              onVoteHelpful={handleVoteHelpful}
              onOpenSuggestEdit={() => setSuggestEditListing(detailListing)}
              onOpenAuthModal={() => setAuthModalOpen(true)}
            />
          ) : (
            <main className="max-w-3xl mx-auto px-4 py-16 text-center">
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Service Not Found
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                This service link could not be matched in the loaded state directory.
              </p>
              <button
                type="button"
                onClick={() => handleNavigate('#/')}
                className="mt-5 px-4 py-2 rounded-xl bg-[#048A4B] text-white text-sm font-semibold btn-snappy cursor-pointer"
              >
                {t.backToSearch}
              </button>
            </main>
          ))}

        {route.view === 'states' && (
          <StatesDirectory
            states={effectiveStates}
            stateRequests={stateRequests}
            language={language}
            onSelectState={(code) => {
              handleStateChange(code);
              handleNavigate('#/');
            }}
            onOpenRequestModal={(code) => {
              setRequestModalState(code);
              setRequestModalOpen(true);
            }}
            onOpenImportForState={(code) => {
              handleStateChange(code);
              setAddImportModalOpen(true);
            }}
          />
        )}

        {route.view === 'saved' && (
          <SavedView
            savedListings={savedListingsAll}
            favorites={favorites}
            favoriteCategories={favoriteCategories}
            language={language}
            onNavigate={handleNavigate}
            onSaveWithCategory={handleSaveWithCategory}
            onUpdateFavoriteNote={handleUpdateFavoriteNote}
            onRemoveFavorite={handleRemoveFavorite}
            onAddCategory={handleAddCategory}
            onRenameCategory={handleRenameCategory}
            onDeleteCategory={handleDeleteCategory}
          />
        )}

        {route.view === 'directory' && (
          <>
            <SearchHero
              query={filters.query}
              selectedState={selectedState}
              states={effectiveStates}
              totalIndexedCount={stateListingsCount}
              language={language}
              normalizedCityLabel={searchBundle.normalizedCityLabel}
              didYouMean={searchBundle.didYouMean}
              instantMatches={instantMatches}
              preloadedSuggestions={preloadedSuggestions}
              onQueryChange={(q) => setFilters((prev) => ({ ...prev, query: q }))}
              onStateChange={handleStateChange}
              onSearchSubmit={scrollToResults}
              onNavigate={handleNavigate}
            />

            <ExploreVisuals
              selectedState={selectedState}
              selectedCategory={filters.category}
              states={effectiveStates}
              language={language}
              onSelectCategory={(cat) => {
                setFilters((prev) => ({ ...prev, category: cat }));
                scrollToResults();
              }}
              onSelectState={handleStateChange}
              onOpenStatesDirectory={() => handleNavigate('#/states')}
            />

            <main
              id="results-section"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6"
            >
              {isComingSoonEmpty ? (
                <section className="liquid-glass rounded-2xl p-8 sm:p-10 text-center max-w-2xl mx-auto">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Coming Soon · {activeStateInfo?.code}
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                    {isMm
                      ? `${activeStateInfo?.name_mm} လမ်းညွှန် မကြာမီ လာမည်`
                      : `${activeStateInfo?.name} Directory is Coming Soon`}
                  </h2>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    Target cities: {activeStateInfo?.major_cities.join(' · ')}. Help prioritize{' '}
                    {activeStateInfo?.name} or paste verified JSON data right away.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setRequestModalState(selectedState);
                        setRequestModalOpen(true);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-sm font-semibold btn-snappy cursor-pointer"
                    >
                      Request Data for {activeStateInfo?.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddImportModalOpen(true)}
                      className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold btn-snappy cursor-pointer"
                    >
                      Import {activeStateInfo?.code} JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStateChange('ALL')}
                      className="px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Browse All Active States
                    </button>
                  </div>
                </section>
              ) : (
                <>
                  {/* Transparent sample-data notice */}
                  {customListings.length === 0 && (
                    <div className="liquid-glass rounded-2xl border border-amber-200/90 dark:border-amber-800/70 bg-amber-50/65 dark:bg-amber-950/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-100">
                      <p>
                        <strong>{t.sampleBannerTitle}</strong>{' '}
                        {selectedState === 'ALL'
                          ? `${stateListingsCount} sample Burmese listings across ${effectiveStates.filter((s) => s.status === 'active').length} active US regions are marked unverified until verified JSON records are added.`
                          : `Initial ${activeStateInfo?.name ?? selectedState} sample listings are marked unverified until verified JSON records are added.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleNavigate(hasConsoleAccess ? '#/admin' : '#/states')}
                        className="font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
                      >
                        {t.sampleBannerAction}
                      </button>
                    </div>
                  )}

                  <FilterBar
                    selectedCategory={filters.category}
                    verifiedOnly={filters.verifiedOnly}
                    savedOnly={filters.savedOnly}
                    sort={filters.sort}
                    language={language}
                    resultCount={searchBundle.results.length}
                    categoryCounts={categoryCounts}
                    onCategoryChange={(cat: CategoryId | 'all') =>
                      setFilters((prev) => ({ ...prev, category: cat }))
                    }
                    onToggleVerified={() =>
                      setFilters((prev) => ({ ...prev, verifiedOnly: !prev.verifiedOnly }))
                    }
                    onToggleSaved={() =>
                      setFilters((prev) => ({ ...prev, savedOnly: !prev.savedOnly }))
                    }
                    onSortChange={(sort: SortOption) =>
                      setFilters((prev) => ({ ...prev, sort }))
                    }
                    onExportJson={handleExportCurrentState}
                  />

                  {loadingListings ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <div
                          key={n}
                          className="h-56 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : searchBundle.results.length === 0 ? (
                    <div className="liquid-glass rounded-2xl p-10 text-center">
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        No matching services found
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                        {filters.verifiedOnly
                          ? 'No verified-only records match right now. Seeded sample records are unverified until verified JSON is imported.'
                          : 'Try clearing filters, searching a nearby city (e.g. Queens, Buffalo, nyc), or adding a new service in Admin.'}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setFilters((prev) => ({
                              ...prev,
                              query: '',
                              category: 'all',
                              verifiedOnly: false,
                              savedOnly: false,
                            }))
                          }
                          className="px-4 py-2 rounded-xl bg-[#048A4B] text-white text-xs font-semibold btn-snappy cursor-pointer"
                        >
                          Reset All Filters
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            hasConsoleAccess ? handleNavigate('#/admin') : setAddImportModalOpen(true)
                          }
                          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 btn-snappy cursor-pointer"
                        >
                          {hasConsoleAccess ? 'Open Admin Console' : 'Contribute a Service'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div
                        data-testid="results-grid"
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
                      >
                        {paginatedResults.map(({ listing }) => (
                          <ListingCard
                            key={listing.id}
                            listing={listing}
                            savedCategory={favoriteByListingId.get(listing.id) ?? null}
                            favoriteCategories={favoriteCategories}
                            language={language}
                            displayRating={listing.avg_rating}
                            displayReviewCount={listing.review_count}
                            onSaveWithCategory={handleSaveWithCategory}
                            onRemoveFavorite={handleRemoveFavorite}
                            onNavigate={handleNavigate}
                          />
                        ))}
                      </div>

                      {totalPages > 1 && (
                        <nav
                          aria-label="Results Pagination"
                          data-testid="results-pagination"
                          className="liquid-glass rounded-2xl px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3"
                        >
                          <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                            {isMm
                              ? `စုစုပေါင်း ${searchBundle.results.length} ခုမှ ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, searchBundle.results.length)} ပြသထားသည်`
                              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, searchBundle.results.length)} of ${searchBundle.results.length}`}
                          </div>

                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            <button
                              type="button"
                              disabled={safePage <= 1}
                              onClick={() => {
                                setCurrentPage((p) => Math.max(1, p - 1));
                                scrollToResults();
                              }}
                              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 btn-snappy cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isMm ? 'ရှေ့' : 'Prev'}</span>
                            </button>

                            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                              <button
                                key={pageNum}
                                type="button"
                                aria-current={pageNum === safePage ? 'page' : undefined}
                                onClick={() => {
                                  setCurrentPage(pageNum);
                                  scrollToResults();
                                }}
                                className={`h-9 min-w-9 px-2.5 rounded-xl text-xs font-bold tabular-nums border btn-snappy cursor-pointer ${
                                  pageNum === safePage
                                    ? 'bg-[#048A4B] border-[#048A4B] text-white shadow-xs'
                                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#048A4B]'
                                }`}
                              >
                                {pageNum}
                              </button>
                            ))}

                            <button
                              type="button"
                              disabled={safePage >= totalPages}
                              onClick={() => {
                                setCurrentPage((p) => Math.min(totalPages, p + 1));
                                scrollToResults();
                              }}
                              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 btn-snappy cursor-pointer disabled:cursor-not-allowed"
                            >
                              <span>{isMm ? 'နောက်' : 'Next'}</span>
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </nav>
                      )}
                    </>
                  )}
                </>
              )}
            </main>
          </>
        )}
      </div>

      <Footer
        activeState={activeStateInfo}
        totalListingsCount={stateListingsCount}
        language={language}
        isConsoleAuthorized={hasConsoleAccess}
        onNavigate={handleNavigate}
        onOpenAddModal={() => setAddImportModalOpen(true)}
        onOpenRequestModal={(code) => {
          setRequestModalState(code);
          setRequestModalOpen(true);
        }}
      />

      {/* Modals */}
      <AuthModal
        isOpen={authModalOpen}
        currentUser={currentUser}
        pointsSummary={pointsSummary}
        savedCount={favorites.length}
        language={language}
        onClose={() => setAuthModalOpen(false)}
        onOpenAdminConsole={() => handleNavigate('#/admin')}
        onEmailSignUp={(input) => {
          const res = defaultAuthAdapter.signUpWithEmail(input);
          if (res.user) {
            setCurrentUser(res.user);
            setUsersList(defaultAuthAdapter.listUsers());
          }
          return res;
        }}
        onEmailSignIn={(input) => {
          const res = defaultAuthAdapter.signInWithEmail(input);
          if (res.user) {
            setCurrentUser(res.user);
            setUsersList(defaultAuthAdapter.listUsers());
          }
          return res;
        }}
        onGoogleSignIn={(input) => {
          const res = defaultAuthAdapter.signInWithGoogle(input);
          if (res.user) {
            setCurrentUser(res.user);
            setUsersList(defaultAuthAdapter.listUsers());
          }
          return res;
        }}
        onSignOut={() => {
          defaultAuthAdapter.signOut();
          setCurrentUser(null);
        }}
      />

      <RequestDataModal
        isOpen={requestModalOpen}
        initialStateCode={requestModalState}
        states={effectiveStates}
        existingRequests={stateRequests}
        onClose={() => setRequestModalOpen(false)}
        onSubmit={handleAddStateRequest}
      />

      <AddImportModal
        isOpen={addImportModalOpen}
        initialStateCode={selectedState === 'ALL' ? 'NY' : selectedState}
        states={effectiveStates}
        existingListings={mergedAllListings}
        onClose={() => setAddImportModalOpen(false)}
        onImportListings={handleImportListings}
        onExportCurrentState={handleExportCurrentState}
        onExportAllCustom={handleExportAllCustom}
      />

      {suggestEditListing && (
        <SuggestEditModal
          isOpen={true}
          listing={suggestEditListing}
          onClose={() => setSuggestEditListing(null)}
          onSubmit={handleAddSuggestedEdit}
        />
      )}
    </div>
  );
}
