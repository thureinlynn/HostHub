import type { AiTrainingConfig, CustomSynonymRule } from '../types/aiTraining';
import type { SavedFavorite } from '../types/auth';
import type { PointEvent, Review, SuggestedEdit, UserPointsSummary } from '../types/community';
import type { Listing } from '../types/listing';
import type { StateDataRequest } from '../types/state';

export interface ImportListingsResult {
  added: Listing[];
  duplicates: Listing[];
  totalCustomCount: number;
}

export interface HostHubRepository {
  getSavedIds(): string[];
  toggleSavedId(listingId: string): { savedIds: string[]; isSaved: boolean };

  getFavorites(): SavedFavorite[];
  saveFavorite(listingId: string, categoryLabel: string, note?: string): SavedFavorite[];
  updateFavoriteNote(listingId: string, note: string): SavedFavorite[];
  removeFavorite(listingId: string): SavedFavorite[];
  getFavoriteCategories(): string[];
  addFavoriteCategory(categoryLabel: string): string[];
  renameFavoriteCategory(
    oldLabel: string,
    newLabel: string,
  ): { categories: string[]; favorites: SavedFavorite[] };
  deleteFavoriteCategory(
    categoryLabel: string,
  ): { categories: string[]; favorites: SavedFavorite[] };

  getCustomListings(): Listing[];
  addListings(candidates: Listing[], existingMasterListings?: Listing[]): ImportListingsResult;
  updateCustomListing(listing: Listing): Listing[];
  deleteCustomListing(listingId: string): Listing[];

  getActivatedStateCodes(): string[];
  toggleStateActivation(stateCode: string): string[];

  getReviews(listingId?: string): Review[];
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
  };
  voteReviewHelpful(reviewId: string): {
    review: Review | null;
    alreadyVoted: boolean;
    pointsSummary: UserPointsSummary;
  };
  getVotedReviewIds(): string[];

  getSuggestedEdits(listingId?: string): SuggestedEdit[];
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
  };
  updateSuggestedEditStatus(editId: string, status: 'pending' | 'applied'): SuggestedEdit[];

  getStateRequests(): StateDataRequest[];
  addStateRequest(input: {
    state_code: string;
    state_name: string;
    city?: string;
    categories: string[];
    note: string;
  }): StateDataRequest;

  getPointEvents(): PointEvent[];
  getPointsSummary(): UserPointsSummary;

  getAiTrainingConfig(): AiTrainingConfig;
  saveAiTrainingConfig(config: AiTrainingConfig): AiTrainingConfig;
  addSynonymRule(input: {
    trigger: string;
    canonical: string;
    expandedTerms: string[];
  }): AiTrainingConfig;
  toggleSynonymRule(ruleId: string): AiTrainingConfig;
  deleteSynonymRule(ruleId: string): AiTrainingConfig;
  getCustomSynonyms(): CustomSynonymRule[];
}
