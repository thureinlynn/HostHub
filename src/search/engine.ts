import type { AiTrainingConfig } from '../types/aiTraining';
import type { Listing, SearchFilters } from '../types/listing';
import { computeListingQueryMatch, getDidYouMeanSuggestions } from './fuzzy';
import { resolveCityAliases } from './normalize';
import { computeWeightedScore, sortScoredListings, type ScoredListing } from './ranking';
import { extractSearchConcepts } from './rag';

export interface SearchResultBundle {
  results: ScoredListing[];
  didYouMean: string[];
  normalizedCityLabel: string | null;
}

export function searchListings(
  listings: Listing[],
  filters: SearchFilters,
  savedIds: Set<string>,
  nowMs: number = Date.now(),
  aiTraining?: AiTrainingConfig,
): SearchResultBundle {
  const rawTrimmed = filters.query.trim();
  const { cleanedQuery } = extractSearchConcepts(rawTrimmed);
  const trimmedQuery = cleanedQuery || rawTrimmed;
  const { normalizedHint, expandedTerms, tokens, hasCityAlias } = resolveCityAliases(
    trimmedQuery,
    aiTraining?.synonyms ?? [],
  );

  const filtered: ScoredListing[] = [];

  for (const listing of listings) {
    if (
      filters.state &&
      filters.state.toUpperCase() !== 'ALL' &&
      listing.state.toUpperCase() !== filters.state.toUpperCase()
    ) {
      continue;
    }
    if (filters.category !== 'all' && listing.category !== filters.category) {
      continue;
    }
    if (filters.verifiedOnly && !listing.verified) {
      continue;
    }
    if (filters.savedOnly && !savedIds.has(listing.id)) {
      continue;
    }

    const matchScore = trimmedQuery
      ? computeListingQueryMatch(listing, trimmedQuery, tokens, expandedTerms, hasCityAlias)
      : 1;

    if (trimmedQuery && matchScore <= 0) {
      continue;
    }

    const weightedScore = computeWeightedScore(listing, nowMs, aiTraining?.weights);
    const combinedRelevance = trimmedQuery
      ? matchScore * 2 + weightedScore * 0.45
      : weightedScore;

    filtered.push({
      listing,
      matchScore,
      weightedScore,
      combinedRelevance,
    });
  }

  const sorted = sortScoredListings(filtered, filters.sort);

  const hasStrongDirectHit = sorted.some((s) => s.matchScore >= 30);
  const didYouMean =
    trimmedQuery && !normalizedHint && (sorted.length <= 1 || !hasStrongDirectHit)
      ? getDidYouMeanSuggestions(trimmedQuery, listings, 3)
      : [];

  return {
    results: sorted,
    didYouMean,
    normalizedCityLabel: normalizedHint,
  };
}
