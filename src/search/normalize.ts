export interface AliasMapping {
  canonical: string;
  expandedTerms: string[];
}

export const CITY_ALIAS_MAP: Record<string, AliasMapping> = {
  nyc: {
    canonical: 'New York',
    expandedTerms: ['new york', 'queens', 'brooklyn', 'manhattan', 'bronx', 'elmhurst', 'woodside', 'jackson heights', 'flushing'],
  },
  'new york city': {
    canonical: 'New York',
    expandedTerms: ['new york', 'queens', 'brooklyn', 'manhattan', 'elmhurst', 'woodside'],
  },
  manhattan: {
    canonical: 'New York',
    expandedTerms: ['new york', 'manhattan', 'broadway'],
  },
  bk: {
    canonical: 'Brooklyn',
    expandedTerms: ['brooklyn', 'sunset park'],
  },
  qns: {
    canonical: 'Queens',
    expandedTerms: ['queens', 'elmhurst', 'woodside', 'jackson heights', 'flushing'],
  },
  queens: {
    canonical: 'Queens',
    expandedTerms: ['queens', 'elmhurst', 'woodside', 'jackson heights', 'flushing'],
  },
  elmhurst: {
    canonical: 'Elmhurst, Queens',
    expandedTerms: ['elmhurst', 'queens'],
  },
  woodside: {
    canonical: 'Woodside, Queens',
    expandedTerms: ['woodside', 'queens'],
  },
  'jackson heights': {
    canonical: 'Jackson Heights, Queens',
    expandedTerms: ['jackson heights', 'queens'],
  },
  buf: {
    canonical: 'Buffalo',
    expandedTerms: ['buffalo', 'grant st'],
  },
  la: {
    canonical: 'Los Angeles',
    expandedTerms: ['los angeles'],
  },
  dfw: {
    canonical: 'Dallas-Fort Worth',
    expandedTerms: ['dallas', 'fort worth', 'dallas-fort worth'],
  },
  sf: {
    canonical: 'San Francisco',
    expandedTerms: ['san francisco', 'daly city'],
  },
  philly: {
    canonical: 'Philadelphia',
    expandedTerms: ['philadelphia'],
  },
};

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

import type { CustomSynonymRule } from '../types/aiTraining';

export function resolveCityAliases(
  query: string,
  customSynonyms: CustomSynonymRule[] = [],
): {
  normalizedHint: string | null;
  expandedTerms: string[];
  tokens: string[];
  hasCityAlias: boolean;
} {
  const clean = normalizeText(query);
  if (!clean) {
    return { normalizedHint: null, expandedTerms: [], tokens: [], hasCityAlias: false };
  }

  const customMap: Record<string, AliasMapping> = {};
  for (const rule of customSynonyms) {
    if (!rule.enabled) continue;
    const key = normalizeText(rule.trigger);
    if (key) {
      customMap[key] = {
        canonical: rule.canonical,
        expandedTerms: rule.expandedTerms.map(normalizeText).filter(Boolean),
      };
    }
  }

  const combinedMap = { ...CITY_ALIAS_MAP, ...customMap };
  const directCityAlias = CITY_ALIAS_MAP[clean];
  const directMatch = combinedMap[clean];
  if (directMatch) {
    return {
      normalizedHint: directMatch.canonical,
      expandedTerms: directMatch.expandedTerms,
      tokens: clean.split(' '),
      hasCityAlias: Boolean(directCityAlias) && !customMap[clean],
    };
  }

  const rawTokens = clean.split(' ').filter(Boolean);
  const expandedSet = new Set<string>(rawTokens);
  let hint: string | null = null;
  let foundCityAlias = false;

  for (const token of rawTokens) {
    const match = combinedMap[token];
    if (match) {
      hint = match.canonical;
      if (CITY_ALIAS_MAP[token] && !customMap[token]) {
        foundCityAlias = true;
      }
      for (const term of match.expandedTerms) {
        expandedSet.add(term);
      }
    }
  }

  return {
    normalizedHint: hint,
    expandedTerms: Array.from(expandedSet),
    tokens: rawTokens,
    hasCityAlias: foundCityAlias,
  };
}
