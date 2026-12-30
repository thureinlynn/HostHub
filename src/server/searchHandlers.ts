import { GoogleGenAI } from '@google/genai';
import type { CountryOption, RawSearchResult } from '../types/search';
import {
  buildNaturalMyanmarQuery,
  decodeHtmlEntities,
  deduplicateRawResults,
  expandBurmeseSearchFallback,
  hasMyanmarUnicode,
  unwrapSearchResultUrl,
} from '../utils/myanmarFilter';

export interface ApiRequestLike {
  method?: string;
  body?: unknown;
}

export interface ApiResponseLike {
  status: (code: number) => ApiResponseLike;
  json: (payload: unknown) => unknown;
  setHeader?: (name: string, value: string) => unknown;
  end?: () => unknown;
}

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const BOT_UA = 'HostHubSearchBot/1.0 (https://hosthub.app; contact@hosthub.app)';

let invalidEnvSerperUntil = 0;
let heliumCooldownUntil = 0;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return '';
  }
  return apiKey;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getSerperApiKey(clientKey?: unknown): string {
  if (typeof clientKey === 'string' && clientKey.trim()) {
    return clientKey.trim();
  }
  const envKey = process.env.SERPER_API_KEY?.trim() || '';
  if (!envKey || envKey === 'MY_SERPER_API_KEY') {
    return '';
  }
  return envKey;
}

function readJsonBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') {
    return body as Record<string, unknown>;
  }
  return {};
}

function handlePreflightOrMethod(
  req: ApiRequestLike,
  res: ApiResponseLike,
  allowedMethod: 'GET' | 'POST',
): boolean {
  if (req.method === 'OPTIONS') {
    res.setHeader?.('Allow', `${allowedMethod}, OPTIONS`);
    res.status(204);
    if (res.end) {
      res.end();
    } else {
      res.json({});
    }
    return false;
  }
  if (req.method && req.method.toUpperCase() !== allowedMethod) {
    res.setHeader?.('Allow', allowedMethod);
    res.status(405).json({ error: `Method ${req.method} not allowed. Use ${allowedMethod}.` });
    return false;
  }
  return true;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 7000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function formatRssDate(pubDate?: string): string | undefined {
  if (!pubDate) return undefined;
  const d = new Date(pubDate);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getGoogleNewsEdition(country: string): { hl: string; gl: string; ceid: string; cc?: string } {
  switch (country) {
    case 'United States':
      return { hl: 'en-US', gl: 'US', ceid: 'US:en', cc: 'us' };
    case 'Thailand':
      return { hl: 'en', gl: 'TH', ceid: 'TH:en', cc: 'th' };
    case 'Singapore':
      return { hl: 'en-SG', gl: 'SG', ceid: 'SG:en', cc: 'sg' };
    case 'Japan':
      return { hl: 'en', gl: 'JP', ceid: 'JP:en', cc: 'jp' };
    case 'United Kingdom':
      return { hl: 'en-GB', gl: 'GB', ceid: 'GB:en', cc: 'gb' };
    case 'Australia':
      return { hl: 'en-AU', gl: 'AU', ceid: 'AU:en', cc: 'au' };
    case 'South Korea':
      return { hl: 'en', gl: 'KR', ceid: 'KR:en', cc: 'kr' };
    default:
      return { hl: 'en-US', gl: 'US', ceid: 'US:en' };
  }
}

function extractTagContent(xmlBlock: string, tag: string): string {
  const match = xmlBlock.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? decodeHtmlEntities(match[1]).trim() : '';
}

function extractSearchTerms(query: string): string[] {
  const stopWords = new Set([
    'a', 'an', 'the', 'and', 'or', 'in', 'on', 'for', 'to', 'of', 'with',
    'near', 'me', 'myanmar', 'burmese', 'burma', 'မြန်မာ',
  ]);
  return query
    .split(/[\s,/"'()]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !stopWords.has(t.toLowerCase()));
}

async function querySerperEngine(
  enhancedQuery: string,
  serperKey: string,
  gl?: string,
): Promise<{
  results: RawSearchResult[];
  status: 'active' | 'invalid_key' | 'error';
}> {
  try {
    const payload: Record<string, unknown> = { q: enhancedQuery, num: 15 };
    if (gl) payload.gl = gl;

    const upstream = await fetchWithTimeout(
      'https://google.serper.dev/search',
      {
        method: 'POST',
        headers: {
          'X-API-KEY': serperKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
      9000,
    );

    if (upstream.status === 401 || upstream.status === 403) {
      return { results: [], status: 'invalid_key' };
    }
    if (!upstream.ok) {
      return { results: [], status: 'error' };
    }

    const data = (await upstream.json()) as {
      organic?: Array<{
        title?: string;
        link?: string;
        snippet?: string;
        position?: number;
        date?: string;
      }>;
    };

    const results: RawSearchResult[] = Array.isArray(data.organic)
      ? data.organic
          .filter((item) => Boolean(item && item.title && item.link))
          .map((item, idx) => ({
            title: String(item.title ?? ''),
            link: String(item.link ?? ''),
            snippet: String(item.snippet ?? ''),
            position: typeof item.position === 'number' ? item.position : idx + 1,
            date: typeof item.date === 'string' ? item.date : undefined,
            sourceEngine: 'Google',
          }))
      : [];

    return { results, status: 'active' };
  } catch {
    return { results: [], status: 'error' };
  }
}

async function fetchBingRssFeed(
  url: string,
  sourceEngine: 'Bing' | 'Bing News',
  limit = 10,
): Promise<RawSearchResult[]> {
  try {
    const res = await fetchWithTimeout(
      url,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept-Language': 'en-US,en;q=0.9',
        },
      },
      5500,
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const items = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g)).slice(0, limit);
    const out: RawSearchResult[] = [];

    for (const m of items) {
      const block = m[1];
      const title = stripTags(extractTagContent(block, 'title'));
      const rawLink = extractTagContent(block, 'link');
      const link = unwrapSearchResultUrl(rawLink);
      const desc = stripTags(extractTagContent(block, 'description'));
      const pubDate = extractTagContent(block, 'pubDate');
      if (!title || !link || !/^https?:\/\//i.test(link)) continue;
      out.push({
        title,
        link,
        snippet: desc.slice(0, 260) || title,
        date: formatRssDate(pubDate),
        sourceEngine,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function queryBingEngine(
  baseQuery: string,
  country: CountryOption,
): Promise<RawSearchResult[]> {
  const focused = extractSearchTerms(baseQuery).slice(0, 5).join(' ') || baseQuery;
  const searchQuery = buildNaturalMyanmarQuery(focused, country, false);

  const webUrl = `https://www.bing.com/search?q=${encodeURIComponent(searchQuery)}&format=rss`;
  const newsUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(searchQuery)}&format=rss`;

  const [webRes, newsRes] = await Promise.allSettled([
    fetchBingRssFeed(webUrl, 'Bing', 10),
    fetchBingRssFeed(newsUrl, 'Bing News', 8),
  ]);

  return [
    ...(webRes.status === 'fulfilled' ? webRes.value : []),
    ...(newsRes.status === 'fulfilled' ? newsRes.value : []),
  ];
}

async function fetchGoogleNewsFeed(
  q: string,
  edition: { hl: string; gl: string; ceid: string },
  sourceEngine: string,
  limit = 12,
): Promise<RawSearchResult[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${edition.hl}&gl=${edition.gl}&ceid=${edition.ceid}`;
  const res = await fetchWithTimeout(url, { headers: { 'User-Agent': BROWSER_UA } }, 6500);
  if (!res.ok) return [];
  const xml = await res.text();
  const items = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g)).slice(0, limit);
  const results: RawSearchResult[] = [];

  for (const m of items) {
    const block = m[1];
    let title = extractTagContent(block, 'title');
    const link = extractTagContent(block, 'link');
    const pubDate = extractTagContent(block, 'pubDate');
    const descHtml = extractTagContent(block, 'description');
    const sourceMatch = block.match(/<source[^>]+url="([^"]+)"[^>]*>([\s\S]*?)<\/source>/i);
    const publisherUrl = sourceMatch?.[1]?.trim();
    const publisherName = sourceMatch ? decodeHtmlEntities(sourceMatch[2]).trim() : '';

    if (publisherName && title.endsWith(` - ${publisherName}`)) {
      title = title.slice(0, -(` - ${publisherName}`).length).trim();
    }

    let sourceDomain: string | undefined;
    if (publisherUrl) {
      try {
        sourceDomain = new URL(publisherUrl).hostname.replace(/^www\./i, '');
      } catch {
        // ignore invalid publisherUrl
      }
    }

    const cleanDesc = stripTags(descHtml);
    const snippet =
      cleanDesc && cleanDesc !== title
        ? cleanDesc.slice(0, 260)
        : `${publisherName ? `${publisherName} — ` : ''}${title}`;

    if (title && link) {
      results.push({
        title,
        link,
        snippet,
        date: formatRssDate(pubDate),
        sourceEngine,
        sourceDomain,
      });
    }
  }

  return results;
}

async function queryGoogleNewsEngine(
  baseQuery: string,
  rawQuery: string,
  country: CountryOption,
): Promise<RawSearchResult[]> {
  const edition = getGoogleNewsEdition(country);
  const focused = extractSearchTerms(baseQuery).slice(0, 4).join(' ');
  const myanmarQuery = focused
    ? `(Myanmar OR Burmese) ${focused}${country !== 'Global' && !focused.toLowerCase().includes(country.toLowerCase()) ? ` ${country}` : ''}`
    : buildNaturalMyanmarQuery(baseQuery, country, true);

  const tasks: Array<Promise<RawSearchResult[]>> = [
    fetchGoogleNewsFeed(myanmarQuery, edition, 'Google News', 12),
  ];

  // Broad fallback when focused query has multiple specific terms (e.g. 4 words)
  const coreTerms = extractSearchTerms(baseQuery).slice(0, 2).join(' ');
  if (coreTerms && coreTerms !== focused) {
    const broadQuery = `(Myanmar OR Burmese) ${coreTerms}${country !== 'Global' ? ` ${country}` : ''}`;
    tasks.push(fetchGoogleNewsFeed(broadQuery, edition, 'Google News', 8));
  }

  // Query Burmese edition too when input contains Burmese script or Global
  if (hasMyanmarUnicode(rawQuery) || hasMyanmarUnicode(baseQuery) || country === 'Global') {
    const mmTerm = hasMyanmarUnicode(rawQuery) ? rawQuery : `မြန်မာ ${coreTerms || baseQuery}`.trim();
    tasks.push(
      fetchGoogleNewsFeed(mmTerm, { hl: 'my', gl: 'MM', ceid: 'MM:my' }, 'Google News MM', 8),
    );
  }

  const settled = await Promise.allSettled(tasks);
  const merged: RawSearchResult[] = [];
  for (const s of settled) {
    if (s.status === 'fulfilled') {
      merged.push(...s.value);
    }
  }
  return merged;
}

async function queryWikipediaEngine(
  baseQuery: string,
  rawQuery: string,
  country: CountryOption,
): Promise<RawSearchResult[]> {
  const tasks: Array<Promise<RawSearchResult[]>> = [];

  // 1. Burmese Wikipedia (my.wikipedia.org)
  const mySearchText = hasMyanmarUnicode(rawQuery)
    ? rawQuery.trim()
    : `မြန်မာ ${extractSearchTerms(baseQuery).slice(0, 3).join(' ')}`.trim();

  tasks.push(
    (async () => {
      const url = `https://my.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(mySearchText)}&format=json&srlimit=5`;
      const res = await fetchWithTimeout(url, { headers: { 'User-Agent': BOT_UA } }, 5000);
      if (!res.ok) return [];
      const data = (await res.json()) as {
        error?: unknown;
        query?: { search?: Array<{ title?: string; snippet?: string; timestamp?: string }> };
      };
      if (data.error || !Array.isArray(data.query?.search)) return [];
      return data.query.search
        .filter((item) => item.title)
        .map((item) => {
          const title = String(item.title);
          const snippet = stripTags(String(item.snippet ?? '')) || `${title} — Myanmar Wikipedia`;
          return {
            title,
            link: `https://my.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`,
            snippet,
            date: formatRssDate(item.timestamp),
            sourceEngine: 'Wikipedia MY',
          };
        });
    })(),
  );

  // 2. English Wikipedia OpenSearch + Query
  const enSearchText = buildNaturalMyanmarQuery(
    extractSearchTerms(baseQuery).slice(0, 3).join(' ') || baseQuery,
    country,
    false,
  );
  tasks.push(
    (async () => {
      const url = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(enSearchText)}&limit=5&format=json`;
      const res = await fetchWithTimeout(url, { headers: { 'User-Agent': BOT_UA } }, 5000);
      if (!res.ok) return [];
      const data = (await res.json()) as [string, string[], string[], string[]];
      if (!Array.isArray(data) || !Array.isArray(data[1])) return [];
      const titles = data[1];
      const descs = data[2] ?? [];
      const links = data[3] ?? [];
      return titles.map((title, idx) => ({
        title,
        link: links[idx] || `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`,
        snippet: descs[idx] || `${title} — Wikipedia guide & reference covering Myanmar context.`,
        sourceEngine: 'Wikipedia',
      }));
    })(),
  );

  const settled = await Promise.allSettled(tasks);
  return settled.flatMap((s) => (s.status === 'fulfilled' ? s.value : []));
}

async function queryDuckDuckGoEngine(
  baseQuery: string,
  country: CountryOption,
): Promise<RawSearchResult[]> {
  try {
    const clean = buildNaturalMyanmarQuery(
      extractSearchTerms(baseQuery).slice(0, 3).join(' ') || baseQuery,
      country,
      false,
    );
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(clean)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetchWithTimeout(url, { headers: { 'User-Agent': BOT_UA } }, 5000);
    if (!res.ok && res.status !== 202) return [];
    const data = (await res.json()) as {
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
      RelatedTopics?: Array<{
        FirstURL?: string;
        Text?: string;
        Topics?: Array<{ FirstURL?: string; Text?: string }>;
      }>;
    };

    const results: RawSearchResult[] = [];
    if (data.AbstractURL && (data.Heading || data.AbstractText)) {
      results.push({
        title: data.Heading || clean,
        link: data.AbstractURL,
        snippet: data.AbstractText || data.Heading || '',
        sourceEngine: 'DuckDuckGo',
      });
    }

    const topics = Array.isArray(data.RelatedTopics) ? data.RelatedTopics : [];
    for (const topic of topics) {
      if (topic.FirstURL && topic.Text) {
        results.push({
          title: topic.Text.split(' - ')[0].slice(0, 110),
          link: topic.FirstURL,
          snippet: topic.Text,
          sourceEngine: 'DuckDuckGo',
        });
      }
      if (Array.isArray(topic.Topics)) {
        for (const sub of topic.Topics.slice(0, 3)) {
          if (sub.FirstURL && sub.Text) {
            results.push({
              title: sub.Text.split(' - ')[0].slice(0, 110),
              link: sub.FirstURL,
              snippet: sub.Text,
              sourceEngine: 'DuckDuckGo',
            });
          }
        }
      }
      if (results.length >= 6) break;
    }

    return results;
  } catch {
    return [];
  }
}

async function queryOpenStreetMapEngine(
  baseQuery: string,
  country: CountryOption,
): Promise<RawSearchResult[]> {
  try {
    const edition = getGoogleNewsEdition(country);
    const lower = baseQuery.toLowerCase();
    // Pick concise directory place phrase for OSM Nominatim
    let placeTerm = '';
    if (/\b(food|restaurant|mohinga|tea|grocery|groceries|market|laphet)\b|အစားအသောက်|စားသောက်/.test(lower)) {
      placeTerm = 'Burmese restaurant';
    } else if (/\b(doctor|clinic|hospital|medical|health|dentist)\b|ဆေးခန်း|ဆရာဝန်/.test(lower)) {
      placeTerm = 'Myanmar clinic';
    } else if (/\b(temple|monastery|pagoda|church)\b|ဘုန်းကြီးကျောင်း/.test(lower)) {
      placeTerm = 'Burmese monastery';
    } else if (/\b(lawyer|legal|attorney|embassy|consulate)\b|ရှေ့နေ/.test(lower)) {
      placeTerm = 'Myanmar embassy';
    } else {
      placeTerm = `Burmese ${extractSearchTerms(baseQuery).slice(0, 2).join(' ')}`.trim();
    }

    const ccParam = edition.cc ? `&countrycodes=${edition.cc}` : '';
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(placeTerm)}&format=jsonv2&limit=5&addressdetails=1${ccParam}`;
    const res = await fetchWithTimeout(url, { headers: { 'User-Agent': BOT_UA } }, 5000);
    if (!res.ok) return [];
    const places = (await res.json()) as Array<{
      display_name?: string;
      name?: string;
      osm_type?: string;
      osm_id?: number;
      type?: string;
      category?: string;
    }>;
    if (!Array.isArray(places)) return [];

    return places
      .filter((p) => p.display_name && p.osm_type && p.osm_id)
      .map((p) => {
        const title = p.name?.trim() || p.display_name!.split(',')[0].trim();
        return {
          title: `${title} (${p.type ?? p.category ?? 'Place'})`,
          link: `https://www.openstreetmap.org/${p.osm_type}/${p.osm_id}`,
          snippet: `Myanmar / Burmese place listing on OpenStreetMap: ${p.display_name}`,
          sourceEngine: 'OpenStreetMap',
        };
      });
  } catch {
    return [];
  }
}

async function queryMyanmarBurmeseFeeds(
  rawQuery: string,
  baseQuery: string,
): Promise<RawSearchResult[]> {
  const tokens = Array.from(
    new Set([...extractSearchTerms(rawQuery), ...extractSearchTerms(baseQuery)]),
  ).slice(0, 6);

  const tasks: Array<Promise<RawSearchResult[]>> = [];

  // 1. VOA Burmese Live Search
  const voaQuery = hasMyanmarUnicode(rawQuery)
    ? rawQuery.trim()
    : `မြန်မာ ${tokens.slice(0, 2).join(' ')}`.trim();
  tasks.push(
    (async () => {
      const url = `https://burmese.voanews.com/s?k=${encodeURIComponent(voaQuery)}`;
      const res = await fetchWithTimeout(url, { headers: { 'User-Agent': BROWSER_UA } }, 5500);
      if (!res.ok) return [];
      const html = await res.text();
      const matches = Array.from(
        html.matchAll(/<a[^>]+href="(\/a\/[^"]+)"[^>]*title="([^"]+)"/g),
      );
      const seen = new Set<string>();
      const out: RawSearchResult[] = [];
      for (const m of matches) {
        const path = m[1];
        const title = decodeHtmlEntities(m[2]).trim();
        if (!title || seen.has(path)) continue;
        seen.add(path);
        out.push({
          title,
          link: `https://burmese.voanews.com${path}`,
          snippet: `VOA Burmese live coverage: ${title}`,
          sourceEngine: 'VOA Burmese',
        });
        if (out.length >= 6) break;
      }
      return out;
    })(),
  );

  // 2. Live RFA & DVB Burmese RSS feeds (filtered by query keywords when possible)
  for (const [feedName, feedUrl] of [
    ['RFA Burmese', 'https://www.rfa.org/burmese/rss2.xml'],
    ['DVB Burmese', 'https://burmese.dvb.no/feed'],
  ] as const) {
    tasks.push(
      (async () => {
        const res = await fetchWithTimeout(feedUrl, { headers: { 'User-Agent': BROWSER_UA } }, 5500);
        if (!res.ok) return [];
        const xml = await res.text();
        const items = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g)).slice(0, 25);
        const out: RawSearchResult[] = [];
        for (const item of items) {
          const title = extractTagContent(item[1], 'title');
          const link = extractTagContent(item[1], 'link');
          const desc = stripTags(extractTagContent(item[1], 'description'));
          const pubDate = extractTagContent(item[1], 'pubDate');
          if (!title || !link) continue;
          const haystack = `${title} ${desc}`.toLowerCase();
          const hasMatch =
            tokens.length === 0 || tokens.some((tok) => haystack.includes(tok.toLowerCase()));
          if (hasMatch) {
            out.push({
              title,
              link,
              snippet: desc.slice(0, 240) || `${feedName} report: ${title}`,
              date: formatRssDate(pubDate),
              sourceEngine: feedName,
            });
          }
          if (out.length >= 4) break;
        }
        return out;
      })(),
    );
  }

  const settled = await Promise.allSettled(tasks);
  return settled.flatMap((s) => (s.status === 'fulfilled' ? s.value : []));
}

function rankResults(
  items: RawSearchResult[],
  queryTerms: string[],
  country: CountryOption,
): RawSearchResult[] {
  const engineWeight: Record<string, number> = {
    Google: 40,
    Bing: 32,
    'Google News': 26,
    'Bing News': 24,
    'Google News MM': 22,
    OpenStreetMap: 20,
    Wikipedia: 16,
    'Wikipedia MY': 18,
    DuckDuckGo: 14,
    'VOA Burmese': 14,
    'DVB Burmese': 12,
    'RFA Burmese': 12,
  };

  const countryLower = country !== 'Global' ? country.toLowerCase() : '';

  return items
    .map((item, idx) => {
      const hay = `${item.title} ${item.snippet} ${item.sourceDomain ?? ''}`.toLowerCase();
      let score = engineWeight[item.sourceEngine ?? ''] ?? 10;

      // Exact Myanmar presence boost
      if (hasMyanmarUnicode(hay)) score += 12;
      if (/\b(myanmar|burmese|burma|yangon|mandalay)\b/.test(hay)) score += 10;

      // User query term match boost
      for (const term of queryTerms) {
        if (hay.includes(term.toLowerCase())) {
          score += 14;
        }
      }

      // Country match boost
      if (countryLower && hay.includes(countryLower)) {
        score += 10;
      }

      // Small tie-breaker preserving upstream order
      return { item, score: score - idx * 0.01 };
    })
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}

export function handleHealth(req: ApiRequestLike, res: ApiResponseLike): void {
  if (!handlePreflightOrMethod(req, res, 'GET')) return;
  res.json({
    ok: true,
    aiConfigured: Boolean(getGeminiApiKey()),
    serverSerperConfigured: Boolean(getSerperApiKey()),
  });
}

export async function handleLiveSearch(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  if (!handlePreflightOrMethod(req, res, 'POST')) return;

  try {
    const body = readJsonBody(req.body);
    const enhancedQuery = typeof body.query === 'string' ? body.query.trim() : '';
    const rawQuery =
      typeof body.rawQuery === 'string' && body.rawQuery.trim()
        ? body.rawQuery.trim()
        : enhancedQuery;
    const rewrittenQuery =
      typeof body.rewrittenQuery === 'string' && body.rewrittenQuery.trim()
        ? body.rewrittenQuery.trim()
        : undefined;
    const country = (
      typeof body.country === 'string' && body.country.trim() ? body.country.trim() : 'Global'
    ) as CountryOption;
    const gl = typeof body.gl === 'string' && body.gl.trim() ? body.gl.trim().toLowerCase() : undefined;
    const clientKeyProvided =
      typeof body.clientSerperKey === 'string' && body.clientSerperKey.trim().length > 0;
    const serperKey = getSerperApiKey(body.clientSerperKey);

    if (!enhancedQuery && !rawQuery) {
      res.status(400).json({ error: 'Search query cannot be empty.' });
      return;
    }

    const expandedLocal =
      !rewrittenQuery && hasMyanmarUnicode(rawQuery)
        ? expandBurmeseSearchFallback(rawQuery, country)
        : '';
    const baseQuery = (rewrittenQuery || expandedLocal || rawQuery).trim();
    const queryTerms = Array.from(
      new Set([...extractSearchTerms(rawQuery), ...extractSearchTerms(baseQuery)]),
    );

    const shouldSkipEnvSerper = !clientKeyProvided && Date.now() < invalidEnvSerperUntil;
    const serperPromise =
      serperKey && !shouldSkipEnvSerper
        ? querySerperEngine(enhancedQuery || baseQuery, serperKey, gl).then((r) => {
            if (!clientKeyProvided && r.status === 'invalid_key') {
              invalidEnvSerperUntil = Date.now() + 10 * 60 * 1000;
            }
            return r;
          })
        : Promise.resolve({ results: [] as RawSearchResult[], status: 'not_configured' as const });

    const [
      serperRes,
      bingRes,
      googleNewsRes,
      wikiRes,
      ddgRes,
      osmRes,
      mmFeedsRes,
    ] = await Promise.all([
      serperPromise,
      queryBingEngine(baseQuery, country),
      queryGoogleNewsEngine(baseQuery, rawQuery, country),
      queryWikipediaEngine(baseQuery, rawQuery, country),
      queryDuckDuckGoEngine(baseQuery, country),
      queryOpenStreetMapEngine(baseQuery, country),
      queryMyanmarBurmeseFeeds(rawQuery, baseQuery),
    ]);

    const combined: RawSearchResult[] = [
      ...serperRes.results,
      ...bingRes,
      ...googleNewsRes,
      ...osmRes,
      ...wikiRes,
      ...ddgRes,
      ...mmFeedsRes,
    ];

    const deduped = deduplicateRawResults(combined);
    const ranked = rankResults(deduped, queryTerms, country).slice(0, 25);

    const enginesUsed = Array.from(
      new Set(
        ranked
          .map((r) => r.sourceEngine)
          .filter((name): name is string => Boolean(name)),
      ),
    );

    let engineWarning: string | undefined;
    if (serperRes.status === 'invalid_key' && clientKeyProvided) {
      engineWarning =
        'Your Serper.dev API key was rejected (Invalid Key). Showing live results from other search engines instead.';
    } else if (serperRes.status === 'error' && clientKeyProvided) {
      engineWarning =
        'Google (Serper.dev) was temporarily unreachable. Showing live results from other search engines instead.';
    }

    res.json({
      results: ranked,
      enginesUsed,
      engineWarning,
      serperStatus: serperRes.status,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to complete live web search.';
    res.status(502).json({ error: message });
  }
}

export const handleSerperSearch = handleLiveSearch;

export async function handleRewriteQuery(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  if (!handlePreflightOrMethod(req, res, 'POST')) return;

  try {
    const body = readJsonBody(req.body);
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const country = (
      typeof body.country === 'string' && body.country.trim() ? body.country.trim() : 'Global'
    ) as CountryOption;
    const category = typeof body.category === 'string' ? body.category.trim() : 'all';

    if (!query) {
      res.status(400).json({ error: 'Query is required.' });
      return;
    }

    const localFallback = {
      rewrittenQuery: hasMyanmarUnicode(query)
        ? expandBurmeseSearchFallback(query, country)
        : query,
      detectedLanguage: hasMyanmarUnicode(query) ? ('mm' as const) : ('en' as const),
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.json(localFallback);
      return;
    }

    const candidates: ReadonlyArray<'gemini-3.5-flash-lite' | 'gemini-helium'> =
      Date.now() < heliumCooldownUntil
        ? ['gemini-3.5-flash-lite']
        : ['gemini-3.5-flash-lite', 'gemini-helium'];

    for (const model of candidates) {
      try {
        const interaction = await withTimeout(
          ai.interactions.create({
            model,
            store: false,
            ...(model === 'gemini-helium'
              ? { generation_config: { thinking_level: 'minimal' } }
              : {}),
            system_instruction: [
              'You optimize search queries for HostHub, a Myanmar-focused meta-search engine for the global Myanmar diaspora.',
              'Given a user query (in English, Burmese Unicode, or mixed), rewrite it into concise, high-signal Google search keywords without adding boolean operators (HostHub appends Myanmar/country clauses separately).',
              'Translate Burmese-only concepts into clean bilingual English + key Burmese terms when helpful (e.g., "နယူးယောက် ရှေ့နေ" -> "immigration lawyer New York", "တိုကျို ဆေးခန်း" -> "medical clinic doctor Tokyo").',
              'Keep proper nouns, cities, and visa types intact.',
            ].join(' '),
            input: JSON.stringify({ query, country, category }),
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  rewrittenQuery: { type: 'string' },
                  detectedLanguage: { type: 'string', enum: ['en', 'mm', 'mixed'] },
                  intentNote: { type: 'string' },
                },
                required: ['rewrittenQuery', 'detectedLanguage'],
              },
            },
          }),
          3000,
          model,
        );

        const raw = interaction.output_text?.trim();
        if (raw) {
          res.json(JSON.parse(raw));
          return;
        }
      } catch {
        if (model === 'gemini-helium') {
          heliumCooldownUntil = Date.now() + 10 * 60 * 1000;
        }
      }
    }

    res.json(localFallback);
  } catch {
    res.status(200).json({ rewrittenQuery: '', detectedLanguage: 'en' });
  }
}

export async function handleSummarizeResults(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  if (!handlePreflightOrMethod(req, res, 'POST')) return;

  try {
    const body = readJsonBody(req.body);
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const country = typeof body.country === 'string' ? body.country.trim() : 'Global';
    const language = body.language === 'mm' ? 'mm' : 'en';
    const results = Array.isArray(body.results) ? body.results.slice(0, 8) : [];

    if (!query || results.length === 0) {
      res.status(400).json({ error: 'Query and at least one filtered result are required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in Settings > Secrets yet. Add a Gemini API key to enable AI Quick Summaries.',
      });
      return;
    }

    const sourcesText = results
      .map(
        (item: { position?: number; title?: string; domain?: string; snippet?: string }, i: number) => {
          const idx = typeof item.position === 'number' ? item.position : i + 1;
          return `[${idx}] ${item.title ?? ''} (${item.domain ?? ''})\n${item.snippet ?? ''}`;
        },
      )
      .join('\n\n');

    const systemInstruction = [
      'You write the "AI Quick Summary" card for HostHub, a Myanmar diaspora meta-search engine.',
      'Synthesize ONLY facts present in the numbered search results below.',
      'Keep it crisp, practical, and scannable (2–3 concise sentences or bullet points max).',
      'Always cite sources inline using exact bracket numbers like [1], [2] corresponding to the numbered results.',
      'Do NOT invent phone numbers, prices, URLs, or facts outside the snippets.',
      language === 'mm'
        ? 'OUTPUT LANGUAGE: Write clearly and concisely in Myanmar Unicode (မြန်မာဘာသာ), keeping essential English terms (e.g. TPS, HDB, NHS, S Pass) where helpful.'
        : 'OUTPUT LANGUAGE: Write clearly and concisely in English.',
    ].join('\n');

    const prompt = [
      `User search: "${query}"`,
      `Selected region: ${country}`,
      '',
      'Filtered search results:',
      sourcesText,
    ].join('\n');

    let summary = '';
    let usedModel = 'Gemini';
    let lastError: unknown = null;

    const candidates: ReadonlyArray<'gemini-3.5-flash-lite' | 'gemini-helium'> =
      Date.now() < heliumCooldownUntil
        ? ['gemini-3.5-flash-lite']
        : ['gemini-3.5-flash-lite', 'gemini-helium'];

    for (const candidate of candidates) {
      try {
        const interaction = await withTimeout(
          ai.interactions.create({
            model: candidate,
            store: false,
            ...(candidate === 'gemini-helium'
              ? { generation_config: { thinking_level: 'minimal' } }
              : {}),
            system_instruction: systemInstruction,
            input: prompt,
          }),
          9000,
          candidate,
        );
        const text = interaction.output_text?.trim() || '';
        if (text) {
          summary = text;
          usedModel = candidate === 'gemini-helium' ? 'Gemini' : 'Gemini Lite';
          break;
        }
      } catch (err) {
        lastError = err;
        if (candidate === 'gemini-helium') {
          heliumCooldownUntil = Date.now() + 10 * 60 * 1000;
        }
      }
    }

    if (!summary) {
      const msg = lastError instanceof Error ? lastError.message : 'Gemini returned an empty summary.';
      res.status(502).json({ error: msg });
      return;
    }

    const citedPositions = Array.from(
      new Set(
        Array.from(summary.matchAll(/\[(\d+)\]/g))
          .map((m) => Number(m[1]))
          .filter((n) => Number.isFinite(n) && n >= 1 && n <= results.length),
      ),
    );

    res.json({
      summary,
      language,
      citedPositions,
      model: usedModel,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate summary.';
    res.status(502).json({ error: `Gemini summary failed: ${message}` });
  }
}
