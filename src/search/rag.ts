import { CATEGORIES, getCategoryMeta } from '../data/categories';
import type { AiTrainingConfig } from '../types/aiTraining';
import type { Review } from '../types/community';
import type { ForumGroup, GroupPost } from '../types/groups';
import type { Listing } from '../types/listing';
import type { RagGroupContext, RagListingContext } from '../types/rag';
import type { StateInfo } from '../types/state';
import { computeListingQueryMatch } from './fuzzy';
import { normalizeText, resolveCityAliases } from './normalize';
import { computeWeightedScore } from './ranking';

const SEARCH_STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'at', 'by', 'with',
  'from', 'near', 'around', 'about', 'into', 'is', 'are', 'was', 'were', 'be', 'been',
  'can', 'could', 'would', 'should', 'do', 'does', 'did', 'have', 'has', 'had',
  'i', 'me', 'my', 'we', 'our', 'you', 'your', 'they', 'their', 'it', 'its', 'this', 'that',
  'where', 'what', 'which', 'who', 'whom', 'whose', 'when', 'how', 'why',
  'find', 'looking', 'look', 'search', 'need', 'want', 'show', 'tell', 'give', 'get',
  'recommend', 'best', 'good', 'any', 'some', 'please', 'help', 'know', 'there',
  'place', 'places', 'service', 'services', 'business', 'businesses', 'page', 'pages',
  'info', 'information', 'burmese', 'myanmar', 'us', 'usa',
]);

export interface WebsiteKnowledgeSummary {
  appName: string;
  tagline: string;
  totalListings: number;
  activeStatesCount: number;
  activeStateNames: string[];
  categories: Array<{ id: string; name_en: string; name_mm: string }>;
  features: Array<{
    area: string;
    route: string;
    description: string;
  }>;
}

export function extractSearchConcepts(rawQuery: string): {
  cleanedQuery: string;
  keywords: string[];
} {
  const normalized = normalizeText(rawQuery)
    .replace(/[?!.,;:()[\]{}"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return { cleanedQuery: '', keywords: [] };
  }

  const rawTokens = normalized.split(' ').filter(Boolean);
  const meaningful = rawTokens.filter(
    (tok) => !SEARCH_STOP_WORDS.has(tok) && tok.length >= 2,
  );

  // If the entire query was stop-words (e.g. "where are services"), fall back to non-trivial tokens
  const finalKeywords = meaningful.length > 0 ? meaningful : rawTokens.filter((t) => t.length >= 2);

  return {
    cleanedQuery: finalKeywords.join(' '),
    keywords: finalKeywords,
  };
}

export function buildWebsiteKnowledgeSummary(
  totalListings: number,
  states: StateInfo[],
): WebsiteKnowledgeSummary {
  const activeStates = states.filter((s) => s.status === 'active');
  return {
    appName: 'HostHub',
    tagline: 'US Burmese Services Search Engine, Business Pages Directory & Community Forum',
    totalListings,
    activeStatesCount: activeStates.length,
    activeStateNames: activeStates.map((s) => `${s.name} (${s.code})`),
    categories: CATEGORIES.map((c) => ({
      id: c.id,
      name_en: c.name_en,
      name_mm: c.name_mm,
    })),
    features: [
      {
        area: 'AI Search & Directory',
        route: '#/',
        description:
          'Search across 12 service categories (food, groceries, legal & immigration, health & dental, tax & accounting, real estate, monasteries & faith, remittance, auto repair, beauty & wellness, education & youth, community & nonprofits) across 17 active US states.',
      },
      {
        area: 'Business Pages & Add Your Business',
        route: '#/pages',
        description:
          'Browse all business pages with infinite scroll, filter by category/state/sort, or click "+ Create Page" to publish a Burmese business or community service page. Creators can edit their pages anytime from their Profile page or listing detail view.',
      },
      {
        area: 'Community Groups Forum',
        route: '#/groups',
        description:
          'Join community discussions in preset or custom groups, write posts with topic tags, sort by Latest, Most Engaged, or Active Discussions, filter "My Posts", comment/reply, and get notifications for likes and replies.',
      },
      {
        area: 'Saved Favorites',
        route: '#/saved',
        description:
          'Save services into custom folders (e.g. Favorites, Food to Try, Legal Contacts) with personal notes.',
      },
      {
        area: 'Profile & Settings',
        route: '#/profile / #/settings',
        description:
          'Sign in with Google or Email to manage your Profile (view your community points, group posts, and manage/edit your Business Pages) and customize Dark/Light theme or English/Burmese language in Settings.',
      },
    ],
  };
}

export function retrieveRagContext(params: {
  query: string;
  selectedState: string;
  listings: Listing[];
  reviews?: Review[];
  groups?: ForumGroup[];
  groupPosts?: GroupPost[];
  aiTraining?: AiTrainingConfig;
  limit?: number;
}): {
  matchedListings: RagListingContext[];
  matchedGroups: RagGroupContext[];
  detectedKeywords: string[];
  normalizedCityHint: string | null;
} {
  const {
    query,
    selectedState,
    listings,
    reviews = [],
    groups = [],
    groupPosts = [],
    aiTraining,
    limit = 12,
  } = params;

  const { cleanedQuery, keywords } = extractSearchConcepts(query);
  const { normalizedHint, expandedTerms, tokens, hasCityAlias } = resolveCityAliases(
    cleanedQuery || query,
    aiTraining?.synonyms ?? [],
  );

  // Also resolve individual keywords against city aliases so natural sentences like
  // "Where can I eat mohinga in nyc?" expand "nyc" -> Queens/Brooklyn/Manhattan too.
  const combinedExpandedSet = new Set<string>(expandedTerms);
  for (const kw of keywords) {
    const sub = resolveCityAliases(kw, aiTraining?.synonyms ?? []);
    sub.expandedTerms.forEach((t) => combinedExpandedSet.add(t));
  }
  const allExpanded = Array.from(combinedExpandedSet);

  // Index review comments by listing_id for richer RAG answers
  const reviewsByListing = new Map<string, string[]>();
  for (const rev of reviews) {
    const list = reviewsByListing.get(rev.listing_id) ?? [];
    if (list.length < 2 && rev.comment) {
      list.push(`${rev.rating}/5 by ${rev.author_name}: "${rev.comment.slice(0, 120)}"`);
    }
    reviewsByListing.set(rev.listing_id, list);
  }

  const scopedListings =
    selectedState && selectedState.toUpperCase() !== 'ALL'
      ? listings.filter((l) => l.state.toUpperCase() === selectedState.toUpperCase())
      : listings;

  const candidatePool = scopedListings.length > 0 ? scopedListings : listings;

  const scored = candidatePool.map((listing) => {
    let score = computeListingQueryMatch(
      listing,
      cleanedQuery || query,
      tokens.length > 0 ? tokens : keywords,
      allExpanded,
      hasCityAlias,
    );

    // Extra boost when multiple distinct extracted keywords hit different fields
    const cat = getCategoryMeta(listing.category);
    const haystack = normalizeText(
      [
        listing.name_en,
        listing.name_mm ?? '',
        listing.city,
        listing.state,
        listing.address ?? '',
        cat?.name_en ?? '',
        cat?.keywords.join(' ') ?? '',
        listing.tags.join(' '),
        listing.languages.join(' '),
      ].join(' '),
    );

    let kwHits = 0;
    for (const kw of keywords) {
      if (haystack.includes(kw)) {
        kwHits += 1;
      }
    }
    if (kwHits > 0) {
      score += kwHits * 18;
    }

    // Verified / high-rating boost
    const quality = computeWeightedScore(listing, Date.now(), aiTraining?.weights) * 0.25;
    return {
      listing,
      matchScore: score,
      totalScore: score + (score > 0 ? quality : 0),
    };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore || b.listing.avg_rating - a.listing.avg_rating);

  const positiveMatches = scored.filter((s) => s.matchScore > 0);
  const chosen =
    positiveMatches.length > 0
      ? positiveMatches.slice(0, limit).map((s) => s.listing)
      : scored
          .sort((a, b) => computeWeightedScore(b.listing) - computeWeightedScore(a.listing))
          .slice(0, Math.min(8, limit))
          .map((s) => s.listing);

  const matchedListings: RagListingContext[] = chosen.map((l) => ({
    id: l.id,
    slug: l.slug,
    name_en: l.name_en,
    name_mm: l.name_mm,
    category: l.category,
    state: l.state,
    city: l.city,
    address: l.address,
    phone: l.phone,
    website: l.website,
    hours: l.hours,
    languages: l.languages,
    tags: l.tags,
    verified: l.verified,
    avg_rating: l.avg_rating,
    review_count: l.review_count,
    reviews_excerpt: reviewsByListing.get(l.id),
  }));

  const matchedGroups: RagGroupContext[] = groups.slice(0, 8).map((g) => ({
    id: g.id,
    nameEn: g.nameEn,
    nameMm: g.nameMm,
    descriptionEn: g.descriptionEn,
    recentTopics: groupPosts
      .filter((p) => p.groupId === g.id)
      .slice(0, 3)
      .map((p) => p.content.slice(0, 90)),
  }));

  return {
    matchedListings,
    matchedGroups,
    detectedKeywords: keywords,
    normalizedCityHint: normalizedHint,
  };
}

export function buildGroundedRagFallback(params: {
  query: string;
  language: 'en' | 'mm';
  selectedState: string;
  contextListings: RagListingContext[];
  matchedGroups: RagGroupContext[];
}): {
  answer: string;
  recommendedSlugs: string[];
  followUpQuestions: string[];
  suggestedRoute: 'pages' | 'groups' | 'saved' | 'settings' | 'profile' | null;
} {
  const { query, language, contextListings, matchedGroups } = params;
  const qLower = normalizeText(query);
  const isMm = language === 'mm';

  const isWebsiteHowTo =
    /add.*business|create.*page|list.*business|how to use|how do i|hosthub|saved|favorite|group|forum|dark mode|theme|language|setting|profile|စာမျက်နှာ|လုပ်ငန်းထည့်|အသုံးပြု/.test(
      qLower,
    );

  let suggestedRoute: 'pages' | 'groups' | 'saved' | 'settings' | 'profile' | null = null;
  if (/add.*business|create.*page|list.*business|pages|စာမျက်နှာ|လုပ်ငန်း/.test(qLower)) {
    suggestedRoute = 'pages';
  } else if (/group|forum|community post|discuss|ဂရု/.test(qLower)) {
    suggestedRoute = 'groups';
  } else if (/saved|favorite|bookmark|folder|သိမ်း/.test(qLower)) {
    suggestedRoute = 'saved';
  } else if (/setting|theme|dark mode|language|ဆက်တင်/.test(qLower)) {
    suggestedRoute = 'settings';
  } else if (/profile|my page|points|ပရိုဖိုင်/.test(qLower)) {
    suggestedRoute = 'profile';
  }

  if (isWebsiteHowTo && suggestedRoute) {
    const routeAnswers: Record<NonNullable<typeof suggestedRoute>, { en: string; mm: string }> = {
      pages: {
        en: 'You can add your business or community service page in HostHub by opening Business Pages and clicking "+ Create Page". Fill in your category, state, city, address, phone, and tags—you can edit it anytime from your Profile or listing page.',
        mm: 'HostHub တွင် လုပ်ငန်းစာမျက်နှာအသစ် ထည့်ရန် Business Pages သို့သွားပြီး "+ Create Page" ကိုနှိပ်၍ အချက်အလက်များ ဖြည့်စွက်နိုင်ပါသည်။',
      },
      groups: {
        en: 'Open Community Groups in HostHub to browse discussions, share updates with topic tags, reply to posts, and follow active community conversations across the US.',
        mm: 'Community Groups သို့သွား၍ ကွန်မြူနတီ ဆွေးနွေးမှုများ ဖတ်ရှုခြင်းနှင့် ပို့စ်အသစ်များ တင်ခြင်းတို့ကို ပြုလုပ်နိုင်ပါသည်။',
      },
      saved: {
        en: 'Click the Save button on any listing card to organize places into custom folders like Favorites, Food to Try, or Legal Contacts under Saved.',
        mm: 'ဝန်ဆောင်မှုကတ်များပေါ်ရှိ Save ခလုတ်ကိုနှိပ်၍ သိမ်းဆည်းထားသော စာရင်း (Saved) ထဲတွင် ဖိုင်တွဲများခွဲ၍ သိမ်းနိုင်ပါသည်။',
      },
      settings: {
        en: 'Open Settings to switch between English and Burmese languages, toggle Light or Dark mode, and review your HostHub preferences.',
        mm: 'Settings စာမျက်နှာတွင် အင်္ဂလိပ်/မြန်မာ ဘာသာစကားနှင့် Light/Dark mode တို့ကို ပြောင်းလဲနိုင်ပါသည်။',
      },
      profile: {
        en: 'Sign in and open your Profile to see your community points, manage or edit business pages you created, and review your community posts.',
        mm: 'Profile စာမျက်နှာတွင် သင်ဖန်တီးထားသော လုပ်ငန်းစာမျက်နှာများနှင့် ရမှတ်များကို ကြည့်ရှုပြင်ဆင်နိုင်ပါသည်။',
      },
    };

    return {
      answer: isMm ? routeAnswers[suggestedRoute].mm : routeAnswers[suggestedRoute].en,
      recommendedSlugs: [],
      followUpQuestions: isMm
        ? [
            'Queens မှာ မုန့်ဟင်းခါး ဘယ်ဆိုင်မှာ ရနိုင်မလဲ?',
            'NYC မှာ မြန်မာ TPS ရှေ့နေ ရှာပေးပါ',
          ]
        : [
            'Where can I get mohinga in Queens?',
            'Find a Burmese TPS lawyer in NYC',
          ],
      suggestedRoute,
    };
  }

  const top = contextListings.slice(0, 3);
  if (top.length > 0) {
    const lines = top.map((item) => {
      const title = isMm && item.name_mm ? item.name_mm : item.name_en;
      const parts = [
        item.address || `${item.city}, ${item.state}`,
        item.phone ? `Tel: ${item.phone}` : null,
        item.hours ? `Hours: ${item.hours}` : null,
      ].filter(Boolean);
      return `• ${title} — ${parts.join(' · ')}`;
    });

    const intro = isMm
      ? `HostHub တွင် တွေ့ရှိရသော ကိုက်ညီသည့် ဝန်ဆောင်မှု ${top.length} ခုမှာ-`
      : `Here are the top matching places from the HostHub directory:`;

    const first = top[0];
    return {
      answer: `${intro}\n${lines.join('\n')}`,
      recommendedSlugs: top.map((item) => item.slug),
      followUpQuestions: isMm
        ? [
            `${first.name_en} ရဲ့ ဖွင့်ချိန်နဲ့ ဖုန်းနံပါတ် ဘာလဲ?`,
            `${first.state} ပြည်နယ်ထဲက တခြားဆိုင်များ ကြည့်မည်`,
          ]
        : [
            `What are the hours and phone for ${first.name_en}?`,
            `Show other Burmese services in ${first.state}`,
          ],
      suggestedRoute,
    };
  }

  if (matchedGroups.length > 0) {
    const groupLines = matchedGroups.slice(0, 2).map((g) => `• ${g.nameEn}: ${g.descriptionEn}`);
    return {
      answer: isMm
        ? `တိုက်ရိုက် ကိုက်ညီသော ဝန်ဆောင်မှု မတွေ့သေးသော်လည်း Community Groups တွင် မေးမြန်းနိုင်ပါသည်:\n${groupLines.join('\n')}`
        : `I didn't find a direct service match yet, but you can check these HostHub Community Groups:\n${groupLines.join('\n')}`,
      recommendedSlugs: [],
      followUpQuestions: isMm
        ? ['လုပ်ငန်းစာမျက်နှာအသစ် ဘယ်လိုထည့်မလဲ?']
        : ['How do I add my business page?'],
      suggestedRoute: 'groups',
    };
  }

  return {
    answer: isMm
      ? 'လက်ရှိ ရွေးချယ်ထားသော ပြည်နယ်တွင် ကိုက်ညီသော ဝန်ဆောင်မှု မတွေ့သေးပါ။ All Active Regions ကိုပြောင်းကြည့်ပါ သို့မဟုတ် Pages မှတစ်ဆင့် ထပ်ထည့်နိုင်ပါသည်။'
      : 'No exact match appeared in the selected region yet. Try switching to All Active Regions or adding the business under Pages.',
    recommendedSlugs: [],
    followUpQuestions: isMm
      ? ['All Active Regions မှာ ဘယ်ဝန်ဆောင်မှုတွေ ရှိလဲ?']
      : ['How do I add my business page?'],
    suggestedRoute: 'pages',
  };
}

