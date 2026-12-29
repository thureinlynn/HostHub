import { isDuplicateListing } from '../data/loader';
import {
  DEFAULT_AI_TRAINING_CONFIG,
  type AiTrainingConfig,
  type CustomSynonymRule,
} from '../types/aiTraining';
import { DEFAULT_FAVORITE_CATEGORIES, type SavedFavorite } from '../types/auth';
import type { PointEvent, Review, SuggestedEdit, UserPointsSummary } from '../types/community';
import type { Listing } from '../types/listing';
import type { StateDataRequest } from '../types/state';
import { computeUserPointsSummary, POINT_VALUES } from './points';
import type { HostHubRepository, ImportListingsResult } from './repository';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEYS = {
  saved: 'hosthub_saved_ids_v1',
  favorites: 'hosthub_favorites_v2',
  favoriteCategories: 'hosthub_favorite_categories_v1',
  customListings: 'hosthub_custom_listings_v1',
  activatedStates: 'hosthub_activated_states_v1',
  reviews: 'hosthub_reviews_v1',
  votedReviews: 'hosthub_voted_reviews_v1',
  edits: 'hosthub_suggested_edits_v1',
  stateRequests: 'hosthub_state_requests_v1',
  pointEvents: 'hosthub_point_events_v1',
  aiTraining: 'hosthub_ai_training_v1',
} as const;

export function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

function getDefaultStorage(): StorageLike {
  if (typeof window !== 'undefined') {
    try {
      if (window.localStorage) {
        const probeKey = '__hosthub_probe__';
        window.localStorage.setItem(probeKey, '1');
        window.localStorage.removeItem(probeKey);
        return window.localStorage;
      }
    } catch {
      return createMemoryStorage();
    }
  }
  return createMemoryStorage();
}

export class LocalStorageRepository implements HostHubRepository {
  private storage: StorageLike;

  constructor(storage?: StorageLike) {
    this.storage = storage ?? getDefaultStorage();
  }

  private readJson<T>(key: string, fallback: T): T {
    try {
      const raw = this.storage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  private writeJson<T>(key: string, value: T): void {
    try {
      this.storage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore quota/security errors gracefully
    }
  }

  private recordPoints(action: keyof typeof POINT_VALUES, targetId: string): UserPointsSummary {
    const events = this.getPointEvents();
    const nextEvent: PointEvent = {
      id: `pt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      action,
      points: POINT_VALUES[action],
      target_id: targetId,
      created_at: new Date().toISOString(),
    };
    const updated = [nextEvent, ...events];
    this.writeJson(KEYS.pointEvents, updated);
    return computeUserPointsSummary(updated);
  }

  getFavorites(): SavedFavorite[] {
    const stored = this.readJson<SavedFavorite[] | null>(KEYS.favorites, null);
    if (stored) return stored;

    const legacyIds = this.readJson<string[]>(KEYS.saved, []);
    if (legacyIds.length === 0) return [];
    const migrated: SavedFavorite[] = legacyIds.map((listingId) => ({
      listingId,
      categoryLabel: 'Favorites',
      savedAt: new Date().toISOString(),
    }));
    this.writeJson(KEYS.favorites, migrated);
    return migrated;
  }

  private syncLegacySavedIds(favorites: SavedFavorite[]): string[] {
    const ids = favorites.map((f) => f.listingId);
    this.writeJson(KEYS.saved, ids);
    return ids;
  }

  getSavedIds(): string[] {
    return this.getFavorites().map((f) => f.listingId);
  }

  toggleSavedId(listingId: string): { savedIds: string[]; isSaved: boolean } {
    const current = this.getFavorites();
    const exists = current.some((f) => f.listingId === listingId);
    const updated = exists
      ? current.filter((f) => f.listingId !== listingId)
      : [{ listingId, categoryLabel: 'Favorites', savedAt: new Date().toISOString() }, ...current];
    this.writeJson(KEYS.favorites, updated);
    const savedIds = this.syncLegacySavedIds(updated);
    return { savedIds, isSaved: !exists };
  }

  saveFavorite(listingId: string, categoryLabel: string, note?: string): SavedFavorite[] {
    const cleanCat = categoryLabel.trim() || 'Favorites';
    const current = this.getFavorites();
    const existing = current.find((f) => f.listingId === listingId);
    const without = current.filter((f) => f.listingId !== listingId);
    const next: SavedFavorite[] = [
      {
        listingId,
        categoryLabel: cleanCat,
        note: note !== undefined ? note : existing?.note,
        savedAt: new Date().toISOString(),
      },
      ...without,
    ];
    this.writeJson(KEYS.favorites, next);
    this.syncLegacySavedIds(next);
    this.addFavoriteCategory(cleanCat);
    return next;
  }

  updateFavoriteNote(listingId: string, note: string): SavedFavorite[] {
    const current = this.getFavorites();
    const next = current.map((f) => (f.listingId === listingId ? { ...f, note } : f));
    this.writeJson(KEYS.favorites, next);
    return next;
  }

  removeFavorite(listingId: string): SavedFavorite[] {
    const current = this.getFavorites();
    const next = current.filter((f) => f.listingId !== listingId);
    this.writeJson(KEYS.favorites, next);
    this.syncLegacySavedIds(next);
    return next;
  }

  getFavoriteCategories(): string[] {
    const stored = this.readJson<string[] | null>(KEYS.favoriteCategories, null);
    if (stored && stored.length > 0) return stored;
    return [...DEFAULT_FAVORITE_CATEGORIES];
  }

  addFavoriteCategory(categoryLabel: string): string[] {
    const clean = categoryLabel.trim();
    const current = this.getFavoriteCategories();
    if (!clean || current.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      return current;
    }
    const updated = [...current, clean];
    this.writeJson(KEYS.favoriteCategories, updated);
    return updated;
  }

  renameFavoriteCategory(
    oldLabel: string,
    newLabel: string,
  ): { categories: string[]; favorites: SavedFavorite[] } {
    const cleanNew = newLabel.trim();
    const categories = this.getFavoriteCategories();
    const favorites = this.getFavorites();
    if (
      !cleanNew ||
      oldLabel === 'Favorites' ||
      categories.some((c) => c.toLowerCase() === cleanNew.toLowerCase())
    ) {
      return { categories, favorites };
    }

    const nextCategories = categories.map((c) => (c === oldLabel ? cleanNew : c));
    const nextFavorites = favorites.map((f) =>
      f.categoryLabel === oldLabel ? { ...f, categoryLabel: cleanNew } : f,
    );
    this.writeJson(KEYS.favoriteCategories, nextCategories);
    this.writeJson(KEYS.favorites, nextFavorites);
    return { categories: nextCategories, favorites: nextFavorites };
  }

  deleteFavoriteCategory(categoryLabel: string): {
    categories: string[];
    favorites: SavedFavorite[];
  } {
    const categories = this.getFavoriteCategories();
    const favorites = this.getFavorites();
    if (categoryLabel === 'Favorites') {
      return { categories, favorites };
    }

    const nextCategories = categories.filter((c) => c !== categoryLabel);
    const nextFavorites = favorites.map((f) =>
      f.categoryLabel === categoryLabel ? { ...f, categoryLabel: 'Favorites' } : f,
    );
    this.writeJson(KEYS.favoriteCategories, nextCategories);
    this.writeJson(KEYS.favorites, nextFavorites);
    return { categories: nextCategories, favorites: nextFavorites };
  }

  getCustomListings(): Listing[] {
    return this.readJson<Listing[]>(KEYS.customListings, []);
  }

  addListings(candidates: Listing[], existingMasterListings: Listing[] = []): ImportListingsResult {
    const currentCustom = this.getCustomListings();
    const combinedExisting = [...existingMasterListings, ...currentCustom];

    const added: Listing[] = [];
    const duplicates: Listing[] = [];

    for (const candidate of candidates) {
      if (isDuplicateListing(candidate, [...combinedExisting, ...added])) {
        duplicates.push(candidate);
      } else {
        added.push(candidate);
      }
    }

    const updatedCustom = [...added, ...currentCustom];
    this.writeJson(KEYS.customListings, updatedCustom);

    return {
      added,
      duplicates,
      totalCustomCount: updatedCustom.length,
    };
  }

  updateCustomListing(listing: Listing): Listing[] {
    const current = this.getCustomListings();
    const exists = current.some((item) => item.id === listing.id);
    const updatedItem: Listing = {
      ...listing,
      updated_at: new Date().toISOString(),
    };
    const next = exists
      ? current.map((item) => (item.id === listing.id ? updatedItem : item))
      : [updatedItem, ...current];
    this.writeJson(KEYS.customListings, next);
    return next;
  }

  deleteCustomListing(listingId: string): Listing[] {
    const next = this.getCustomListings().filter((item) => item.id !== listingId);
    this.writeJson(KEYS.customListings, next);
    return next;
  }

  getActivatedStateCodes(): string[] {
    return this.readJson<string[]>(KEYS.activatedStates, []);
  }

  toggleStateActivation(stateCode: string): string[] {
    const upper = stateCode.toUpperCase();
    const current = this.getActivatedStateCodes();
    const next = current.includes(upper)
      ? current.filter((c) => c !== upper)
      : [...current, upper];
    this.writeJson(KEYS.activatedStates, next);
    return next;
  }

  getReviews(listingId?: string): Review[] {
    const all = this.readJson<Review[]>(KEYS.reviews, []);
    if (!listingId) return all;
    return all.filter((r) => r.listing_id === listingId);
  }

  addReview(input: {
    listing_id: string;
    user_id?: string;
    author_name: string;
    author_avatar?: string;
    rating: number;
    comment: string;
  }): {
    review: Review;
    pointsSummary: UserPointsSummary;
  } {
    const all = this.getReviews();
    const review: Review = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      listing_id: input.listing_id,
      user_id: input.user_id,
      author_name: input.author_name.trim() || 'Community Member',
      author_avatar: input.author_avatar,
      rating: Math.min(5, Math.max(1, input.rating)),
      comment: input.comment.trim(),
      helpful_count: 0,
      created_at: new Date().toISOString(),
    };
    this.writeJson(KEYS.reviews, [review, ...all]);
    const pointsSummary = this.recordPoints('review', review.id);
    return { review, pointsSummary };
  }

  getVotedReviewIds(): string[] {
    return this.readJson<string[]>(KEYS.votedReviews, []);
  }

  voteReviewHelpful(reviewId: string): {
    review: Review | null;
    alreadyVoted: boolean;
    pointsSummary: UserPointsSummary;
  } {
    const voted = this.getVotedReviewIds();
    if (voted.includes(reviewId)) {
      const existing = this.getReviews().find((r) => r.id === reviewId) ?? null;
      return {
        review: existing,
        alreadyVoted: true,
        pointsSummary: this.getPointsSummary(),
      };
    }

    const all = this.getReviews();
    let updatedReview: Review | null = null;
    const nextReviews = all.map((r) => {
      if (r.id === reviewId) {
        updatedReview = { ...r, helpful_count: r.helpful_count + 1 };
        return updatedReview;
      }
      return r;
    });

    this.writeJson(KEYS.reviews, nextReviews);
    this.writeJson(KEYS.votedReviews, [...voted, reviewId]);
    const pointsSummary = this.recordPoints('helpful_vote', reviewId);

    return {
      review: updatedReview,
      alreadyVoted: false,
      pointsSummary,
    };
  }

  getSuggestedEdits(listingId?: string): SuggestedEdit[] {
    const all = this.readJson<SuggestedEdit[]>(KEYS.edits, []);
    if (!listingId) return all;
    return all.filter((e) => e.listing_id === listingId);
  }

  addSuggestedEdit(input: {
    listing_id: string;
    listing_name: string;
    field: string;
    suggested_value: string;
    reason: string;
    source_url: string | null;
  }): {
    edit: SuggestedEdit;
    pointsSummary: UserPointsSummary;
  } {
    const all = this.getSuggestedEdits();
    const edit: SuggestedEdit = {
      id: `edit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      listing_id: input.listing_id,
      listing_name: input.listing_name,
      field: input.field,
      suggested_value: input.suggested_value.trim(),
      reason: input.reason.trim(),
      source_url: input.source_url?.trim() || null,
      created_at: new Date().toISOString(),
      status: 'pending',
    };
    this.writeJson(KEYS.edits, [edit, ...all]);
    const pointsSummary = this.recordPoints('suggest_edit', edit.id);
    return { edit, pointsSummary };
  }

  updateSuggestedEditStatus(editId: string, status: 'pending' | 'applied'): SuggestedEdit[] {
    const next = this.getSuggestedEdits().map((e) => (e.id === editId ? { ...e, status } : e));
    this.writeJson(KEYS.edits, next);
    return next;
  }

  getStateRequests(): StateDataRequest[] {
    return this.readJson<StateDataRequest[]>(KEYS.stateRequests, []);
  }

  addStateRequest(input: {
    state_code: string;
    state_name: string;
    city?: string;
    categories: string[];
    note: string;
  }): StateDataRequest {
    const all = this.getStateRequests();
    const request: StateDataRequest = {
      id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      state_code: input.state_code.toUpperCase(),
      state_name: input.state_name,
      city: input.city?.trim() || undefined,
      categories: input.categories,
      note: input.note.trim(),
      created_at: new Date().toISOString(),
    };
    this.writeJson(KEYS.stateRequests, [request, ...all]);
    return request;
  }

  getPointEvents(): PointEvent[] {
    return this.readJson<PointEvent[]>(KEYS.pointEvents, []);
  }

  getPointsSummary(): UserPointsSummary {
    return computeUserPointsSummary(this.getPointEvents());
  }

  getAiTrainingConfig(): AiTrainingConfig {
    const stored = this.readJson<AiTrainingConfig | null>(KEYS.aiTraining, null);
    if (stored && Array.isArray(stored.synonyms) && stored.weights) {
      return stored;
    }
    return DEFAULT_AI_TRAINING_CONFIG;
  }

  saveAiTrainingConfig(config: AiTrainingConfig): AiTrainingConfig {
    const updated: AiTrainingConfig = {
      ...config,
      updatedAt: new Date().toISOString(),
    };
    this.writeJson(KEYS.aiTraining, updated);
    return updated;
  }

  addSynonymRule(input: {
    trigger: string;
    canonical: string;
    expandedTerms: string[];
  }): AiTrainingConfig {
    const current = this.getAiTrainingConfig();
    const trigger = input.trigger.trim().toLowerCase();
    const expanded = Array.from(
      new Set(input.expandedTerms.map((t) => t.trim().toLowerCase()).filter(Boolean)),
    );
    if (!trigger || expanded.length === 0) return current;

    const rule: CustomSynonymRule = {
      id: `syn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      trigger,
      canonical: input.canonical.trim() || trigger,
      expandedTerms: expanded,
      enabled: true,
      createdAt: new Date().toISOString(),
    };

    const filtered = current.synonyms.filter((s) => s.trigger !== trigger);
    return this.saveAiTrainingConfig({
      ...current,
      synonyms: [rule, ...filtered],
    });
  }

  toggleSynonymRule(ruleId: string): AiTrainingConfig {
    const current = this.getAiTrainingConfig();
    return this.saveAiTrainingConfig({
      ...current,
      synonyms: current.synonyms.map((s) => (s.id === ruleId ? { ...s, enabled: !s.enabled } : s)),
    });
  }

  deleteSynonymRule(ruleId: string): AiTrainingConfig {
    const current = this.getAiTrainingConfig();
    return this.saveAiTrainingConfig({
      ...current,
      synonyms: current.synonyms.filter((s) => s.id !== ruleId),
    });
  }

  getCustomSynonyms(): CustomSynonymRule[] {
    return this.getAiTrainingConfig().synonyms;
  }
}

export const defaultRepository = new LocalStorageRepository();
