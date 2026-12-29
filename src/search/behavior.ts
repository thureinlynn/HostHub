import type { CategoryId, Listing } from '../types/listing';
import { getCategoryMeta } from '../data/categories';

export interface BehaviorQueryEntry {
  query: string;
  count: number;
  lastAt: number;
}

export interface UserBehaviorProfile {
  version: 1;
  recentQueries: BehaviorQueryEntry[];
  categoryWeights: Record<string, number>;
  stateWeights: Record<string, number>;
  cityWeights: Record<string, number>;
  viewedListingIds: Record<string, { count: number; lastAt: number }>;
  feedbackByTerm: Record<string, number>;
  totalSearches: number;
  totalViews: number;
  totalSaves: number;
  helpfulVotes: number;
  unhelpfulVotes: number;
  updatedAt: number;
}

export interface BehaviorSummary {
  preferredStates: string[];
  topCategories: string[];
  topCities: string[];
  recentTopics: string[];
  totalInteractions: number;
}

export const BEHAVIOR_STORAGE_KEY = 'hosthub_rag_behavior_v1';
const DECAY_HALF_LIFE_MS = 1000 * 60 * 60 * 24 * 14; // 14-day soft decay

export function createEmptyBehaviorProfile(now = Date.now()): UserBehaviorProfile {
  return {
    version: 1,
    recentQueries: [],
    categoryWeights: {},
    stateWeights: {},
    cityWeights: {},
    viewedListingIds: {},
    feedbackByTerm: {},
    totalSearches: 0,
    totalViews: 0,
    totalSaves: 0,
    helpfulVotes: 0,
    unhelpfulVotes: 0,
    updatedAt: now,
  };
}

function clampWeight(value: number, max = 30): number {
  return Math.max(-max, Math.min(max, Math.round(value * 100) / 100));
}

function decayMap(map: Record<string, number>, factor: number): Record<string, number> {
  const next: Record<string, number> = {};
  for (const [k, v] of Object.entries(map)) {
    const decayed = v * factor;
    if (Math.abs(decayed) >= 0.05) {
      next[k] = Math.round(decayed * 100) / 100;
    }
  }
  return next;
}

function applyDecayIfNeeded(profile: UserBehaviorProfile, now: number): UserBehaviorProfile {
  const elapsed = Math.max(0, now - (profile.updatedAt || now));
  if (elapsed < 1000 * 60 * 60 * 6) {
    return profile;
  }
  const factor = Math.pow(0.5, elapsed / DECAY_HALF_LIFE_MS);
  return {
    ...profile,
    categoryWeights: decayMap(profile.categoryWeights, factor),
    stateWeights: decayMap(profile.stateWeights, factor),
    cityWeights: decayMap(profile.cityWeights, factor),
    feedbackByTerm: decayMap(profile.feedbackByTerm, factor),
    updatedAt: now,
  };
}

export function loadBehaviorProfile(): UserBehaviorProfile {
  if (typeof window === 'undefined') return createEmptyBehaviorProfile();
  try {
    const raw = window.localStorage.getItem(BEHAVIOR_STORAGE_KEY);
    if (!raw) return createEmptyBehaviorProfile();
    const parsed = JSON.parse(raw) as Partial<UserBehaviorProfile>;
    if (!parsed || typeof parsed !== 'object') return createEmptyBehaviorProfile();
    return {
      ...createEmptyBehaviorProfile(),
      ...parsed,
      version: 1,
      recentQueries: Array.isArray(parsed.recentQueries) ? parsed.recentQueries.slice(0, 25) : [],
      categoryWeights:
        parsed.categoryWeights && typeof parsed.categoryWeights === 'object'
          ? parsed.categoryWeights
          : {},
      stateWeights:
        parsed.stateWeights && typeof parsed.stateWeights === 'object' ? parsed.stateWeights : {},
      cityWeights:
        parsed.cityWeights && typeof parsed.cityWeights === 'object' ? parsed.cityWeights : {},
      viewedListingIds:
        parsed.viewedListingIds && typeof parsed.viewedListingIds === 'object'
          ? parsed.viewedListingIds
          : {},
      feedbackByTerm:
        parsed.feedbackByTerm && typeof parsed.feedbackByTerm === 'object'
          ? parsed.feedbackByTerm
          : {},
    };
  } catch {
    return createEmptyBehaviorProfile();
  }
}

export function saveBehaviorProfile(profile: UserBehaviorProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BEHAVIOR_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or blocked iframe storage errors
  }
}

export function recordSearchBehavior(
  profile: UserBehaviorProfile,
  params: { query: string; state?: string; category?: CategoryId | 'all' },
  now = Date.now(),
): UserBehaviorProfile {
  const base = applyDecayIfNeeded(profile, now);
  const trimmed = params.query.trim();
  const nextQueries = [...base.recentQueries];

  if (trimmed.length >= 2) {
    const key = trimmed.toLowerCase();
    const idx = nextQueries.findIndex((entry) => entry.query.toLowerCase() === key);
    if (idx !== -1) {
      const existing = nextQueries[idx];
      nextQueries.splice(idx, 1);
      nextQueries.unshift({ query: trimmed, count: existing.count + 1, lastAt: now });
    } else {
      nextQueries.unshift({ query: trimmed, count: 1, lastAt: now });
    }
  }

  const nextStateWeights = { ...base.stateWeights };
  if (params.state && params.state.toUpperCase() !== 'ALL') {
    const st = params.state.toUpperCase();
    nextStateWeights[st] = clampWeight((nextStateWeights[st] ?? 0) + 1.2);
  }

  const nextCategoryWeights = { ...base.categoryWeights };
  if (params.category && params.category !== 'all') {
    nextCategoryWeights[params.category] = clampWeight(
      (nextCategoryWeights[params.category] ?? 0) + 1.1,
    );
  }

  return {
    ...base,
    recentQueries: nextQueries.slice(0, 25),
    stateWeights: nextStateWeights,
    categoryWeights: nextCategoryWeights,
    totalSearches: base.totalSearches + 1,
    updatedAt: now,
  };
}

export function recordStateBehavior(
  profile: UserBehaviorProfile,
  stateCode: string,
  now = Date.now(),
): UserBehaviorProfile {
  const upper = stateCode.trim().toUpperCase();
  if (!upper || upper === 'ALL') return profile;
  const base = applyDecayIfNeeded(profile, now);
  return {
    ...base,
    stateWeights: {
      ...base.stateWeights,
      [upper]: clampWeight((base.stateWeights[upper] ?? 0) + 1.5),
    },
    updatedAt: now,
  };
}

export function recordCategoryBehavior(
  profile: UserBehaviorProfile,
  category: CategoryId | 'all',
  now = Date.now(),
): UserBehaviorProfile {
  if (!category || category === 'all') return profile;
  const base = applyDecayIfNeeded(profile, now);
  return {
    ...base,
    categoryWeights: {
      ...base.categoryWeights,
      [category]: clampWeight((base.categoryWeights[category] ?? 0) + 1.6),
    },
    updatedAt: now,
  };
}

export function recordListingViewBehavior(
  profile: UserBehaviorProfile,
  listing: Pick<Listing, 'id' | 'category' | 'state' | 'city'>,
  now = Date.now(),
): UserBehaviorProfile {
  const base = applyDecayIfNeeded(profile, now);
  const st = listing.state.toUpperCase();
  const cityKey = listing.city.trim().toLowerCase();
  const prevView = base.viewedListingIds[listing.id];

  const nextViewed: Record<string, { count: number; lastAt: number }> = {
    ...base.viewedListingIds,
    [listing.id]: {
      count: (prevView?.count ?? 0) + 1,
      lastAt: now,
    },
  };

  // Cap viewed map at 35 most recent listings
  const entries = Object.entries(nextViewed);
  if (entries.length > 35) {
    entries.sort((a, b) => b[1].lastAt - a[1].lastAt);
    const trimmedViewed: Record<string, { count: number; lastAt: number }> = {};
    for (const [id, info] of entries.slice(0, 35)) {
      trimmedViewed[id] = info;
    }
    return {
      ...base,
      viewedListingIds: trimmedViewed,
      categoryWeights: {
        ...base.categoryWeights,
        [listing.category]: clampWeight((base.categoryWeights[listing.category] ?? 0) + 2),
      },
      stateWeights: {
        ...base.stateWeights,
        [st]: clampWeight((base.stateWeights[st] ?? 0) + 1.2),
      },
      cityWeights: cityKey
        ? { ...base.cityWeights, [cityKey]: clampWeight((base.cityWeights[cityKey] ?? 0) + 1.2) }
        : base.cityWeights,
      totalViews: base.totalViews + 1,
      updatedAt: now,
    };
  }

  return {
    ...base,
    viewedListingIds: nextViewed,
    categoryWeights: {
      ...base.categoryWeights,
      [listing.category]: clampWeight((base.categoryWeights[listing.category] ?? 0) + 2),
    },
    stateWeights: {
      ...base.stateWeights,
      [st]: clampWeight((base.stateWeights[st] ?? 0) + 1.2),
    },
    cityWeights: cityKey
      ? { ...base.cityWeights, [cityKey]: clampWeight((base.cityWeights[cityKey] ?? 0) + 1.2) }
      : base.cityWeights,
    totalViews: base.totalViews + 1,
    updatedAt: now,
  };
}

export function recordSaveBehavior(
  profile: UserBehaviorProfile,
  listing: Pick<Listing, 'category' | 'state' | 'city'>,
  now = Date.now(),
): UserBehaviorProfile {
  const base = applyDecayIfNeeded(profile, now);
  const st = listing.state.toUpperCase();
  const cityKey = listing.city.trim().toLowerCase();
  return {
    ...base,
    categoryWeights: {
      ...base.categoryWeights,
      [listing.category]: clampWeight((base.categoryWeights[listing.category] ?? 0) + 3.2),
    },
    stateWeights: {
      ...base.stateWeights,
      [st]: clampWeight((base.stateWeights[st] ?? 0) + 2),
    },
    cityWeights: cityKey
      ? { ...base.cityWeights, [cityKey]: clampWeight((base.cityWeights[cityKey] ?? 0) + 1.8) }
      : base.cityWeights,
    totalSaves: base.totalSaves + 1,
    updatedAt: now,
  };
}

export function recordAiFeedbackBehavior(
  profile: UserBehaviorProfile,
  params: { query: string; helpful: boolean; recommendedCategories?: string[] },
  now = Date.now(),
): UserBehaviorProfile {
  const base = applyDecayIfNeeded(profile, now);
  const delta = params.helpful ? 1.5 : -0.8;
  const keywords = params.query
    .toLowerCase()
    .replace(/[?!.,;:()[\]{}"]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 3);
  const nextFeedback = { ...base.feedbackByTerm };
  for (const kw of keywords.slice(0, 6)) {
    nextFeedback[kw] = clampWeight((nextFeedback[kw] ?? 0) + delta, 15);
  }
  const nextCatWeights = { ...base.categoryWeights };
  if (params.helpful && params.recommendedCategories) {
    for (const cat of params.recommendedCategories.slice(0, 4)) {
      nextCatWeights[cat] = clampWeight((nextCatWeights[cat] ?? 0) + 0.9);
    }
  }
  return {
    ...base,
    feedbackByTerm: nextFeedback,
    categoryWeights: nextCatWeights,
    helpfulVotes: base.helpfulVotes + (params.helpful ? 1 : 0),
    unhelpfulVotes: base.unhelpfulVotes + (params.helpful ? 0 : 1),
    updatedAt: now,
  };
}

/**
 * Returns a bounded behavioral affinity boost for a candidate listing so
 * RAG retrieval gently prioritizes categories, states, and cities the user
 * prefers without overriding explicit query relevance.
 */
export function getBehaviorBoost(
  profile: UserBehaviorProfile | undefined,
  listing: Pick<Listing, 'id' | 'category' | 'state' | 'city' | 'tags'>,
): number {
  if (!profile) return 0;
  let boost = 0;
  const catW = profile.categoryWeights[listing.category] ?? 0;
  const stateW = profile.stateWeights[listing.state.toUpperCase()] ?? 0;
  const cityW = profile.cityWeights[listing.city.trim().toLowerCase()] ?? 0;
  const viewInfo = profile.viewedListingIds[listing.id];

  boost += Math.min(18, catW * 2.2);
  boost += Math.min(12, stateW * 1.8);
  boost += Math.min(10, cityW * 2.0);
  if (viewInfo) {
    boost += Math.min(6, viewInfo.count * 1.5);
  }

  for (const tag of listing.tags.slice(0, 6)) {
    const termW = profile.feedbackByTerm[tag.toLowerCase()];
    if (termW) {
      boost += Math.max(-4, Math.min(6, termW * 0.8));
    }
  }

  return Math.round(Math.max(-4, Math.min(36, boost)) * 10) / 10;
}

function topKeys(map: Record<string, number>, count: number): string[] {
  return Object.entries(map)
    .filter(([, score]) => score > 0.25)
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([key]) => key);
}

export function buildBehaviorSummary(profile: UserBehaviorProfile | undefined): BehaviorSummary {
  if (!profile) {
    return {
      preferredStates: [],
      topCategories: [],
      topCities: [],
      recentTopics: [],
      totalInteractions: 0,
    };
  }
  return {
    preferredStates: topKeys(profile.stateWeights, 3),
    topCategories: topKeys(profile.categoryWeights, 3),
    topCities: topKeys(profile.cityWeights, 3),
    recentTopics: profile.recentQueries.slice(0, 5).map((q) => q.query),
    totalInteractions: profile.totalSearches + profile.totalViews + profile.totalSaves,
  };
}

export function buildPersonalizedStarterPrompts(
  profile: UserBehaviorProfile | undefined,
  language: 'en' | 'mm',
): Array<{ en: string; mm: string }> {
  const defaults: Array<{ en: string; mm: string }> = [
    {
      en: 'Where can I get mohinga in Queens?',
      mm: 'Queens မှာ မုန့်ဟင်းခါး ဘယ်ဆိုင်မှာ ရနိုင်မလဲ?',
    },
    {
      en: 'TPS immigration lawyer in NYC',
      mm: 'NYC မှာ မြန်မာ TPS ရှေ့နေ ရှာပေးပါ',
    },
    {
      en: 'Burmese doctor near Elmhurst',
      mm: 'Elmhurst နားက မြန်မာဆရာဝန် ဘယ်သူရှိလဲ?',
    },
    {
      en: 'How do I add my business page?',
      mm: 'ကိုယ့်လုပ်ငန်းစာမျက်နှာ ဘယ်လိုထည့်ရမလဲ?',
    },
  ];

  if (!profile) return defaults;
  const summary = buildBehaviorSummary(profile);
  const personalized: Array<{ en: string; mm: string }> = [];

  if (summary.topCategories.length > 0 && summary.preferredStates.length > 0) {
    const catMeta = getCategoryMeta(summary.topCategories[0] as CategoryId);
    const st = summary.preferredStates[0];
    if (catMeta) {
      personalized.push({
        en: `Best ${catMeta.short_en.toLowerCase()} services in ${st}`,
        mm: `${st} ပြည်နယ်ထဲက ${catMeta.name_mm} ဝန်ဆောင်မှုများ`,
      });
    }
  }

  if (summary.preferredStates.length > 0) {
    const st = summary.preferredStates[0];
    personalized.push({
      en: `Top rated Burmese places in ${st}`,
      mm: `${st} မှာ လူကြိုက်အများဆုံး မြန်မာဆိုင်များ`,
    });
  }

  const seen = new Set(personalized.map((p) => (language === 'mm' ? p.mm : p.en).toLowerCase()));
  for (const item of defaults) {
    const key = (language === 'mm' ? item.mm : item.en).toLowerCase();
    if (!seen.has(key) && personalized.length < 4) {
      personalized.push(item);
      seen.add(key);
    }
  }
  return personalized.slice(0, 4);
}
