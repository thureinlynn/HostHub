import type { CategoryId, CountryOption, VerifiedListing } from '../types/search';

const CATEGORY_KEYWORD_MAP: Record<Exclude<CategoryId, 'all'>, string[]> = {
  lawyers: [
    'lawyer', 'attorney', 'legal', 'visa', 'tps', 'asylum', 'immigration', 'permit',
    'solicitor', 'scrivener', 'gyoseishoshi', 'mom', 'work pass', 'ရှေ့နေ', 'ဗီဇာ', 'ဥပဒေ',
  ],
  doctors: [
    'doctor', 'clinic', 'hospital', 'medical', 'health', 'dentist', 'gp', 'nhs',
    'care', 'checkup', 'interpreter', 'ဆရာဝန်', 'ဆေးခန်း', 'ဆေးရုံ', 'ကျန်းမာရေး',
  ],
  housing: [
    'house', 'housing', 'apartment', 'condo', 'room', 'roommate', 'rent', 'rental',
    'flat', 'hdb', 'guarantor', 'fudosan', 'အိမ်ငှား', 'အခန်းငှား', 'ကွန်ဒို', 'အိမ်',
  ],
  jobs: [
    'job', 'jobs', 'hiring', 'career', 'work', 'tokutei', 'pass', 'factory',
    'interpreter', 'အလုပ်', 'အလုပ်အကိုင်',
  ],
  food: [
    'food', 'restaurant', 'mohinga', 'laphet', 'tea', 'shan', 'grocery', 'groceries',
    'kitchen', 'teahouse', 'cuisine', 'noodles', 'snack', 'အစားအသောက်', 'စားသောက်ဆိုင်', 'မုန့်ဟင်းခါး', 'လက်ဖက်',
  ],
  news: ['news', 'update', 'policy', 'community', 'သတင်း'],
};

const LOCATION_KEYWORD_MAP: Record<string, string[]> = {
  'United States': ['us', 'usa', 'united states', 'america', 'new york', 'ny', 'california', 'sf', 'oakland', 'indiana', 'fort wayne', 'အမေရိကန်', 'နယူးယောက်'],
  Thailand: ['thailand', 'thai', 'bangkok', 'bkk', 'chiang mai', 'mae sot', 'ထိုင်း', 'ဘန်ကောက်'],
  Singapore: ['singapore', 'sg', 'peninsula', 'hdb', 'mom', 's pass', 'စင်ကာပူ'],
  Japan: ['japan', 'jp', 'tokyo', 'takadanobaba', 'shinjuku', 'saitama', 'osaka', 'ဂျပန်', 'တိုကျို'],
};

export function inferQueryCategory(query: string): CategoryId | null {
  const lower = query.toLowerCase();
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORD_MAP) as Array<
    [Exclude<CategoryId, 'all'>, string[]]
  >) {
    if (words.some((w) => lower.includes(w))) {
      return cat;
    }
  }
  return null;
}

export function searchVerifiedDirectory(
  listings: VerifiedListing[],
  opts: {
    rawQuery: string;
    rewrittenQuery?: string;
    country: CountryOption;
    category: CategoryId;
  },
): VerifiedListing[] {
  const combinedQuery = `${opts.rawQuery} ${opts.rewrittenQuery ?? ''}`.trim();
  const lowerQuery = combinedQuery.toLowerCase();

  const stopWords = new Set([
    'myanmar', 'burmese', 'burma', 'the', 'and', 'for', 'in', 'near', 'me',
    'service', 'services', 'directory', 'community', 'မြန်မာ',
  ]);

  const tokens = Array.from(
    new Set(
      combinedQuery
        .split(/[\s,/"'()]+/)
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length >= 2 && !stopWords.has(t)),
    ),
  );

  const inferredCat = inferQueryCategory(combinedQuery);
  const targetCategory = opts.category !== 'all' ? opts.category : inferredCat;

  const scored = listings
    .map((item) => {
      // Respect strict country match if a specific country is selected
      if (opts.country !== 'Global' && item.country !== opts.country) {
        return { item, score: -1 };
      }

      const hay = `${item.name} ${item.city} ${item.country} ${item.category} ${item.description}`.toLowerCase();
      let score = 0;

      if (targetCategory && item.category === targetCategory) {
        score += 30;
      }

      // Match query tokens against listing text
      for (const tok of tokens) {
        if (hay.includes(tok)) {
          score += 18;
        }
      }

      // Match Burmese-concept category triggers
      const catKeywords = CATEGORY_KEYWORD_MAP[item.category] ?? [];
      if (catKeywords.some((kw) => lowerQuery.includes(kw))) {
        score += 15;
      }

      // Match city/country triggers inside query text
      const locKeywords = LOCATION_KEYWORD_MAP[item.country] ?? [];
      if (locKeywords.some((kw) => lowerQuery.includes(kw))) {
        score += 12;
      }

      // When user explicitly selected "All" category for general directory exploration
      if (
        opts.category === 'all' &&
        !inferredCat &&
        (tokens.length === 0 || lowerQuery.includes('directory') || lowerQuery.includes('resources') || lowerQuery.includes('support'))
      ) {
        score += 10;
      }

      if (item.userSubmitted) {
        score += 5;
      }

      return { item, score };
    })
    .filter((entry) => entry.score >= 18)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 6).map((entry) => entry.item);
}
