import { CATEGORIES, getCategoryMeta } from '../data/categories';
import type { Listing } from '../types/listing';
import { normalizeText } from './normalize';

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost,
      );
    }
    for (let j = 0; j <= b.length; j++) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

export function fuzzyTokenScore(token: string, candidateWords: string[]): number {
  if (!token) return 0;
  let best = 0;

  for (const word of candidateWords) {
    if (!word) continue;
    if (word === token) return 1.0;
    if (word.startsWith(token)) {
      best = Math.max(best, 0.88);
      continue;
    }
    if (word.includes(token) && token.length >= 3) {
      best = Math.max(best, 0.72);
      continue;
    }

    if (token.length >= 4 && word.length >= 4 && Math.abs(word.length - token.length) <= 2) {
      const dist = levenshtein(token, word);
      const maxLen = Math.max(token.length, word.length);
      if (dist <= 2 && dist / maxLen <= 0.4) {
        const sim = 1 - dist / maxLen;
        best = Math.max(best, sim * 0.75);
      }
    }
  }

  return best;
}

export function computeListingQueryMatch(
  listing: Listing,
  rawQuery: string,
  tokens: string[],
  expandedTerms: string[],
  hasCityAlias = false,
): number {
  const query = normalizeText(rawQuery);
  if (!query) return 1;

  const cat = getCategoryMeta(listing.category);
  const nameEn = normalizeText(listing.name_en);
  const nameMm = normalizeText(listing.name_mm ?? '');
  const city = normalizeText(listing.city);
  const state = normalizeText(listing.state);
  const address = normalizeText(listing.address ?? '');
  const catLabel = normalizeText(cat ? `${cat.id} ${cat.name_en} ${cat.name_mm}` : listing.category);
  const catKeywords = normalizeText(cat ? cat.keywords.join(' ') : '');
  const tagsText = normalizeText(listing.tags.join(' '));

  let score = 0;

  // Direct phrase matches
  if (nameEn.includes(query)) score += 65;
  if (nameMm && nameMm.includes(query)) score += 65;
  if (city.includes(query) || address.includes(query)) score += 45;
  if (tagsText.includes(query)) score += 42;
  if (catLabel.includes(query)) score += 30;
  else if (catKeywords.includes(query)) score += 18;

  // City alias & Admin-trained synonym expansion match
  for (const aliasTerm of expandedTerms) {
    if (city.includes(aliasTerm) || address.includes(aliasTerm)) {
      score += 34;
    } else if (nameEn.includes(aliasTerm) || (nameMm && nameMm.includes(aliasTerm))) {
      score += 38;
    } else if (tagsText.includes(aliasTerm) || catLabel.includes(aliasTerm)) {
      score += 30;
    } else if (!hasCityAlias && state === aliasTerm) {
      score += 24;
    }
  }

  if (hasCityAlias && tokens.length === 1) {
    return score >= 30 ? score : 0;
  }

  // Token-by-token fuzzy match
  const fieldWords = {
    name: `${nameEn} ${nameMm}`.split(/[\s,/-]+/).filter(Boolean),
    location: `${city} ${state} ${address}`.split(/[\s,/-]+/).filter(Boolean),
    tags: tagsText.split(/[\s,/-]+/).filter(Boolean),
    category: `${catLabel} ${catKeywords}`.split(/[\s,/-]+/).filter(Boolean),
  };

  let matchedTokens = 0;
  for (const token of tokens) {
    const nameSim = fuzzyTokenScore(token, fieldWords.name);
    const locSim = fuzzyTokenScore(token, fieldWords.location);
    const tagSim = fuzzyTokenScore(token, fieldWords.tags);
    const catSim = fuzzyTokenScore(token, fieldWords.category);

    const bestForToken = Math.max(nameSim * 35, locSim * 28, tagSim * 28, catSim * 18);
    if (bestForToken >= 16) {
      matchedTokens += 1;
      score += bestForToken;
    }
  }

  // Require at least one meaningful signal if phrase didn't hit
  if (score < 16 && matchedTokens === 0) {
    return 0;
  }

  return score;
}

export function buildSuggestionVocabulary(listings: Listing[]): string[] {
  const vocab = new Set<string>();

  for (const cat of CATEGORIES) {
    vocab.add(cat.short_en.toLowerCase());
    for (const kw of cat.keywords) {
      vocab.add(kw.toLowerCase());
    }
  }

  for (const item of listings) {
    if (item.city) vocab.add(item.city.toLowerCase());
    for (const tag of item.tags) {
      vocab.add(tag.toLowerCase());
    }
    const cleanNameWords = normalizeText(item.name_en)
      .replace(/\(sample\)/g, '')
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    for (const w of cleanNameWords) {
      vocab.add(w);
    }
  }

  return Array.from(vocab);
}

export function getDidYouMeanSuggestions(
  rawQuery: string,
  listings: Listing[],
  limit = 3,
): string[] {
  const query = normalizeText(rawQuery);
  if (query.length < 3) return [];

  const vocab = buildSuggestionVocabulary(listings);
  const scored: Array<{ term: string; dist: number; sim: number }> = [];

  for (const term of vocab) {
    if (term === query) continue;
    if (Math.abs(term.length - query.length) > 3) continue;

    const dist = levenshtein(query, term);
    const maxLen = Math.max(query.length, term.length);
    const sim = 1 - dist / maxLen;

    if (dist <= 2 || sim >= 0.65) {
      scored.push({ term, dist, sim });
    }
  }

  scored.sort((a, b) => a.dist - b.dist || b.sim - a.sim);
  return scored.slice(0, limit).map((s) => s.term);
}
