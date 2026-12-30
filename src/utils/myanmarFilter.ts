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

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function buildEnhancedQuery(rawQuery: string, country: CountryOption): string {
  const trimmed = rawQuery.trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();
  const hasMyanmarContext =
    hasMyanmarUnicode(trimmed) ||
    /\b(myanmar|burmese|burma)\b/i.test(lower);

  const parts: string[] = [trimmed];
  if (!hasMyanmarContext || !trimmed.includes('မြန်မာ')) {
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

export function buildNaturalMyanmarQuery(
  rawQuery: string,
  country: CountryOption,
  includeOrMyanmar = false,
): string {
  const trimmed = rawQuery.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  const hasMyanmarContext =
    hasMyanmarUnicode(trimmed) ||
    /\b(myanmar|burmese|burma|yangon|mandalay)\b/i.test(lower);

  const parts: string[] = [trimmed];
  if (!hasMyanmarContext) {
    parts.push(includeOrMyanmar ? '(Myanmar OR Burmese)' : 'Myanmar');
  }

  if (country !== 'Global' && !lower.includes(country.toLowerCase())) {
    parts.push(country);
  }
  return parts.join(' ');
}

const BURMESE_TO_ENGLISH_TERMS: Array<[string, string]> = [
  ['နယူးယောက်', 'New York'],
  ['လော့စ်အိန်ဂျယ်လိစ်', 'Los Angeles'],
  ['ဆန်ဖရန်စစ္စကို', 'San Francisco'],
  ['ဘန်ကောက်', 'Bangkok'],
  ['ချင်းမိုင်', 'Chiang Mai'],
  ['မဲဆောက်', 'Mae Sot'],
  ['တိုကျို', 'Tokyo'],
  ['အိုဆာကာ', 'Osaka'],
  ['စင်ကာပူ', 'Singapore'],
  ['လန်ဒန်', 'London'],
  ['ဆိုးလ်', 'Seoul'],
  ['မဲလ်ဘုန်း', 'Melbourne'],
  ['ဆစ်ဒနီ', 'Sydney'],
  ['အမေရိကန်', 'United States'],
  ['ထိုင်း', 'Thailand'],
  ['ဂျပန်', 'Japan'],
  ['ကိုရီးယား', 'South Korea'],
  ['ရှေ့နေ', 'immigration lawyer legal aid'],
  ['ဥပဒေ', 'legal aid law'],
  ['ဗီဇာ', 'visa permit'],
  ['ဆရာဝန်', 'doctor clinic'],
  ['ဆေးခန်း', 'medical clinic doctor'],
  ['ဆေးရုံ', 'hospital clinic'],
  ['ကျန်းမာရေး', 'healthcare clinic'],
  ['အိမ်ငှား', 'apartment room rental housing'],
  ['အခန်းငှား', 'room condo rental'],
  ['ကွန်ဒို', 'condo apartment rental'],
  ['အလုပ်အကိုင်', 'jobs hiring'],
  ['အလုပ်', 'jobs hiring'],
  ['အစားအသောက်', 'Burmese restaurant food grocery'],
  ['စားသောက်ဆိုင်', 'Burmese restaurant'],
  ['မုန့်ဟင်းခါး', 'mohinga Burmese food'],
  ['လက်ဖက်', 'tea leaf salad grocery'],
  ['သတင်း', 'news updates'],
  ['သံရုံး', 'embassy'],
];

export function expandBurmeseSearchFallback(query: string, country: CountryOption): string {
  const trimmed = query.trim();
  if (!trimmed) return '';
  const mapped: string[] = [];
  for (const [mm, en] of BURMESE_TO_ENGLISH_TERMS) {
    if (trimmed.includes(mm)) {
      mapped.push(en);
    }
  }
  if (mapped.length === 0) {
    return trimmed;
  }
  const tokens = Array.from(new Set(mapped.join(' ').split(/\s+/).filter(Boolean)));
  if (country !== 'Global' && !tokens.join(' ').toLowerCase().includes(country.toLowerCase())) {
    tokens.push(country);
  }
  return tokens.join(' ');
}

export function unwrapSearchResultUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname.endsWith('bing.com') &&
      parsed.pathname.includes('apiclick') &&
      parsed.searchParams.get('url')
    ) {
      const target = parsed.searchParams.get('url')!.trim();
      if (/^https?:\/\//i.test(target)) {
        return target;
      }
    }
  } catch {
    // ignore malformed URL and return original
  }
  return trimmed;
}

export function evaluateMyanmarRelevance(item: RawSearchResult): {
  isRelevant: boolean;
  reason: MyanmarRelevanceReason;
  matchedTerms: string[];
} {
  const combined = `${item.title} ${item.snippet} ${item.link} ${item.sourceDomain ?? ''}`;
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

export function parseDomainAndBreadcrumb(
  rawUrl: string,
  sourceDomain?: string,
  sourceEngine?: string,
): {
  domain: string;
  breadcrumbUrl: string;
} {
  const cleanSourceDomain = sourceDomain?.replace(/^www\./i, '').trim();
  try {
    const url = new URL(rawUrl);
    const actualHost = url.hostname.replace(/^www\./i, '');
    if (cleanSourceDomain && actualHost === 'news.google.com') {
      return {
        domain: cleanSourceDomain,
        breadcrumbUrl: `${cleanSourceDomain} › ${sourceEngine ?? 'Google News'}`,
      };
    }
    const domain = cleanSourceDomain || actualHost;
    const pathSegments = url.pathname
      .split('/')
      .filter(Boolean)
      .slice(0, 3)
      .map((s) => {
        try {
          return decodeURIComponent(s);
        } catch {
          return s;
        }
      });
    const breadcrumbUrl =
      pathSegments.length > 0 ? `${domain} › ${pathSegments.join(' › ')}` : domain;
    return { domain, breadcrumbUrl };
  } catch {
    return {
      domain: cleanSourceDomain || rawUrl,
      breadcrumbUrl: cleanSourceDomain || rawUrl,
    };
  }
}

export function deduplicateRawResults(rawResults: RawSearchResult[]): RawSearchResult[] {
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const unique: RawSearchResult[] = [];

  for (const item of rawResults) {
    if (!item?.title?.trim() || !item?.link?.trim()) continue;
    let normalizedUrl = item.link.trim();
    try {
      const parsed = new URL(normalizedUrl);
      parsed.hash = '';
      normalizedUrl = parsed.toString().replace(/\/$/, '').toLowerCase();
    } catch {
      normalizedUrl = normalizedUrl.toLowerCase();
    }
    const normalizedTitle = item.title
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();

    if (seenUrls.has(normalizedUrl) || (normalizedTitle && seenTitles.has(normalizedTitle))) {
      continue;
    }
    seenUrls.add(normalizedUrl);
    if (normalizedTitle) {
      seenTitles.add(normalizedTitle);
    }
    unique.push(item);
  }

  return unique;
}

export function filterAndNormalizeResults(
  rawResults: RawSearchResult[],
  strictFilter: boolean,
): {
  results: SearchResult[];
  totalUnfilteredCount: number;
} {
  const deduped = deduplicateRawResults(rawResults);
  const normalized: SearchResult[] = [];

  deduped.forEach((raw, idx) => {
    const relevance = evaluateMyanmarRelevance(raw);
    if (strictFilter && !relevance.isRelevant) {
      return;
    }
    const { domain, breadcrumbUrl } = parseDomainAndBreadcrumb(
      raw.link,
      raw.sourceDomain,
      raw.sourceEngine,
    );
    normalized.push({
      id: `res-${idx + 1}-${domain}`,
      position: normalized.length + 1,
      title: raw.title.trim(),
      link: raw.link.trim(),
      domain,
      breadcrumbUrl,
      snippet: raw.snippet.trim(),
      date: raw.date,
      sourceEngine: raw.sourceEngine,
      myanmarRelevance: relevance.reason,
      matchedTerms: relevance.matchedTerms,
    });
  });

  return {
    results: normalized,
    totalUnfilteredCount: deduped.length,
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
