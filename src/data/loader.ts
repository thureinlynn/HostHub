import { CATEGORY_MAP } from './categories';
import { NY_SEED_LISTINGS } from './nySeed';
import { ALL_BUNDLED_SEED_BY_STATE, OTHER_STATES_SEED_LISTINGS } from './otherStatesSeed';
import { STATES_SEED } from './statesSeed';
import type { CategoryId, Listing } from '../types/listing';
import type { StateInfo } from '../types/state';

let statesCache: StateInfo[] | null = null;
const stateListingsCache = new Map<string, Listing[]>();

export function normalizeNameForDedup(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(sample\)/gi, '')
    .replace(/[^a-z0-9\u1000-\u109f\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractZipCode(zip?: string | null, address?: string | null): string {
  if (zip) {
    const match = zip.match(/\b(\d{5})\b/);
    if (match) return match[1];
  }
  if (address) {
    const match = address.match(/\b(\d{5})(?:-\d{4})?\b/);
    if (match) return match[1];
  }
  return '';
}

export function normalizePhoneDigits(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    return digits.slice(1);
  }
  return digits.length >= 7 ? digits.slice(-10) : '';
}

export function getListingDedupKeys(
  listing: Pick<Listing, 'name_en' | 'state' | 'zip' | 'address' | 'phone' | 'city'>,
): string[] {
  const normName = normalizeNameForDedup(listing.name_en);
  const normState = (listing.state || '').trim().toUpperCase();
  const zip = extractZipCode(listing.zip, listing.address);
  const phone = normalizePhoneDigits(listing.phone);

  const keys: string[] = [];
  if (zip) {
    keys.push(`${normName}::${normState}::zip:${zip}`);
  }
  if (phone) {
    keys.push(`${normName}::${normState}::phone:${phone}`);
  }
  if (keys.length === 0) {
    const normCity = normalizeNameForDedup(listing.city || '');
    keys.push(`${normName}::${normState}::city:${normCity}`);
  }
  return keys;
}

export function isDuplicateListing(candidate: Listing, existing: Listing[]): boolean {
  const candidateKeys = new Set(getListingDedupKeys(candidate));
  for (const item of existing) {
    const itemKeys = getListingDedupKeys(item);
    if (itemKeys.some((k) => candidateKeys.has(k))) {
      return true;
    }
  }
  return false;
}

export function deduplicateListings(listings: Listing[]): Listing[] {
  const seenKeys = new Set<string>();
  const result: Listing[] = [];

  for (const item of listings) {
    const keys = getListingDedupKeys(item);
    const alreadySeen = keys.some((k) => seenKeys.has(k));
    if (!alreadySeen) {
      keys.forEach((k) => seenKeys.add(k));
      result.push(item);
    }
  }

  return result;
}

export function createSlug(name: string, city?: string): string {
  const base = [name, city]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .replace(/\(sample\)/gi, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `service-${Date.now()}`;
}

export function normalizeListingInput(
  raw: Record<string, unknown>,
  fallbackState = 'NY',
): { listing: Listing | null; error?: string } {
  const nameEn = typeof raw.name_en === 'string' ? raw.name_en.trim() : '';
  if (!nameEn) {
    return { listing: null, error: 'Missing required field: name_en' };
  }

  const rawCategory = typeof raw.category === 'string' ? raw.category.trim() : '';
  if (!rawCategory || !(rawCategory in CATEGORY_MAP)) {
    return { listing: null, error: `Invalid or missing category for "${nameEn}"` };
  }

  const state = (typeof raw.state === 'string' ? raw.state.trim() : fallbackState).toUpperCase();
  const city = typeof raw.city === 'string' && raw.city.trim() ? raw.city.trim() : 'New York';

  const slug =
    typeof raw.slug === 'string' && raw.slug.trim()
      ? raw.slug.trim().toLowerCase()
      : createSlug(nameEn, city);

  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `${state.toLowerCase()}-${rawCategory}-${slug.slice(0, 24)}`;

  const cleanStr = (v: unknown): string | null =>
    typeof v === 'string' && v.trim() ? v.trim() : null;

  const cleanNum = (v: unknown): number | null => {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) return Number(v);
    return null;
  };

  const languages = Array.isArray(raw.languages)
    ? raw.languages.filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
    : ['Burmese', 'English'];

  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : [];

  const listing: Listing = {
    id,
    slug,
    name_en: nameEn,
    name_mm: cleanStr(raw.name_mm),
    category: rawCategory as CategoryId,
    state,
    city,
    zip: cleanStr(raw.zip),
    address: cleanStr(raw.address),
    lat: cleanNum(raw.lat),
    lng: cleanNum(raw.lng),
    phone: cleanStr(raw.phone),
    website: cleanStr(raw.website),
    facebook: cleanStr(raw.facebook),
    instagram: cleanStr(raw.instagram),
    telegram: cleanStr(raw.telegram),
    languages: languages.length > 0 ? languages : ['Burmese', 'English'],
    hours: cleanStr(raw.hours),
    tags,
    verified: Boolean(raw.verified),
    source_url: cleanStr(raw.source_url),
    base_points:
      typeof raw.base_points === 'number' && Number.isFinite(raw.base_points) ? raw.base_points : 20,
    review_count:
      typeof raw.review_count === 'number' && Number.isFinite(raw.review_count) ? raw.review_count : 0,
    avg_rating:
      typeof raw.avg_rating === 'number' && Number.isFinite(raw.avg_rating) ? raw.avg_rating : 0,
    is_sample: typeof raw.is_sample === 'boolean' ? raw.is_sample : !raw.verified && !cleanStr(raw.source_url),
    createdBy: cleanStr(raw.createdBy),
    updated_at: cleanStr(raw.updated_at) ?? new Date().toISOString(),
  };

  return { listing };
}

export async function loadStatesIndex(): Promise<StateInfo[]> {
  if (statesCache) return statesCache;

  try {
    const res = await fetch('/data/states.json');
    if (res.ok) {
      const data = (await res.json()) as unknown;
      if (Array.isArray(data) && data.length >= 50) {
        statesCache = data as StateInfo[];
        return statesCache;
      }
    }
  } catch {
    // Safe fallback below
  }

  statesCache = STATES_SEED;
  return statesCache;
}

export function getBundledListingsForState(stateCode: string): Listing[] {
  const code = stateCode.toUpperCase();
  if (code === 'ALL') {
    return deduplicateListings([...NY_SEED_LISTINGS, ...OTHER_STATES_SEED_LISTINGS]);
  }
  if (code === 'NY') {
    return deduplicateListings(NY_SEED_LISTINGS);
  }
  return deduplicateListings(ALL_BUNDLED_SEED_BY_STATE[code] ?? []);
}

export async function loadStateListings(
  stateCode: string,
  stateIndex?: StateInfo[],
): Promise<Listing[]> {
  const code = stateCode.toUpperCase();

  if (code === 'ALL') {
    const activeStates = (stateIndex ?? STATES_SEED).filter((s) => s.status === 'active');
    const batches = await Promise.all(
      activeStates.map((st) => loadStateListings(st.code, stateIndex)),
    );
    return deduplicateListings(batches.flat());
  }

  if (stateListingsCache.has(code)) {
    return stateListingsCache.get(code)!;
  }

  const stateMeta = stateIndex?.find((s) => s.code === code);
  const filePath = stateMeta?.data_file
    ? `/${stateMeta.data_file.replace(/^\/+/, '')}`
    : `/data/${code.toLowerCase()}.json`;

  if (stateMeta?.status === 'active' || code === 'NY' || code in ALL_BUNDLED_SEED_BY_STATE) {
    try {
      const res = await fetch(filePath);
      if (res.ok) {
        const json = (await res.json()) as unknown;
        if (Array.isArray(json)) {
          const valid: Listing[] = [];
          for (const row of json) {
            if (row && typeof row === 'object') {
              const { listing } = normalizeListingInput(row as Record<string, unknown>, code);
              if (listing) valid.push(listing);
            }
          }
          const deduped = deduplicateListings(valid);
          stateListingsCache.set(code, deduped);
          return deduped;
        }
      }
    } catch {
      // Fall back to bundled seed
    }

    const bundled = getBundledListingsForState(code);
    stateListingsCache.set(code, bundled);
    return bundled;
  }

  stateListingsCache.set(code, []);
  return [];
}

export function clearLoaderCache(): void {
  statesCache = null;
  stateListingsCache.clear();
}
