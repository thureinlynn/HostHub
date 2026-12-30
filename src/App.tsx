import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { AddImportModal } from './components/AddImportModal';
import { AdminConsole } from './components/AdminConsole';
import { AiSearchPanel } from './components/AiSearchPanel';
import { AuthModal } from './components/AuthModal';
import { BusinessPageModal } from './components/BusinessPageModal';
import { ExploreVisuals } from './components/ExploreVisuals';
import { FilterBar } from './components/FilterBar';
import { Footer } from './components/Footer';
import { GroupsView } from './components/GroupsView';
import { Header } from './components/Header';
import { IntroGuideModal } from './components/IntroGuideModal';
import { ListingCard } from './components/ListingCard';
import { ListingDetail } from './components/ListingDetail';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PagesView } from './components/PagesView';
import { ProfileView } from './components/ProfileView';
import { RequestDataModal } from './components/RequestDataModal';
import { SavedView } from './components/SavedView';
import { SearchHero } from './components/SearchHero';
import { SettingsView } from './components/SettingsView';
import { SuggestEditModal } from './components/SuggestEditModal';
import { INTRO_SEEN_STORAGE_KEY } from './config/appMeta';
import { onAuthStateChanged } from 'firebase/auth';
import { UI_COPY, type LanguageCode, type ThemeMode } from './data/i18n';
import {
  createStaffAccountInFirebase,
  deleteUserProfileInFirestore,
  ensureUserProfile,
  listUsersFromFirestore,
  signInWithEmailFirebase,
  signInWithGoogleFirebase,
  signOutFirebase,
  signUpWithEmailFirebase,
  updateUserRoleInFirestore,
} from './firebase/authService';
import { auth, testFirestoreConnection } from './firebase/client';
import {
  addPublicReviewDoc,
  addStateRequestDoc,
  addSuggestedEditDoc,
  addUserPointEventDoc,
  deleteCustomListingDoc,
  deleteUserFavoriteDoc,
  fetchActivatedStatesSetting,
  fetchAiTrainingSetting,
  fetchPublicCustomListings,
  fetchPublicReviews,
  fetchStateRequests,
  fetchSuggestedEdits,
  fetchUserFavorites,
  fetchUserPointEvents,
  incrementReviewHelpfulDoc,
  saveActivatedStatesSetting,
  saveAiTrainingSetting,
  saveCustomListingDoc,
  saveUserFavoriteCategoriesDoc,
  saveUserFavoriteDoc,
  updateSuggestedEditStatusDoc,
} from './firebase/dataService';
import {
  createGroupCommentInFirestore,
  createGroupInFirestore,
  createGroupPostInFirestore,
  deleteGroupCommentInFirestore,
  deleteGroupInFirestore,
  deleteGroupPostInFirestore,
  fetchCustomGroupsFromFirestore,
  fetchGroupCommentsFromFirestore,
  fetchGroupPostsFromFirestore,
  toggleCommentLikeInFirestore,
  togglePostLikeInFirestore,
} from './firebase/groupsService';
import { PRESET_GROUPS, STARTER_GROUP_COMMENTS, STARTER_GROUP_POSTS } from './data/presetGroups';
import type {
  ForumGroup,
  GroupAccentColor,
  GroupComment,
  GroupIconId,
  GroupPost,
  PostTopicTag,
} from './types/groups';
import { shouldShowIntroGuide } from './utils/appMaintenance';
import { buildGroupNotifications, makeGroupSlugId } from './utils/groupsForum';
import {
  deduplicateListings,
  getBundledListingsForState,
  loadStateListings,
  loadStatesIndex,
} from './data/loader';
import { STATES_SEED } from './data/statesSeed';
import { navigateToHash, parseHashRoute, type AppRoute } from './routing/hashRouter';
import {
  buildBehaviorSummary,
  buildPersonalizedStarterPrompts,
  loadBehaviorProfile,
  recordAiFeedbackBehavior,
  recordCategoryBehavior,
  recordListingViewBehavior,
  recordSaveBehavior,
  recordSearchBehavior,
  recordStateBehavior,
  saveBehaviorProfile,
  type UserBehaviorProfile,
} from './search/behavior';
import { searchListings } from './search/engine';
import {
  ingestJsonDocument,
  loadJsonDocuments,
  looksLikeJsonInput,
  saveJsonDocuments,
  type RagJsonDocument,
} from './search/jsonKnowledge';
import {
  buildGroundedRagFallback,
  buildWebsiteKnowledgeSummary,
  classifyChatIntent,
  retrieveRagContext,
} from './search/rag';
import { safeFetchJson } from './utils/safeJson';
import { isConsoleAuthorized } from './storage/authAdapter';
import { defaultRepository } from './storage/localStorageRepository';
import { computeUserPointsSummary } from './storage/points';
import type { AiTrainingConfig } from './types/aiTraining';
import type { SavedFavorite, UserAccount, UserRole } from './types/auth';
import type { Review, SuggestedEdit, UserPointsSummary } from './types/community';
import type { CategoryId, Listing, SearchFilters, SortOption } from './types/listing';
import type { RagSearchResponse, RagTurnMessage } from './types/rag';
import type { StateDataRequest, StateInfo } from './types/state';

const THEME_STORAGE_KEY = 'hosthub_theme_v1';
const LANGUAGE_STORAGE_KEY = 'hosthub_language_v1';
const READ_NOTIFS_STORAGE_KEY = 'hosthub_read_notifications_v1';
const PAGE_SIZE = 20;

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readInitialLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'en';
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return stored === 'mm' ? 'mm' : 'en';
  } catch {
    return 'en';
  }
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

  // User account & Staff directory state (Real Firebase Auth + Firestore)
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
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
  const [businessModalOpen, setBusinessModalOpen] = useState(false);
  const [businessModalMode, setBusinessModalMode] = useState<'create' | 'edit'>('create');
  const [editingBusinessListing, setEditingBusinessListing] = useState<Listing | null>(null);
  const [pendingCreatePageAfterSignIn, setPendingCreatePageAfterSignIn] = useState(false);
  const [suggestEditListing, setSuggestEditListing] = useState<Listing | null>(null);
  const [introGuideOpen, setIntroGuideOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const seen = window.localStorage.getItem(INTRO_SEEN_STORAGE_KEY) === 'true';
      return shouldShowIntroGuide(seen, window.location.search);
    } catch {
      return false;
    }
  });

  // Groups Forum state (preset + Firestore custom groups, posts, threaded comments, notifications)
  const [customGroups, setCustomGroups] = useState<ForumGroup[]>([]);
  const [groupPosts, setGroupPosts] = useState<GroupPost[]>(STARTER_GROUP_POSTS);
  const [groupComments, setGroupComments] = useState<GroupComment[]>(STARTER_GROUP_COMMENTS);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('general');
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const raw = window.localStorage.getItem(READ_NOTIFS_STORAGE_KEY);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
    } catch {
      return new Set();
    }
  });

  // Integrated Hybrid RAG AI Search, JSON Knowledge & Behavioral Learning state
  const [aiPopupOpen, setAiPopupOpen] = useState(false);
  const [aiTurns, setAiTurns] = useState<RagTurnMessage[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiRetrievedCount, setAiRetrievedCount] = useState(0);
  const [aiJsonDocs, setAiJsonDocs] = useState<RagJsonDocument[]>(() => loadJsonDocuments());
  const [behaviorProfile, setBehaviorProfile] = useState<UserBehaviorProfile>(() =>
    loadBehaviorProfile(),
  );
  const aiAbortRef = useRef<AbortController | null>(null);
  const lastTrackedListingIdRef = useRef<string | null>(null);

  const t = UI_COPY[language];
  const isMm = language === 'mm';

  // Sync theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage restrictions in embedded contexts
    }
  }, [theme]);

  // Persist language choice
  useEffect(() => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // ignore storage restrictions in embedded contexts
    }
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

  // Validate Firestore connectivity once on startup and load public directory data
  useEffect(() => {
    testFirestoreConnection();
    let active = true;
    Promise.allSettled([
      fetchPublicReviews(),
      fetchPublicCustomListings(),
      fetchActivatedStatesSetting(),
      fetchAiTrainingSetting(),
      fetchCustomGroupsFromFirestore(),
      fetchGroupPostsFromFirestore(undefined, 120),
      fetchGroupCommentsFromFirestore(300),
    ]).then(([revRes, listRes, statesRes, aiRes, grpRes, postsRes, cmtsRes]) => {
      if (!active) return;
      if (revRes.status === 'fulfilled' && revRes.value.length > 0) {
        setReviews((prev) => {
          const map = new Map<string, Review>();
          for (const r of revRes.value) map.set(r.id, r);
          for (const r of prev) if (!map.has(r.id)) map.set(r.id, r);
          return Array.from(map.values());
        });
      }
      if (listRes.status === 'fulfilled' && listRes.value.length > 0) {
        setCustomListings((prev) => deduplicateListings([...listRes.value, ...prev]));
      }
      if (statesRes.status === 'fulfilled' && statesRes.value && statesRes.value.length > 0) {
        setActivatedStateCodes(statesRes.value);
      }
      if (aiRes.status === 'fulfilled' && aiRes.value) {
        setAiTraining(aiRes.value);
      }
      if (grpRes.status === 'fulfilled' && grpRes.value.length > 0) {
        setCustomGroups(grpRes.value);
      }
      if (postsRes.status === 'fulfilled' && postsRes.value.length > 0) {
        setGroupPosts((prev) => {
          const map = new Map<string, GroupPost>();
          for (const p of postsRes.value) map.set(p.id, p);
          for (const p of prev) if (!map.has(p.id)) map.set(p.id, p);
          return Array.from(map.values());
        });
      }
      if (cmtsRes.status === 'fulfilled' && cmtsRes.value.length > 0) {
        setGroupComments((prev) => {
          const map = new Map<string, GroupComment>();
          for (const c of cmtsRes.value) map.set(c.id, c);
          for (const c of prev) if (!map.has(c.id)) map.set(c.id, c);
          return Array.from(map.values());
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to real Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setUsersList([]);
        setAuthReady(true);
        return;
      }

      try {
        const { user, favoriteCategories: remoteCats } = await ensureUserProfile(fbUser);
        setCurrentUser(user);
        if (remoteCats && remoteCats.length > 0) {
          setFavoriteCategories(remoteCats);
        }

        const isStaffUser = isConsoleAuthorized(user);
        const [favsRes, pointsRes, editsRes, reqsRes, usersRes] = await Promise.allSettled([
          fetchUserFavorites(user.uid),
          fetchUserPointEvents(user.uid),
          fetchSuggestedEdits(isStaffUser),
          fetchStateRequests(isStaffUser),
          user.role === 'admin' ? listUsersFromFirestore() : Promise.resolve([user]),
        ]);

        if (favsRes.status === 'fulfilled' && favsRes.value.length > 0) {
          setFavorites(favsRes.value);
        }
        if (pointsRes.status === 'fulfilled' && pointsRes.value.length > 0) {
          setPointsSummary(computeUserPointsSummary(pointsRes.value));
        }
        if (editsRes.status === 'fulfilled') {
          setSuggestedEdits(editsRes.value);
        }
        if (reqsRes.status === 'fulfilled') {
          setStateRequests(reqsRes.value);
        }
        if (usersRes.status === 'fulfilled') {
          setUsersList(usersRes.value);
        }
      } catch (err) {
        console.error('Failed to sync Firebase user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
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

  const updateBehavior = useCallback(
    (updater: (prev: UserBehaviorProfile) => UserBehaviorProfile) => {
      setBehaviorProfile((prev) => {
        const next = updater(prev);
        saveBehaviorProfile(next);
        return next;
      });
    },
    [],
  );

  // Learn when a user views a listing detail page
  useEffect(() => {
    if (!detailListing) {
      lastTrackedListingIdRef.current = null;
      return;
    }
    if (lastTrackedListingIdRef.current === detailListing.id) return;
    lastTrackedListingIdRef.current = detailListing.id;
    updateBehavior((prev) => recordListingViewBehavior(prev, detailListing));
  }, [detailListing, updateBehavior]);

  const handleNavigate = useCallback((hash: string) => {
    setAiPopupOpen(false);
    navigateToHash(hash);
    setRoute(parseHashRoute(hash));
  }, []);

  const handleStateChange = useCallback(
    (code: string) => {
      const upper = code.toUpperCase();
      setSelectedState(upper);
      setFilters((prev) => ({ ...prev, state: upper, category: 'all' }));
      updateBehavior((prev) => recordStateBehavior(prev, upper));
    },
    [updateBehavior],
  );

  const handleSaveWithCategory = useCallback(
    (listingId: string, categoryLabel: string) => {
      const nextFavs = defaultRepository.saveFavorite(listingId, categoryLabel);
      setFavorites(nextFavs);
      const nextCats = defaultRepository.getFavoriteCategories();
      setFavoriteCategories(nextCats);
      const savedListing = mergedAllListings.find((l) => l.id === listingId);
      if (savedListing) {
        updateBehavior((prev) => recordSaveBehavior(prev, savedListing));
      }
      if (currentUser) {
        const entry = nextFavs.find((f) => f.listingId === listingId);
        if (entry) {
          saveUserFavoriteDoc(currentUser.uid, entry).catch((e) => console.error(e));
        }
        saveUserFavoriteCategoriesDoc(currentUser.uid, nextCats).catch((e) => console.error(e));
      }
    },
    [currentUser, mergedAllListings, updateBehavior],
  );

  const handleUpdateFavoriteNote = useCallback(
    (listingId: string, note: string) => {
      const nextFavs = defaultRepository.updateFavoriteNote(listingId, note);
      setFavorites(nextFavs);
      if (currentUser) {
        const entry = nextFavs.find((f) => f.listingId === listingId);
        if (entry) {
          saveUserFavoriteDoc(currentUser.uid, entry).catch((e) => console.error(e));
        }
      }
    },
    [currentUser],
  );

  const handleRemoveFavorite = useCallback(
    (listingId: string) => {
      const nextFavs = defaultRepository.removeFavorite(listingId);
      setFavorites(nextFavs);
      if (currentUser) {
        deleteUserFavoriteDoc(currentUser.uid, listingId).catch((e) => console.error(e));
      }
    },
    [currentUser],
  );

  const handleAddCategory = useCallback(
    (label: string) => {
      const next = defaultRepository.addFavoriteCategory(label);
      setFavoriteCategories(next);
      if (currentUser) {
        saveUserFavoriteCategoriesDoc(currentUser.uid, next).catch((e) => console.error(e));
      }
    },
    [currentUser],
  );

  const handleRenameCategory = useCallback(
    (oldLabel: string, newLabel: string) => {
      const res = defaultRepository.renameFavoriteCategory(oldLabel, newLabel);
      setFavoriteCategories(res.categories);
      setFavorites(res.favorites);
      if (currentUser) {
        saveUserFavoriteCategoriesDoc(currentUser.uid, res.categories).catch((e) => console.error(e));
        res.favorites
          .filter((f) => f.categoryLabel === newLabel)
          .forEach((f) => saveUserFavoriteDoc(currentUser.uid, f).catch((e) => console.error(e)));
      }
    },
    [currentUser],
  );

  const handleDeleteCategory = useCallback(
    (label: string) => {
      const res = defaultRepository.deleteFavoriteCategory(label);
      setFavoriteCategories(res.categories);
      setFavorites(res.favorites);
      if (currentUser) {
        saveUserFavoriteCategoriesDoc(currentUser.uid, res.categories).catch((e) => console.error(e));
        res.favorites
          .filter((f) => f.categoryLabel === 'Favorites')
          .forEach((f) => saveUserFavoriteDoc(currentUser.uid, f).catch((e) => console.error(e)));
      }
    },
    [currentUser],
  );

  const handleToggleStateActivation = useCallback(
    (code: string) => {
      const next = defaultRepository.toggleStateActivation(code);
      setActivatedStateCodes(next);
      if (currentUser && isConsoleAuthorized(currentUser)) {
        saveActivatedStatesSetting(next).catch((e) => console.error(e));
      }
    },
    [currentUser],
  );

  const handleCreateStaffAccount = useCallback(
    async (input: {
      displayName: string;
      email: string;
      password: string;
      role: 'admin' | 'moderator';
    }) => {
      const res = await createStaffAccountInFirebase(input);
      if (res.user) {
        setUsersList((prev) => [res.user!, ...prev.filter((u) => u.uid !== res.user!.uid)]);
      }
      return res;
    },
    [],
  );

  const handleUpdateUserRole = useCallback(
    (uid: string, nextRole: UserRole) => {
      const nextUsers = usersList.map((u) => (u.uid === uid ? { ...u, role: nextRole } : u));
      setUsersList(nextUsers);
      if (currentUser && currentUser.uid === uid) {
        setCurrentUser({ ...currentUser, role: nextRole });
      }
      updateUserRoleInFirestore(uid, nextRole).catch((e) => console.error(e));
      return { users: nextUsers };
    },
    [usersList, currentUser],
  );

  const handleDeleteUserAccount = useCallback(
    (uid: string) => {
      const nextUsers = usersList.filter((u) => u.uid !== uid);
      setUsersList(nextUsers);
      deleteUserProfileInFirestore(uid).catch((e) => console.error(e));
      return { users: nextUsers };
    },
    [usersList],
  );

  const handleAddReview = useCallback(
    (input: {
      listing_id: string;
      user_id?: string;
      author_name: string;
      author_avatar?: string;
      rating: number;
      comment: string;
    }) => {
      const { review, pointsSummary: nextPoints } = defaultRepository.addReview(input);
      setReviews((prev) => [review, ...prev]);
      setPointsSummary(nextPoints);
      if (currentUser) {
        addPublicReviewDoc(review).catch((e) => console.error(e));
        const newestEvent = nextPoints.events[0];
        if (newestEvent) {
          addUserPointEventDoc(currentUser.uid, newestEvent).catch((e) => console.error(e));
        }
      }
    },
    [currentUser],
  );

  const handleVoteHelpful = useCallback(
    (reviewId: string) => {
      const { alreadyVoted, pointsSummary: nextPoints } =
        defaultRepository.voteReviewHelpful(reviewId);
      if (!alreadyVoted) {
        setReviews((prev) =>
          prev.map((r) => (r.id === reviewId ? { ...r, helpful_count: r.helpful_count + 1 } : r)),
        );
        setVotedReviewIds(defaultRepository.getVotedReviewIds());
        setPointsSummary(nextPoints);
        if (currentUser) {
          incrementReviewHelpfulDoc(reviewId).catch((e) => console.error(e));
          const newestEvent = nextPoints.events[0];
          if (newestEvent) {
            addUserPointEventDoc(currentUser.uid, newestEvent).catch((e) => console.error(e));
          }
        }
      }
    },
    [currentUser],
  );

  const handleAddSuggestedEdit = useCallback(
    (input: {
      listing_id: string;
      listing_name: string;
      field: string;
      suggested_value: string;
      reason: string;
      source_url: string | null;
    }) => {
      const { edit, pointsSummary: nextPoints } = defaultRepository.addSuggestedEdit(input);
      setSuggestedEdits((prev) => [edit, ...prev]);
      setPointsSummary(nextPoints);
      if (currentUser) {
        addSuggestedEditDoc(edit).catch((e) => console.error(e));
        const newestEvent = nextPoints.events[0];
        if (newestEvent) {
          addUserPointEventDoc(currentUser.uid, newestEvent).catch((e) => console.error(e));
        }
      }
    },
    [currentUser],
  );

  const handleUpdateEditStatus = useCallback(
    (editId: string, status: 'pending' | 'applied') => {
      const next = defaultRepository.updateSuggestedEditStatus(editId, status);
      setSuggestedEdits(next);
      if (currentUser && isConsoleAuthorized(currentUser)) {
        updateSuggestedEditStatusDoc(editId, status).catch((e) => console.error(e));
      }
    },
    [currentUser],
  );

  const handleAddStateRequest = useCallback(
    (input: {
      state_code: string;
      state_name: string;
      city?: string;
      categories: string[];
      note: string;
    }) => {
      const req = defaultRepository.addStateRequest(input);
      setStateRequests((prev) => [req, ...prev]);
      if (currentUser) {
        addStateRequestDoc(req).catch((e) => console.error(e));
      }
    },
    [currentUser],
  );

  const handleImportListings = useCallback(
    (candidates: Listing[]) => {
      const prepared = candidates.map((item) => ({
        ...item,
        createdBy: item.createdBy || currentUser?.uid || null,
      }));
      const res = defaultRepository.addListings(prepared, baseStateListings);
      setCustomListings((prev) => deduplicateListings([...res.added, ...prev]));
      if (currentUser) {
        const isStaffUser = isConsoleAuthorized(currentUser);
        res.added.forEach((item) =>
          saveCustomListingDoc(item, { isStaff: isStaffUser }).catch((e) => console.error(e)),
        );
      }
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
    [baseStateListings, selectedState, currentUser],
  );

  const openCreateBusinessModal = useCallback(() => {
    if (!currentUser) {
      setPendingCreatePageAfterSignIn(true);
      setAuthModalOpen(true);
      return;
    }
    setEditingBusinessListing(null);
    setBusinessModalMode('create');
    setBusinessModalOpen(true);
  }, [currentUser]);

  const openEditBusinessModal = useCallback(
    (listing: Listing) => {
      if (!currentUser) {
        setAuthModalOpen(true);
        return;
      }
      setEditingBusinessListing(listing);
      setBusinessModalMode('edit');
      setBusinessModalOpen(true);
    },
    [currentUser],
  );

  useEffect(() => {
    if (currentUser && pendingCreatePageAfterSignIn) {
      setPendingCreatePageAfterSignIn(false);
      setEditingBusinessListing(null);
      setBusinessModalMode('create');
      setBusinessModalOpen(true);
    }
  }, [currentUser, pendingCreatePageAfterSignIn]);

  const handleCreateBusinessPage = useCallback(
    async (candidate: Listing): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser) {
        setAuthModalOpen(true);
        return { ok: false, error: 'Please sign in to create a business page.' };
      }
      const isStaffUser = isConsoleAuthorized(currentUser);
      const prepared: Listing = {
        ...candidate,
        createdBy: currentUser.uid,
        verified: isStaffUser ? Boolean(candidate.verified) : false,
        is_sample: false,
        updated_at: new Date().toISOString(),
      };
      const res = defaultRepository.addListings([prepared], mergedAllListings);
      if (res.added.length === 0) {
        return {
          ok: false,
          error: isMm
            ? 'ဤလုပ်ငန်းအမည်နှင့် မြို့/ZIP ရှိပြီးသား ဖြစ်နေပါသည်။'
            : 'A business page with this name and location already exists.',
        };
      }
      setCustomListings((prev) => deduplicateListings([prepared, ...prev]));
      try {
        await saveCustomListingDoc(prepared, { isStaff: isStaffUser });
      } catch (err) {
        console.warn('Could not sync new business page to Firestore:', err);
      }
      return { ok: true };
    },
    [currentUser, mergedAllListings, isMm],
  );

  const handleUpdateBusinessPage = useCallback(
    async (updated: Listing): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser) {
        setAuthModalOpen(true);
        return { ok: false, error: 'Please sign in to edit this page.' };
      }
      const isStaffUser = isConsoleAuthorized(currentUser);
      const isOwner = updated.createdBy === currentUser.uid;
      if (!isStaffUser && !isOwner) {
        return { ok: false, error: 'Only the page creator or staff can edit this page.' };
      }
      const prepared: Listing = {
        ...updated,
        createdBy: updated.createdBy || currentUser.uid,
        verified: isStaffUser ? Boolean(updated.verified) : Boolean(updated.verified),
        updated_at: new Date().toISOString(),
      };
      const next = defaultRepository.updateCustomListing(prepared);
      setCustomListings((prev) => {
        const map = new Map<string, Listing>();
        for (const item of next) map.set(item.id, item);
        for (const item of prev) if (!map.has(item.id)) map.set(item.id, item);
        map.set(prepared.id, prepared);
        return Array.from(map.values());
      });
      try {
        await saveCustomListingDoc(prepared, { isStaff: isStaffUser });
      } catch (err) {
        console.warn('Could not sync updated business page to Firestore:', err);
      }
      return { ok: true };
    },
    [currentUser],
  );

  const handleDeleteCustomListing = useCallback(
    (id: string) => {
      const next = defaultRepository.deleteCustomListing(id);
      setCustomListings(next);
      if (currentUser && isConsoleAuthorized(currentUser)) {
        deleteCustomListingDoc(id).catch((e) => console.error(e));
      }
    },
    [currentUser],
  );

  const handleAddSynonymRule = useCallback(
    (input: { trigger: string; canonical: string; expandedTerms: string[] }) => {
      const next = defaultRepository.addSynonymRule(input);
      setAiTraining(next);
      if (currentUser && isConsoleAuthorized(currentUser)) {
        saveAiTrainingSetting(next).catch((e) => console.error(e));
      }
    },
    [currentUser],
  );

  const handleToggleSynonymRule = useCallback(
    (ruleId: string) => {
      const next = defaultRepository.toggleSynonymRule(ruleId);
      setAiTraining(next);
      if (currentUser && isConsoleAuthorized(currentUser)) {
        saveAiTrainingSetting(next).catch((e) => console.error(e));
      }
    },
    [currentUser],
  );

  const handleDeleteSynonymRule = useCallback(
    (ruleId: string) => {
      const next = defaultRepository.deleteSynonymRule(ruleId);
      setAiTraining(next);
      if (currentUser && isConsoleAuthorized(currentUser)) {
        saveAiTrainingSetting(next).catch((e) => console.error(e));
      }
    },
    [currentUser],
  );

  const handleSaveAiTraining = useCallback(
    (config: AiTrainingConfig) => {
      const next = defaultRepository.saveAiTrainingConfig(config);
      setAiTraining(next);
      if (currentUser && isConsoleAuthorized(currentUser)) {
        saveAiTrainingSetting(next).catch((e) => console.error(e));
      }
    },
    [currentUser],
  );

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

  const allGroups = useMemo(() => {
    const map = new Map<string, ForumGroup>();
    for (const g of PRESET_GROUPS) map.set(g.id, g);
    for (const g of customGroups) map.set(g.id, g);
    return Array.from(map.values());
  }, [customGroups]);

  const listingsBySlug = useMemo(() => {
    const map = new Map<string, Listing>();
    for (const item of mergedAllListings) {
      map.set(item.slug, item);
    }
    return map;
  }, [mergedAllListings]);

  const handleDismissAiPopup = useCallback(() => {
    setAiPopupOpen(false);
  }, []);

  const handleResetAiChat = useCallback(() => {
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
      aiAbortRef.current = null;
    }
    setAiTurns([]);
    setAiLoading(false);
    setAiError('');
    setAiRetrievedCount(0);
  }, []);

  const handleAttachJsonDoc = useCallback(
    (name: string, rawText: string) => {
      const ingested = ingestJsonDocument(name, rawText);
      if (!ingested.ok) {
        setAiError(ingested.error);
        return;
      }
      setAiError('');
      setAiJsonDocs((prev) => {
        const next = [ingested.doc, ...prev.filter((d) => d.name !== ingested.doc.name)].slice(0, 6);
        saveJsonDocuments(next);
        return next;
      });
      setAiPopupOpen(true);
      setAiTurns((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: isMm
            ? `"${ingested.doc.name}" (${ingested.doc.recordCount} မှတ်တမ်း) ကို HostHub AI ထဲသို့ ထည့်သွင်းပြီးပါပြီ။ ယခု ထိုအချက်အလက်များအကြောင်း မေးမြန်းနိုင်ပါသည်။`
            : `Loaded "${ingested.doc.name}" (${ingested.doc.recordCount} ${ingested.doc.recordCount === 1 ? 'record' : 'records'}) into HostHub AI memory. Ask me anything about it alongside the HostHub directory.`,
          sources: ['JSON'],
          model: 'HostHub Hybrid RAG',
          followUpQuestions: isMm
            ? ['ဒီ JSON ထဲက အချက်အလက်တွေကို အကျဉ်းချုပ်ပြပါ']
            : [`Summarize what is in ${ingested.doc.name}`, 'Find matching HostHub listings'],
        },
      ]);
    },
    [isMm],
  );

  const handleRemoveJsonDoc = useCallback((docId: string) => {
    setAiJsonDocs((prev) => {
      const next = prev.filter((d) => d.id !== docId);
      saveJsonDocuments(next);
      return next;
    });
  }, []);

  const handleAiFeedback = useCallback(
    (turnIndex: number, helpful: boolean) => {
      const target = aiTurns[turnIndex];
      if (!target || target.role !== 'assistant') return;
      const categories = (target.recommendedSlugs ?? [])
        .map((slug) => listingsBySlug.get(slug)?.category)
        .filter((c): c is CategoryId => Boolean(c));
      setAiTurns((prev) =>
        prev.map((turn, idx) =>
          idx === turnIndex ? { ...turn, feedback: helpful ? 'up' : 'down' } : turn,
        ),
      );
      updateBehavior((prev) =>
        recordAiFeedbackBehavior(prev, {
          query: target.queryText || '',
          helpful,
          recommendedCategories: categories,
        }),
      );
    },
    [aiTurns, listingsBySlug, updateBehavior],
  );

  const personalizedStarterPrompts = useMemo(
    () => buildPersonalizedStarterPrompts(behaviorProfile, language),
    [behaviorProfile, language],
  );

  const handleAskAiSearch = useCallback(
    async (rawQuestion: string, isFollowUp = false) => {
      const question = rawQuestion.trim();
      if (!question) return;

      // Auto-detect raw JSON pasted directly into the chatbot composer
      if (looksLikeJsonInput(question)) {
        handleAttachJsonDoc(`pasted-data-${aiJsonDocs.length + 1}.json`, question);
        return;
      }

      if (aiAbortRef.current) {
        aiAbortRef.current.abort();
      }
      const controller = new AbortController();
      aiAbortRef.current = controller;

      updateBehavior((prev) =>
        recordSearchBehavior(prev, {
          query: question,
          state: selectedState,
          category: filters.category,
        }),
      );

      const priorTurns = isFollowUp ? aiTurns : [];
      const nextTurns: RagTurnMessage[] = [
        ...priorTurns,
        { role: 'user', content: question },
      ];
      setAiPopupOpen(true);
      setAiTurns(nextTurns);
      setAiLoading(true);
      setAiError('');

      const intent = classifyChatIntent(question, aiJsonDocs.length > 0);
      const lastUserTurn = [...priorTurns]
        .reverse()
        .find((t) => t.role === 'user')?.content;
      const needsPriorContext =
        isFollowUp &&
        Boolean(lastUserTurn) &&
        intent !== 'greeting' &&
        intent !== 'gratitude' &&
        intent !== 'identity' &&
        /\b(their|its|they|them|those|these|that one|hours|phone|address|more|else|another|other|open|where is it|how about)\b/i.test(
          question,
        );
      const retrievalQuery = needsPriorContext
        ? `${lastUserTurn} ${question}`.trim()
        : question;

      const {
        matchedListings,
        matchedGroups,
        matchedPosts,
        matchedJsonChunks,
      } = retrieveRagContext({
        query: retrievalQuery,
        selectedState,
        listings: mergedAllListings,
        reviews,
        groups: allGroups,
        groupPosts,
        groupComments,
        aiTraining,
        jsonDocs: aiJsonDocs,
        behaviorProfile,
        limit: 12,
      });

      setAiRetrievedCount(0);
      const websiteKnowledge = buildWebsiteKnowledgeSummary(
        mergedAllListings.length,
        effectiveStates,
      );
      const behaviorSummary = buildBehaviorSummary(behaviorProfile);

      // Build compact full catalog so the generative LLM decides when to search via tool calling
      const reviewsByListingId = new Map<string, string[]>();
      for (const rev of reviews) {
        if (!rev.comment) continue;
        const arr = reviewsByListingId.get(rev.listing_id) ?? [];
        if (arr.length < 2) {
          arr.push(`${rev.rating}/5 by ${rev.author_name}: "${rev.comment.slice(0, 120)}"`);
          reviewsByListingId.set(rev.listing_id, arr);
        }
      }
      const catalogListings = mergedAllListings.slice(0, 250).map((l) => ({
        id: l.id,
        slug: l.slug,
        name_en: l.name_en,
        name_mm: l.name_mm,
        category: l.category,
        state: l.state,
        city: l.city,
        address: l.address,
        phone: l.phone,
        website: l.website,
        hours: l.hours,
        languages: l.languages,
        tags: l.tags,
        verified: l.verified,
        avg_rating: l.avg_rating,
        review_count: l.review_count,
        reviews_excerpt: reviewsByListingId.get(l.id) ?? [],
      }));
      const groupNameMap = new Map(allGroups.map((g) => [g.id, g.nameEn]));
      const catalogGroups = allGroups.slice(0, 40).map((g) => ({
        id: g.id,
        nameEn: g.nameEn,
        nameMm: g.nameMm,
        descriptionEn: g.descriptionEn,
        recentTopics: [],
      }));
      const catalogPosts = groupPosts.slice(0, 80).map((p) => ({
        id: p.id,
        groupId: p.groupId,
        groupName: groupNameMap.get(p.groupId) ?? 'Community',
        authorName: p.authorName,
        excerpt: p.content.slice(0, 160),
        tags: p.topic ? [p.topic] : [],
        likesCount: p.likedBy.length,
      }));
      const allJsonChunks =
        matchedJsonChunks.length > 0
          ? matchedJsonChunks
          : aiJsonDocs.flatMap((doc) => doc.chunks).slice(0, 12);

      const pushLocalFallbackTurn = () => {
        const local = buildGroundedRagFallback({
          query: question,
          language,
          selectedState,
          contextListings: matchedListings,
          matchedGroups,
          matchedPosts,
          matchedJsonChunks: allJsonChunks,
        });
        setAiRetrievedCount(local.recommendedSlugs.length);
        const assistantTurn: RagTurnMessage = {
          role: 'assistant',
          content: local.answer,
          recommendedSlugs: local.recommendedSlugs,
          followUpQuestions: local.followUpQuestions,
          suggestedRoute: local.suggestedRoute,
          sources: local.sources,
          model: 'HostHub Assistant',
          queryText: question,
          feedback: null,
        };
        setAiTurns((prev) => [...prev, assistantTurn]);
      };

      const requestBody = JSON.stringify({
        query: question,
        intent,
        selectedState,
        language,
        catalogListings,
        catalogGroups,
        catalogPosts,
        contextListings: matchedListings,
        matchedGroups,
        matchedPosts,
        jsonKnowledge: allJsonChunks,
        behaviorProfile: behaviorSummary,
        websiteKnowledge,
        conversationHistory: priorTurns.slice(-12).map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      const isQuestionBurmese = language === 'mm' || /[\u1000-\u109F]/.test(question);

      const pushDiagnosticOrFallback = (status?: number, isNonJson?: boolean) => {
        if (intent === 'greeting' || intent === 'gratitude' || intent === 'identity' || intent === 'howto' || intent === 'directory_search' || intent === 'json_query') {
          pushLocalFallbackTurn();
          return;
        }
        let content: string;
        if (status === 401 || status === 403 || status === 302) {
          content = isQuestionBurmese
            ? 'ဒီစက်ပေါ်မှာ အကောင့်သက်တမ်းကုန်နေနိုင်ပါတယ်။ စာမျက်နှာကို တစ်ချက် Refresh လုပ်ပြီး ပြန်ကြိုးစားကြည့်ပါ။'
            : 'Your session may have expired on this device. Please refresh the page and try again.';
        } else if (status === 404 || (isNonJson && status === 200)) {
          content = isQuestionBurmese
            ? 'ဒီလင့်ခ်ပေါ်မှာ AI ဆာဗာ ချိတ်ဆက်မရသေးပါ။ နောက်ဆုံးဗားရှင်းကို Publish/Share ပြန်လုပ်ပြီး စာမျက်နှာကို Refresh လုပ်ကြည့်ပါ။'
            : 'The AI server route is unavailable on this link. Please refresh or reopen the latest published version of HostHub.';
        } else {
          content = isQuestionBurmese
            ? 'AI ကို ချိတ်ဆက်ရာမှာ ခဏနှောင့်နှေးနေပါတယ်။ ကျေးဇူးပြု၍ ခဏနေမှ ထပ်ပို့ကြည့်ပေးပါ။'
            : 'I ran into a brief hiccup reaching the AI right now. Please try sending that again in a moment.';
        }
        setAiRetrievedCount(0);
        setAiTurns((prev) => [
          ...prev,
          {
            role: 'assistant',
            content,
            recommendedSlugs: [],
            followUpQuestions: [],
            suggestedRoute: null,
            sources: [],
            model: 'HostHub Assistant',
            queryText: question,
            feedback: null,
          },
        ]);
      };

      const doAiFetch = () =>
        safeFetchJson<Partial<RagSearchResponse>>('/api/ai/rag-search', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: requestBody,
        });

      try {
        let result = await doAiFetch();
        // Auto-retry once on transient proxy/cold-start errors (502, 503, 504, or non-JSON 5xx)
        if (!result.ok && (result.status >= 502 || result.status === 0)) {
          await new Promise((resolve) => window.setTimeout(resolve, 600));
          if (controller.signal.aborted) return;
          result = await doAiFetch();
        }

        // Never crash with "Unexpected token 'T'..." if a proxy/CDN returns HTML or plain text
        if (!result.ok) {
          pushDiagnosticOrFallback(result.status, result.isNonJson);
          return;
        }

        const payload = result.data;
        if (!payload?.answer) {
          pushDiagnosticOrFallback(result.status, false);
          return;
        }

        setAiRetrievedCount(payload.retrievedCount ?? 0);
        const assistantTurn: RagTurnMessage = {
          role: 'assistant',
          content: payload.answer,
          recommendedSlugs: payload.recommendedSlugs ?? [],
          followUpQuestions: payload.followUpQuestions ?? [],
          suggestedRoute: payload.suggestedRoute ?? null,
          sources: payload.sources ?? [],
          model: payload.model || 'Gemini Lite',
          queryText: question,
          feedback: null,
        };
        setAiTurns((prev) => [...prev, assistantTurn]);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Retry once on transient mobile network drop
        try {
          await new Promise((resolve) => window.setTimeout(resolve, 600));
          if (controller.signal.aborted) return;
          const retryResult = await doAiFetch();
          if (retryResult.ok && retryResult.data?.answer) {
            const payload = retryResult.data;
            setAiRetrievedCount(payload.retrievedCount ?? 0);
            setAiTurns((prev) => [
              ...prev,
              {
                role: 'assistant',
                content: payload.answer!,
                recommendedSlugs: payload.recommendedSlugs ?? [],
                followUpQuestions: payload.followUpQuestions ?? [],
                suggestedRoute: payload.suggestedRoute ?? null,
                sources: payload.sources ?? [],
                model: payload.model || 'Gemini Lite',
                queryText: question,
                feedback: null,
              },
            ]);
            return;
          }
          pushDiagnosticOrFallback(retryResult.ok ? 200 : retryResult.status, !retryResult.ok && retryResult.isNonJson);
        } catch (retryErr) {
          if (retryErr instanceof DOMException && retryErr.name === 'AbortError') {
            return;
          }
          pushDiagnosticOrFallback(0, false);
        }
      } finally {
        if (aiAbortRef.current === controller) {
          aiAbortRef.current = null;
          setAiLoading(false);
        }
      }
    },
    [
      aiTurns,
      aiJsonDocs,
      behaviorProfile,
      selectedState,
      filters.category,
      mergedAllListings,
      reviews,
      allGroups,
      groupPosts,
      groupComments,
      aiTraining,
      effectiveStates,
      language,
      handleAttachJsonDoc,
      updateBehavior,
    ],
  );

  const activeGroupRouteId =
    route.view === 'groups' && route.groupId ? route.groupId : selectedGroupId;

  useEffect(() => {
    if (route.view === 'groups' && route.groupId && route.groupId !== selectedGroupId) {
      setSelectedGroupId(route.groupId);
    }
  }, [route, selectedGroupId]);

  const notifications = useMemo(() => {
    const nameByUid: Record<string, string> = {};
    for (const u of usersList) {
      if (u.uid && u.displayName) nameByUid[u.uid] = u.displayName;
    }
    return buildGroupNotifications({
      posts: groupPosts,
      comments: groupComments,
      currentUserId: currentUser?.uid ?? null,
      readIds: readNotificationIds,
      nameByUid,
    });
  }, [groupPosts, groupComments, currentUser?.uid, readNotificationIds, usersList]);

  const persistReadNotifications = (next: Set<string>) => {
    setReadNotificationIds(next);
    try {
      window.localStorage.setItem(READ_NOTIFS_STORAGE_KEY, JSON.stringify(Array.from(next).slice(-100)));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleMarkNotificationRead = (id: string) => {
    if (readNotificationIds.has(id)) return;
    const next = new Set(readNotificationIds);
    next.add(id);
    persistReadNotifications(next);
  };

  const handleMarkAllNotificationsRead = () => {
    const next = new Set(readNotificationIds);
    for (const n of notifications) next.add(n.id);
    persistReadNotifications(next);
  };

  const handleCreateGroup = async (input: {
    nameEn: string;
    nameMm: string;
    descriptionEn: string;
    descriptionMm: string;
    icon: GroupIconId;
    color: GroupAccentColor;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Only admins can create custom groups.' };
    }
    const id = makeGroupSlugId(input.nameEn);
    try {
      const created = await createGroupInFirestore({
        id,
        nameEn: input.nameEn,
        nameMm: input.nameMm,
        descriptionEn: input.descriptionEn,
        descriptionMm: input.descriptionMm,
        icon: input.icon,
        color: input.color,
        isPreset: false,
        memberCount: 1,
      });
      setCustomGroups((prev) => [...prev, created]);
      setSelectedGroupId(created.id);
      handleNavigate(`#/groups/${encodeURIComponent(created.id)}`);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to save group to Firestore.',
      };
    }
  };

  const handleDeleteGroup = async (groupId: string): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Only admins can delete groups.' };
    }
    try {
      await deleteGroupInFirestore(groupId);
      setCustomGroups((prev) => prev.filter((g) => g.id !== groupId));
      if (selectedGroupId === groupId) {
        setSelectedGroupId('general');
        handleNavigate('#/groups/general');
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to delete group.',
      };
    }
  };

  const handleCreateGroupPost = async (input: {
    groupId: string;
    content: string;
    topic: PostTopicTag;
    imageUrl?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return { ok: false, error: 'Please sign in to post.' };
    }
    const post: GroupPost = {
      id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      groupId: input.groupId,
      authorId: currentUser.uid,
      authorName: currentUser.displayName,
      authorAvatar: currentUser.photoURL,
      authorRole: currentUser.role,
      content: input.content,
      ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
      topic: input.topic,
      likedBy: [],
      commentCount: 0,
      createdAt: new Date().toISOString(),
    };
    try {
      await createGroupPostInFirestore(post);
      setGroupPosts((prev) => [post, ...prev]);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not publish post.',
      };
    }
  };

  const handleTogglePostLike = (postId: string) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    const target = groupPosts.find((p) => p.id === postId);
    if (!target) return;
    const willLike = !target.likedBy.includes(currentUser.uid);
    setGroupPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = willLike
          ? [...new Set([...p.likedBy, currentUser.uid])]
          : p.likedBy.filter((uid) => uid !== currentUser.uid);
        return { ...p, likedBy: nextLiked };
      }),
    );
    if (!target.isStarter) {
      togglePostLikeInFirestore(postId, currentUser.uid, willLike).catch((err) => {
        console.warn('Could not sync post like:', err);
      });
    }
  };

  const handleDeleteGroupPost = (postId: string) => {
    const target = groupPosts.find((p) => p.id === postId);
    if (!target || target.isStarter) return;
    setGroupPosts((prev) => prev.filter((p) => p.id !== postId));
    setGroupComments((prev) => prev.filter((c) => c.postId !== postId));
    deleteGroupPostInFirestore(postId).catch((err) => {
      console.warn('Could not delete post in Firestore:', err);
    });
  };

  const handleCreateGroupComment = async (input: {
    postId: string;
    groupId: string;
    parentCommentId: string | null;
    content: string;
    isStarterPost: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return { ok: false, error: 'Please sign in to comment.' };
    }
    const comment: GroupComment = {
      id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      postId: input.postId,
      groupId: input.groupId,
      parentCommentId: input.parentCommentId,
      authorId: currentUser.uid,
      authorName: currentUser.displayName,
      authorAvatar: currentUser.photoURL,
      authorRole: currentUser.role,
      content: input.content,
      likedBy: [],
      createdAt: new Date().toISOString(),
    };
    try {
      await createGroupCommentInFirestore(comment, input.isStarterPost);
      setGroupComments((prev) => [...prev, comment]);
      setGroupPosts((prev) =>
        prev.map((p) =>
          p.id === input.postId ? { ...p, commentCount: p.commentCount + 1 } : p,
        ),
      );
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not post comment.',
      };
    }
  };

  const handleToggleCommentLike = (commentId: string) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    const target = groupComments.find((c) => c.id === commentId);
    if (!target) return;
    const willLike = !target.likedBy.includes(currentUser.uid);
    setGroupComments((prev) =>
      prev.map((c) => {
        if (c.id !== commentId) return c;
        const nextLiked = willLike
          ? [...new Set([...c.likedBy, currentUser.uid])]
          : c.likedBy.filter((uid) => uid !== currentUser.uid);
        return { ...c, likedBy: nextLiked };
      }),
    );
    if (!target.isStarter) {
      toggleCommentLikeInFirestore(commentId, currentUser.uid, willLike).catch((err) => {
        console.warn('Could not sync comment like:', err);
      });
    }
  };

  const handleDeleteGroupComment = (commentId: string) => {
    const target = groupComments.find((c) => c.id === commentId);
    if (!target || target.isStarter) return;
    setGroupComments((prev) =>
      prev.filter((c) => c.id !== commentId && c.parentCommentId !== commentId),
    );
    deleteGroupCommentInFirestore(commentId).catch((err) => {
      console.warn('Could not delete comment in Firestore:', err);
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-slate-900 dark:text-slate-100">
      <Header
        route={route}
        savedCount={favorites.length}
        pointsSummary={pointsSummary}
        currentUser={currentUser}
        language={language}
        notifications={notifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        onNavigate={handleNavigate}
        onOpenAuthModal={() => (currentUser ? handleNavigate('#/profile') : setAuthModalOpen(true))}
      />

      <div className="flex-1">
        {route.view === 'groups' && (
          <GroupsView
            groups={allGroups}
            selectedGroupId={activeGroupRouteId}
            posts={groupPosts}
            comments={groupComments}
            currentUser={currentUser}
            language={language}
            onSelectGroup={(id) => {
              setSelectedGroupId(id);
              handleNavigate(`#/groups/${encodeURIComponent(id)}`);
            }}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onCreateGroup={handleCreateGroup}
            onDeleteGroup={handleDeleteGroup}
            onCreatePost={handleCreateGroupPost}
            onTogglePostLike={handleTogglePostLike}
            onDeletePost={handleDeleteGroupPost}
            onCreateComment={handleCreateGroupComment}
            onToggleCommentLike={handleToggleCommentLike}
            onDeleteComment={handleDeleteGroupComment}
          />
        )}

        {route.view === 'admin' &&
          (!authReady ? (
            <main className="max-w-xl mx-auto px-4 py-16">
              <div className="liquid-glass-strong rounded-2xl p-8 text-center">
                <div className="mx-auto h-8 w-8 rounded-full border-2 border-[#048A4B]/30 border-t-[#048A4B] animate-spin" />
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                  {isMm ? 'အကောင့်အခြေအနေ စစ်ဆေးနေသည်...' : 'Checking session...'}
                </p>
              </div>
            </main>
          ) : hasConsoleAccess && currentUser ? (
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
            onOpenProfile={() => handleNavigate('#/profile')}
            onOpenAdminConsole={() => handleNavigate('#/admin')}
            onOpenIntroGuide={() => setIntroGuideOpen(true)}
            onBack={() => handleNavigate('#/')}
          />
        )}

        {route.view === 'profile' && (
          <ProfileView
            currentUser={currentUser}
            authReady={authReady}
            pointsSummary={pointsSummary}
            savedCount={favorites.length}
            allListings={mergedAllListings}
            groups={allGroups}
            groupPosts={groupPosts}
            language={language}
            onNavigate={handleNavigate}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onOpenCreatePage={openCreateBusinessModal}
            onOpenEditPage={openEditBusinessModal}
            onSignOut={async () => {
              await signOutFirebase();
              setCurrentUser(null);
              setUsersList([]);
            }}
          />
        )}

        {route.view === 'pages' && (
          <PagesView
            listings={mergedAllListings}
            states={effectiveStates}
            favoriteByListingId={favoriteByListingId}
            favoriteCategories={favoriteCategories}
            language={language}
            onSaveWithCategory={handleSaveWithCategory}
            onRemoveFavorite={handleRemoveFavorite}
            onNavigate={handleNavigate}
            onOpenCreatePage={openCreateBusinessModal}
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
              onEditMyPage={() => openEditBusinessModal(detailListing)}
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
              onAskAiSearch={(q) => handleAskAiSearch(q, false)}
              onOpenAiPopup={() => setAiPopupOpen(true)}
              onScrollToResults={scrollToResults}
              onNavigate={handleNavigate}
            />

            <ExploreVisuals
              selectedState={selectedState}
              selectedCategory={filters.category}
              states={effectiveStates}
              language={language}
              onSelectCategory={(cat) => {
                setFilters((prev) => ({ ...prev, category: cat }));
                updateBehavior((prev) => recordCategoryBehavior(prev, cat));
                scrollToResults();
              }}
              onSelectState={handleStateChange}
              onOpenPages={() => handleNavigate('#/pages')}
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
                        onClick={() => handleNavigate(hasConsoleAccess ? '#/admin' : '#/pages')}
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
                    onCategoryChange={(cat: CategoryId | 'all') => {
                      setFilters((prev) => ({ ...prev, category: cat }));
                      updateBehavior((prev) => recordCategoryBehavior(prev, cat));
                    }}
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
        onOpenAddModal={openCreateBusinessModal}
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
        onEmailSignUp={async (input) => {
          const res = await signUpWithEmailFirebase(input);
          if (res.user) {
            setCurrentUser(res.user);
          }
          return res;
        }}
        onEmailSignIn={async (input) => {
          const res = await signInWithEmailFirebase(input);
          if (res.user) {
            setCurrentUser(res.user);
          }
          return res;
        }}
        onGoogleSignIn={async () => {
          const res = await signInWithGoogleFirebase();
          if (res.user) {
            setCurrentUser(res.user);
          }
          return res;
        }}
        onSignOut={async () => {
          await signOutFirebase();
          setCurrentUser(null);
          setUsersList([]);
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

      <BusinessPageModal
        isOpen={businessModalOpen}
        mode={businessModalMode}
        initialListing={editingBusinessListing}
        defaultStateCode={selectedState}
        states={effectiveStates}
        language={language}
        canMarkVerified={hasConsoleAccess}
        onClose={() => {
          setBusinessModalOpen(false);
          setEditingBusinessListing(null);
        }}
        onSubmitCreate={handleCreateBusinessPage}
        onSubmitEdit={handleUpdateBusinessPage}
      />

      {suggestEditListing && (
        <SuggestEditModal
          isOpen={true}
          listing={suggestEditListing}
          onClose={() => setSuggestEditListing(null)}
          onSubmit={handleAddSuggestedEdit}
        />
      )}

      <IntroGuideModal
        isOpen={introGuideOpen}
        language={language}
        onClose={() => setIntroGuideOpen(false)}
        onComplete={() => {
          try {
            window.localStorage.setItem(INTRO_SEEN_STORAGE_KEY, 'true');
          } catch {
            // Ignore storage quota errors
          }
        }}
      />

      <AiSearchPanel
        open={aiPopupOpen}
        turns={aiTurns}
        loading={aiLoading}
        error={aiError}
        language={language}
        listingsBySlug={listingsBySlug}
        retrievedCount={aiRetrievedCount}
        totalIndexedCount={
          mergedAllListings.length +
          aiJsonDocs.reduce((sum, doc) => sum + doc.chunks.length, 0)
        }
        jsonDocs={aiJsonDocs}
        starterPrompts={personalizedStarterPrompts}
        onToggle={() => setAiPopupOpen((prev) => !prev)}
        onAskFollowUp={(q) => handleAskAiSearch(q, aiTurns.length > 0)}
        onAttachJson={handleAttachJsonDoc}
        onRemoveJsonDoc={handleRemoveJsonDoc}
        onFeedback={handleAiFeedback}
        onNavigate={handleNavigate}
        onReset={handleResetAiChat}
        onClose={handleDismissAiPopup}
      />

      <OfflineIndicator language={language} />
    </div>
  );
}
