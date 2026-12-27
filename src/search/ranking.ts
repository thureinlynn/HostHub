import type { RankingWeightsConfig } from '../types/aiTraining';
import type { Listing, SortOption } from '../types/listing';

export interface ScoredListing {
  listing: Listing;
  matchScore: number;
  weightedScore: number;
  combinedRelevance: number;
}

export function computeWeightedScore(
  listing: Listing,
  nowMs: number = Date.now(),
  customWeights?: RankingWeightsConfig,
): number {
  const rWeight = customWeights?.ratingWeight ?? 14;
  const revWeight = customWeights?.reviewCountWeight ?? 24;
  const verBonus = customWeights?.verifiedBonus ?? 28;
  const recScale = customWeights ? customWeights.recencyBonus / 8 : 1;

  const ratingScore = (listing.avg_rating || 0) * rWeight;
  const reviewVolumeScore = Math.log10((listing.review_count || 0) + 1) * revWeight;
  const verifiedBonus = listing.verified ? verBonus : 0;
  const basePoints = (listing.base_points || 0) * 0.6;

  let recencyBonus = 0;
  if (listing.updated_at) {
    const updatedMs = Date.parse(listing.updated_at);
    if (Number.isFinite(updatedMs)) {
      const ageDays = Math.max(0, (nowMs - updatedMs) / (1000 * 60 * 60 * 24));
      if (ageDays <= 30) recencyBonus = 12 * recScale;
      else if (ageDays <= 90) recencyBonus = 6 * recScale;
      else if (ageDays <= 180) recencyBonus = 2 * recScale;
    }
  }

  return Number(
    (ratingScore + reviewVolumeScore + verifiedBonus + basePoints + recencyBonus).toFixed(2),
  );
}

export function sortScoredListings(
  items: ScoredListing[],
  sort: SortOption,
): ScoredListing[] {
  const copy = [...items];

  copy.sort((a, b) => {
    switch (sort) {
      case 'highest-points':
        return (
          b.listing.base_points - a.listing.base_points ||
          b.weightedScore - a.weightedScore
        );
      case 'most-reviewed':
        return (
          b.listing.review_count - a.listing.review_count ||
          b.listing.avg_rating - a.listing.avg_rating
        );
      case 'highest-rated':
        return (
          b.listing.avg_rating - a.listing.avg_rating ||
          b.listing.review_count - a.listing.review_count
        );
      case 'relevance':
      default:
        return (
          b.combinedRelevance - a.combinedRelevance ||
          b.weightedScore - a.weightedScore
        );
    }
  });

  return copy;
}

export function getSimilarListings(
  target: Listing,
  allListings: Listing[],
  limit = 3,
): Listing[] {
  const targetTags = new Set(target.tags.map((t) => t.toLowerCase()));

  const scored = allListings
    .filter((item) => item.id !== target.id)
    .map((item) => {
      let similarity = 0;
      if (item.category === target.category) similarity += 45;
      if (item.city.toLowerCase() === target.city.toLowerCase()) similarity += 22;
      for (const tag of item.tags) {
        if (targetTags.has(tag.toLowerCase())) {
          similarity += 10;
        }
      }
      const quality = computeWeightedScore(item) * 0.25;
      return { item, score: similarity + quality };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((s) => s.item);
}
