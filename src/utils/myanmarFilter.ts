import type {
  CategoryId,
  CountryOption,
  MyanmarRelevanceReason,
  RawSearchResult,
  SearchHistoryItem,
  SearchResult,
} from '../types/search';

export const COUNTRY_OPTIONS: Array<{
  value: CountryOption;
  label: string;
  gl?: string;
  shortCode: string;
}> = [
  { value: 'Global', label: 'Global', shortCode: 'GL' },
  { value: 'United States', label: 'United States', gl: 'us', shortCode: 'US' },
  { value: 'Thailand', label: 'Thailand', gl: 'th', shortCode: 'TH' },
  { value: 'Singapore', label: 'Singapore', gl: 'sg', shortCode: 'SG' },
  { value: 'Japan', label: 'Japan', gl: 'jp', shortCode: 'JP' },
  { value: 'United Kingdom', label: 'United Kingdom', gl: 'gb', shortCode: 'UK' },
  { value: 'Australia', label: 'Australia', gl: 'au', shortCode: 'AU' },
  { value: 'South Korea', label: 'South Korea', gl: 'kr', shortCode: 'KR' },
];

export const CATEGORY_DEFINITIONS: Array<{
  id: CategoryId;
  label: string;
  smartQuery: Record<CountryOption, string>;
}> = [
  {
    id: 'all',
    label: 'All',
    smartQuery: {
      Global: 'Myanmar community services directory',
      'United States': 'Myanmar community resources legal health',
      Thailand: 'Myanmar community services Bangkok Chiang Mai',
      Singapore: 'Myanmar community services Peninsula Plaza',
      Japan: 'Myanmar community support Tokyo Takadanobaba',
      'United Kingdom': 'Myanmar community services London UK',
      Australia: 'Myanmar community support Melbourne Sydney',
      'South Korea': 'Myanmar community support Seoul Incheon',
    },
  },
  {
    id: 'lawyers',
    label: 'Lawyers / ရှေ့နေ',
    smartQuery: {
      Global: 'Burmese immigration lawyer asylum visa legal aid',
      'United States': 'immigration lawyer TPS asylum legal aid',
      Thailand: 'visa work permit lawyer Thailand Bangkok',
      Singapore: 'work pass legal aid immigration lawyer',
      Japan: 'visa immigration lawyer Tokyo administrative scrivener',
      'United Kingdom': 'immigration solicitor asylum visa UK',
      Australia: 'migration agent immigration lawyer visa',
      'South Korea': 'visa immigration lawyer legal counseling Korea',
    },
  },
  {
    id: 'doctors',
    label: 'Doctors / ဆရာဝန်',
    smartQuery: {
      Global: 'Burmese speaking doctor clinic healthcare',
      'United States': 'Burmese speaking doctor clinic primary care',
      Thailand: 'Burmese translator hospital doctor clinic Bangkok',
      Singapore: 'Burmese doctor clinic medical checkup Singapore',
      Japan: 'Burmese speaking doctor medical clinic Tokyo',
      'United Kingdom': 'Burmese GP doctor NHS healthcare guidance',
      Australia: 'Burmese speaking GP doctor medical clinic',
      'South Korea': 'Burmese medical interpreter clinic hospital',
    },
  },
  {
    id: 'housing',
    label: 'Housing / အိမ်ငှား',
    smartQuery: {
      Global: 'Myanmar room apartment rental housing',
      'United States': 'apartment room rental Burmese roommate',
      Thailand: 'Bangkok condo apartment rental',
      Singapore: 'HDB room rental Myanmar tenant Peninsula',
      Japan: 'apartment rental guarantor Tokyo Myanmar',
      'United Kingdom': 'flat room rental London Myanmar',
      Australia: 'share house apartment rental Melbourne Sydney',
      'South Korea': 'one room apartment housing Bupyeong Seoul',
    },
  },
  {
    id: 'jobs',
    label: 'Jobs / အလုပ်အကိုင်',
    smartQuery: {
      Global: 'Myanmar Burmese speaking jobs hiring careers',
      'United States': 'Burmese interpreter bilingual jobs hiring',
      Thailand: 'Burmese speaking jobs Bangkok Thailand',
      Singapore: 'Myanmar hiring jobs S Pass EP Singapore',
      Japan: 'Myanmar Tokutei Gino jobs Tokyo Japan',
      'United Kingdom': 'Burmese interpreter care hospitality jobs UK',
      Australia: 'Burmese bilingual community support jobs',
      'South Korea': 'Myanmar EPS E-9 factory manufacturing jobs',
    },
  },
  {
    id: 'food',
    label: 'Food / အစားအသောက်',
    smartQuery: {
      Global: 'Burmese restaurant mohinga grocery tea leaf salad',
      'United States': 'Burmese restaurant mohinga laphet grocery',
      Thailand: 'Myanmar restaurant mohinga Bangkok Mae Sot',
      Singapore: 'Burmese food Peninsula Plaza restaurant grocery',
      Japan: 'Burmese restaurant mohinga Takadanobaba Tokyo',
      'United Kingdom': 'Burmese restaurant London groceries',
      Australia: 'Burmese restaurant Melbourne Perth groceries',
      'South Korea': 'Myanmar restaurant grocery Bupyeong Seoul',
    },
  },
  {
    id: 'news',
    label: 'News / သတင်း',
    smartQuery: {
      Global: 'Myanmar breaking news diaspora policy updates',
      'United States': 'Myanmar US TPS immigration policy news',
      Thailand: 'Myanmar Thailand border visa policy news',
      Singapore: 'Myanmar community Singapore work pass news',
      Japan: 'Myanmar diaspora Japan visa news updates',
      'United Kingdom': 'Myanmar UK diaspora community news',
      Australia: 'Myanmar Australia visa humanitarian news',
      'South Korea': 'Myanmar community South Korea visa news',
    },
  },
];

const MYANMAR_UNICODE_RE = /[\u1000-\u109F\uAA60-\uAA7F\uA9E0-\uA9FF]/;
const MYANMAR_KEYWORDS = ['myanmar', 'burmese', 'burma', 'yangon', 'mandalay'] as const;

export function hasMyanmarUnicode(text: string): boolean {
  return MYANMAR_UNICODE_RE.test(text);
}

export function getCountryGlCode(country: CountryOption): string | undefined {
  return COUNTRY_OPTIONS.find((c) => c.value === country)?.gl;
}

export function buildEnhancedQuery(rawQuery: string, country: CountryOption): string {
  const trimmed = rawQuery.trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();
  const hasMyanmarContext =
    hasMyanmarUnicode(trimmed) ||
    /\b(myanmar|burmese|burma)\b/i.test(lower);

  const parts: string[] = [trimmed];
  if (!hasMyanmarContext) {
    parts.push('(Myanmar OR Burmese OR မြန်မာ)');
  } else if (!trimmed.includes('မြန်မာ')) {
    parts.push('(Myanmar OR Burmese OR မြန်မာ)');
  }

  if (country !== 'Global') {
    const alreadyHasCountry = lower.includes(country.toLowerCase());
    if (!alreadyHasCountry) {
      parts.push(`"${country}"`);
    }
  }

  return parts.join(' ');
}

export function evaluateMyanmarRelevance(item: RawSearchResult): {
  isRelevant: boolean;
  reason: MyanmarRelevanceReason;
  matchedTerms: string[];
} {
  const combined = `${item.title} ${item.snippet} ${item.link}`;
  const matchedSet = new Set<string>();

  const hasUnicode = hasMyanmarUnicode(combined);
  if (hasUnicode) {
    matchedSet.add('မြန်မာ Unicode');
  }

  const lower = combined.toLowerCase();
  for (const kw of MYANMAR_KEYWORDS) {
    if (lower.includes(kw)) {
      matchedSet.add(kw);
    }
  }

  if (hasUnicode) {
    return {
      isRelevant: true,
      reason: 'Myanmar Unicode',
      matchedTerms: Array.from(matchedSet),
    };
  }

  if (matchedSet.size > 0) {
    return {
      isRelevant: true,
      reason: 'Burmese Keyword Match',
      matchedTerms: Array.from(matchedSet),
    };
  }

  return {
    isRelevant: false,
    reason: 'Web Result',
    matchedTerms: [],
  };
}

export function parseDomainAndBreadcrumb(rawUrl: string): {
  domain: string;
  breadcrumbUrl: string;
} {
  try {
    const url = new URL(rawUrl);
    const domain = url.hostname.replace(/^www\./i, '');
    const pathSegments = url.pathname
      .split('/')
      .filter(Boolean)
      .slice(0, 3)
      .map((s) => decodeURIComponent(s));
    const breadcrumbUrl =
      pathSegments.length > 0 ? `${domain} › ${pathSegments.join(' › ')}` : domain;
    return { domain, breadcrumbUrl };
  } catch {
    return { domain: rawUrl, breadcrumbUrl: rawUrl };
  }
}

export function filterAndNormalizeResults(
  rawResults: RawSearchResult[],
  strictFilter: boolean,
): {
  results: SearchResult[];
  totalUnfilteredCount: number;
} {
  const normalized: SearchResult[] = [];

  rawResults.forEach((raw, idx) => {
    const relevance = evaluateMyanmarRelevance(raw);
    if (strictFilter && !relevance.isRelevant) {
      return;
    }
    const { domain, breadcrumbUrl } = parseDomainAndBreadcrumb(raw.link);
    normalized.push({
      id: `res-${idx + 1}-${domain}`,
      position: normalized.length + 1,
      title: raw.title.trim(),
      link: raw.link.trim(),
      domain,
      breadcrumbUrl,
      snippet: raw.snippet.trim(),
      date: raw.date,
      myanmarRelevance: relevance.reason,
      matchedTerms: relevance.matchedTerms,
    });
  });

  return {
    results: normalized,
    totalUnfilteredCount: rawResults.length,
  };
}

export function splitHighlightSegments(
  text: string,
  query: string,
): Array<{ text: string; highlight: boolean }> {
  if (!text) return [];

  const tokens = Array.from(
    new Set([
      ...MYANMAR_KEYWORDS,
      ...query
        .split(/[\s,/"'()]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2),
    ]),
  )
    .sort((a, b) => b.length - a.length)
    .slice(0, 12);

  if (tokens.length === 0) {
    return [{ text, highlight: false }];
  }

  const escaped = tokens.map((t) => {
    const safe = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return /^[a-z0-9]+$/i.test(t) ? `\\b${safe}\\b` : safe;
  });
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return parts
    .filter((p) => p.length > 0)
    .map((part) => ({
      text: part,
      highlight: tokens.some((tok) => tok.toLowerCase() === part.toLowerCase()),
    }));
}

export function addSearchHistoryItem(
  existing: SearchHistoryItem[],
  item: Omit<SearchHistoryItem, 'id' | 'timestamp'>,
  maxItems = 10,
): SearchHistoryItem[] {
  const cleanQuery = item.query.trim();
  if (!cleanQuery) return existing;

  const deduped = existing.filter(
    (entry) =>
      !(
        entry.query.toLowerCase() === cleanQuery.toLowerCase() &&
        entry.country === item.country
      ),
  );

  const next: SearchHistoryItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    query: cleanQuery,
    country: item.country,
    category: item.category,
    timestamp: Date.now(),
  };

  return [next, ...deduped].slice(0, maxItems);
}
