import { CATEGORIES, getCategoryMeta } from '../data/categories';
import type { AiTrainingConfig } from '../types/aiTraining';
import type { Review } from '../types/community';
import type { ForumGroup, GroupComment, GroupPost } from '../types/groups';
import type { Listing } from '../types/listing';
import type { RagGroupContext, RagListingContext, RagMatchedPostContext } from '../types/rag';
import type { StateInfo } from '../types/state';
import { getBehaviorBoost, type UserBehaviorProfile } from './behavior';
import { computeListingQueryMatch } from './fuzzy';
import { retrieveJsonChunks, type RagJsonChunk, type RagJsonDocument } from './jsonKnowledge';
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
  comingSoonStatesCount: number;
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
  const comingSoonStates = states.filter((s) => s.status !== 'active');
  return {
    appName: 'HostHub',
    tagline: 'US Burmese Services Search Engine, Business Pages Directory & Community Forum',
    totalListings,
    activeStatesCount: activeStates.length,
    activeStateNames: activeStates.map((s) => `${s.name} (${s.code})`),
    comingSoonStatesCount: comingSoonStates.length,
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
        area: 'JSON Knowledge & AI Learning',
        route: '#/',
        description:
          'Users can attach a .json file or paste raw JSON directly into the HostHub AI Assistant chat so the RAG engine can read, index, and answer questions across custom data alongside HostHub listings, reviews, and community posts.',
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

/**
 * Computes a standard BM25 score across documents so rare discriminating query
 * terms (like "tps", "mohinga", "elmhurst") outrank generic frequent terms.
 */
function computeBm25Scores(docs: string[], queryTerms: string[]): number[] {
  const N = docs.length;
  if (N === 0 || queryTerms.length === 0) {
    return docs.map(() => 0);
  }

  const tokenizedDocs = docs.map((d) => d.split(/\s+/).filter(Boolean));
  const avgdl =
    tokenizedDocs.reduce((sum, tok) => sum + tok.length, 0) / Math.max(1, N);
  const k1 = 1.5;
  const b = 0.75;

  const uniqueTerms = Array.from(new Set(queryTerms.filter((t) => t.length >= 2)));
  const df = new Map<string, number>();
  const termFreqs: Array<Map<string, number>> = tokenizedDocs.map((tokens) => {
    const tf = new Map<string, number>();
    for (const tok of tokens) {
      tf.set(tok, (tf.get(tok) ?? 0) + 1);
    }
    return tf;
  });

  for (const term of uniqueTerms) {
    let count = 0;
    for (let i = 0; i < N; i += 1) {
      if (docs[i].includes(term)) count += 1;
    }
    df.set(term, count);
  }

  return docs.map((doc, idx) => {
    const docLen = tokenizedDocs[idx].length || 1;
    const tfMap = termFreqs[idx];
    let score = 0;
    for (const term of uniqueTerms) {
      const docFreq = df.get(term) ?? 0;
      if (docFreq === 0) continue;
      // Count exact token hits plus substring hit for partial Burmese/English compounds
      let freq = tfMap.get(term) ?? 0;
      if (freq === 0 && doc.includes(term)) {
        freq = 0.7;
      }
      if (freq === 0) continue;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const num = freq * (k1 + 1);
      const den = freq + k1 * (1 - b + b * (docLen / avgdl));
      score += idf * (num / den);
    }
    return score;
  });
}

function addReciprocalRank(
  rrfScores: Map<string, number>,
  rankedIds: string[],
  weight: number,
  k = 30,
): void {
  rankedIds.forEach((id, rank) => {
    rrfScores.set(id, (rrfScores.get(id) ?? 0) + weight / (k + rank + 1));
  });
}

export function retrieveRagContext(params: {
  query: string;
  selectedState: string;
  listings: Listing[];
  reviews?: Review[];
  groups?: ForumGroup[];
  groupPosts?: GroupPost[];
  groupComments?: GroupComment[];
  aiTraining?: AiTrainingConfig;
  jsonDocs?: RagJsonDocument[];
  behaviorProfile?: UserBehaviorProfile;
  limit?: number;
}): {
  matchedListings: RagListingContext[];
  matchedGroups: RagGroupContext[];
  matchedPosts: RagMatchedPostContext[];
  matchedJsonChunks: RagJsonChunk[];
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
    groupComments = [],
    aiTraining,
    jsonDocs = [],
    behaviorProfile,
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
  const bm25Terms = Array.from(new Set([...keywords, ...allExpanded])).filter((t) => t.length >= 2);

  // Index review comments by listing_id, preferring comments that match the user query
  const reviewsByListing = new Map<string, Review[]>();
  for (const rev of reviews) {
    if (!rev.comment) continue;
    const list = reviewsByListing.get(rev.listing_id) ?? [];
    list.push(rev);
    reviewsByListing.set(rev.listing_id, list);
  }

  const getReviewExcerpts = (listingId: string): string[] => {
    const list = reviewsByListing.get(listingId) ?? [];
    if (list.length === 0) return [];
    const ranked = [...list].sort((a, b) => {
      const aNorm = normalizeText(a.comment);
      const bNorm = normalizeText(b.comment);
      const aHits = keywords.filter((kw) => aNorm.includes(kw)).length;
      const bHits = keywords.filter((kw) => bNorm.includes(kw)).length;
      return bHits - aHits || b.rating - a.rating;
    });
    return ranked
      .slice(0, 3)
      .map((rev) => `${rev.rating}/5 by ${rev.author_name}: "${rev.comment.slice(0, 140)}"`);
  };

  const scopedListings =
    selectedState && selectedState.toUpperCase() !== 'ALL'
      ? listings.filter((l) => l.state.toUpperCase() === selectedState.toUpperCase())
      : listings;

  const candidatePool = scopedListings.length > 0 ? scopedListings : listings;

  // Build BM25 corpus over rich bilingual listing + review documents
  const corpusDocs = candidatePool.map((listing) => {
    const cat = getCategoryMeta(listing.category);
    const revText = (reviewsByListing.get(listing.id) ?? [])
      .slice(0, 4)
      .map((r) => r.comment)
      .join(' ');
    return normalizeText(
      [
        listing.name_en,
        listing.name_mm ?? '',
        listing.city,
        listing.state,
        listing.address ?? '',
        cat?.name_en ?? '',
        cat?.name_mm ?? '',
        cat?.keywords.join(' ') ?? '',
        listing.tags.join(' '),
        listing.languages.join(' '),
        revText,
      ].join(' '),
    );
  });

  const bm25Scores = computeBm25Scores(corpusDocs, bm25Terms);

  // Channel 1: Fuzzy + synonym query match
  const fuzzyList = candidatePool.map((listing, idx) => {
    let score = computeListingQueryMatch(
      listing,
      cleanedQuery || query,
      tokens.length > 0 ? tokens : keywords,
      allExpanded,
      hasCityAlias,
    );
    const hay = corpusDocs[idx];
    for (const kw of keywords) {
      if (hay.includes(kw)) score += 16;
    }
    return { id: listing.id, listing, score, bm25: bm25Scores[idx] };
  });

  const rrfScores = new Map<string, number>();

  const fuzzyRanked = [...fuzzyList]
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  addReciprocalRank(rrfScores, fuzzyRanked.map((x) => x.id), 1.35);

  // Channel 2: BM25 lexical/IDF ranking (over listings + reviews)
  const bm25Ranked = [...fuzzyList]
    .filter((item) => item.bm25 > 0)
    .sort((a, b) => b.bm25 - a.bm25);
  addReciprocalRank(rrfScores, bm25Ranked.map((x) => x.id), 1.15);

  // Channel 3: Behavioral affinity + quality signal (only boosts relevant hits strongly)
  const qualityRanked = [...fuzzyList]
    .map((item) => {
      const hasLexicalHit = item.score > 0 || item.bm25 > 0;
      const quality = computeWeightedScore(item.listing, Date.now(), aiTraining?.weights);
      const behavior = getBehaviorBoost(behaviorProfile, item.listing);
      return {
        id: item.id,
        signal: (hasLexicalHit ? 40 : 0) + quality * 0.4 + behavior * 1.4,
      };
    })
    .sort((a, b) => b.signal - a.signal);
  addReciprocalRank(rrfScores, qualityRanked.map((x) => x.id), 0.45);

  const byId = new Map(candidatePool.map((l) => [l.id, l]));
  const combined = Array.from(rrfScores.entries())
    .map(([id, rrf]) => {
      const entry = fuzzyList.find((x) => x.id === id);
      const hasHit = Boolean(entry && (entry.score > 0 || entry.bm25 > 0));
      return { listing: byId.get(id)!, rrf, hasHit };
    })
    .filter((x) => Boolean(x.listing))
    .sort((a, b) => {
      if (a.hasHit !== b.hasHit) return a.hasHit ? -1 : 1;
      return b.rrf - a.rrf || b.listing.avg_rating - a.listing.avg_rating;
    });

  const positiveMatches = combined.filter((c) => c.hasHit);
  const chosen =
    positiveMatches.length > 0
      ? positiveMatches.slice(0, limit).map((c) => c.listing)
      : combined.slice(0, Math.min(8, limit)).map((c) => c.listing);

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
    reviews_excerpt: getReviewExcerpts(l.id),
  }));

  // Index group names and comments for rich forum RAG
  const groupNameById = new Map(groups.map((g) => [g.id, g.nameEn]));
  const commentsByPost = new Map<string, string[]>();
  for (const c of groupComments) {
    const arr = commentsByPost.get(c.postId) ?? [];
    arr.push(c.content);
    commentsByPost.set(c.postId, arr);
  }

  // Query-rank community posts & comments using BM25
  const postDocs = groupPosts.map((p) =>
    normalizeText(
      [
        groupNameById.get(p.groupId) ?? '',
        p.authorName,
        p.content,
        p.topic,
        (commentsByPost.get(p.id) ?? []).slice(0, 4).join(' '),
      ].join(' '),
    ),
  );
  const postScores = computeBm25Scores(postDocs, bm25Terms);
  const matchedPosts: RagMatchedPostContext[] = groupPosts
    .map((post, idx) => ({ post, score: postScores[idx] }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.post.likedBy.length - a.post.likedBy.length)
    .slice(0, 5)
    .map(({ post }) => ({
      id: post.id,
      groupId: post.groupId,
      groupName: groupNameById.get(post.groupId) ?? 'Community',
      authorName: post.authorName,
      excerpt: post.content.slice(0, 180),
      tags: post.topic ? [post.topic] : [],
      likesCount: post.likedBy.length,
    }));

  // Query-rank groups
  const groupDocs = groups.map((g) =>
    normalizeText(`${g.nameEn} ${g.nameMm} ${g.descriptionEn}`),
  );
  const groupBm25 = computeBm25Scores(groupDocs, bm25Terms);
  const matchedGroups: RagGroupContext[] = groups
    .map((g, idx) => ({ g, score: groupBm25[idx] }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ g }) => ({
      id: g.id,
      nameEn: g.nameEn,
      nameMm: g.nameMm,
      descriptionEn: g.descriptionEn,
      recentTopics: groupPosts
        .filter((p) => p.groupId === g.id)
        .slice(0, 3)
        .map((p) => p.content.slice(0, 100)),
    }));

  // Retrieve matching chunks from user-attached JSON documents
  const matchedJsonChunks = retrieveJsonChunks(jsonDocs, bm25Terms, 6);

  return {
    matchedListings,
    matchedGroups,
    matchedPosts,
    matchedJsonChunks,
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
  matchedPosts?: RagMatchedPostContext[];
  matchedJsonChunks?: RagJsonChunk[];
}): {
  answer: string;
  recommendedSlugs: string[];
  followUpQuestions: string[];
  suggestedRoute: 'pages' | 'groups' | 'saved' | 'settings' | 'profile' | null;
  sources: string[];
} {
  const {
    query,
    language,
    contextListings,
    matchedGroups,
    matchedPosts = [],
    matchedJsonChunks = [],
  } = params;
  const qLower = normalizeText(query);
  const isMm = language === 'mm';
  const sources: string[] = [];

  const isWebsiteHowTo =
    /add.*business|create.*page|list.*business|how to use|how do i|hosthub|saved|favorite|group|forum|dark mode|theme|language|setting|profile|json|upload|attach|စာမျက်နှာ|လုပ်ငန်းထည့်|အသုံးပြု/.test(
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

  // If the user uploaded JSON documents and query hits them strongly, cite JSON right away
  if (matchedJsonChunks.length > 0) {
    const { keywords } = extractSearchConcepts(query);
    const strongJsonHits = matchedJsonChunks.filter((chunk) => {
      const hay = normalizeText(`${chunk.title} ${chunk.text} ${chunk.tags.join(' ')}`);
      return keywords.some((kw) => hay.includes(kw));
    });
    if (strongJsonHits.length > 0) {
      sources.push('JSON');
      const jsonLines = strongJsonHits
        .slice(0, 3)
        .map((c) => `• ${c.title} (${c.sourceName}): ${c.text.slice(0, 180)}`);

      const matchingSlugs = contextListings.slice(0, 2).map((l) => l.slug);
      if (matchingSlugs.length > 0) sources.push('Listings');

      return {
        answer: isMm
          ? `သင်ထည့်သွင်းထားသော JSON အချက်အလက်ထဲမှ တွေ့ရှိရသည်များ-\n${jsonLines.join('\n')}`
          : `From your attached JSON data, here are the closest matches:\n${jsonLines.join('\n')}`,
        recommendedSlugs: matchingSlugs,
        followUpQuestions: isMm
          ? ['နောက်ထပ် JSON အချက်အလက်များ စစ်ဆေးပေးပါ', 'HostHub ထဲက သက်ဆိုင်ရာဆိုင်များ ရှာပေးပါ']
          : ['Summarize all items in my JSON', 'Compare this with HostHub listings'],
        suggestedRoute,
        sources,
      };
    }
  }

  if (isWebsiteHowTo && (suggestedRoute || /json|upload|attach/.test(qLower))) {
    sources.push('Website Guide');
    const jsonHelp = {
      en: 'You can attach a .json file using the {} button in the chat bar, or paste raw JSON directly into the message box. HostHub AI indexes every record immediately so you can ask questions across your JSON data and the HostHub directory together.',
      mm: 'ချတ်ဘားထဲရှိ {} ခလုတ်ကိုနှိပ်၍ .json ဖိုင်တင်နိုင်သလို JSON စာသားကို တိုက်ရိုက်ကူးထည့်ပြီး မေးမြန်းနိုင်ပါသည်။',
    };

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

    const chosenText = suggestedRoute
      ? isMm
        ? routeAnswers[suggestedRoute].mm
        : routeAnswers[suggestedRoute].en
      : isMm
        ? jsonHelp.mm
        : jsonHelp.en;

    return {
      answer: chosenText,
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
      sources,
    };
  }

  const top = contextListings.slice(0, 3);
  if (top.length > 0) {
    sources.push('Listings');
    const lines = top.map((item) => {
      const title = isMm && item.name_mm ? item.name_mm : item.name_en;
      const parts = [
        item.address || `${item.city}, ${item.state}`,
        item.phone ? `Tel: ${item.phone}` : null,
        item.hours ? `Hours: ${item.hours}` : null,
        item.avg_rating > 0 ? `Rating: ${item.avg_rating.toFixed(1)}/5` : null,
      ].filter(Boolean);
      return `• ${title} — ${parts.join(' · ')}`;
    });

    const postNote =
      matchedPosts.length > 0
        ? `\n\n${isMm ? 'ကွန်မြူနတီ ဆွေးနွေးချက်-' : 'Community mention:'} ${matchedPosts[0].groupName} — "${matchedPosts[0].excerpt}"`
        : '';
    if (matchedPosts.length > 0) sources.push('Groups');

    const intro = isMm
      ? `HostHub တွင် တွေ့ရှိရသော ကိုက်ညီသည့် ဝန်ဆောင်မှု ${top.length} ခုမှာ-`
      : `Here are the top matching places from the HostHub directory:`;

    const first = top[0];
    return {
      answer: `${intro}\n${lines.join('\n')}${postNote}`,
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
      sources,
    };
  }

  if (matchedPosts.length > 0 || matchedGroups.length > 0) {
    sources.push('Groups');
    const postLines = matchedPosts
      .slice(0, 2)
      .map((p) => `• ${p.groupName} (${p.authorName}): "${p.excerpt}"`);
    const groupLines =
      postLines.length > 0
        ? postLines
        : matchedGroups.slice(0, 2).map((g) => `• ${g.nameEn}: ${g.descriptionEn}`);
    return {
      answer: isMm
        ? `တိုက်ရိုက် ကိုက်ညီသော ဝန်ဆောင်မှု မတွေ့သေးသော်လည်း Community Groups တွင် တွေ့ရှိရသည်များ-\n${groupLines.join('\n')}`
        : `I didn't find a direct service match yet, but here are related HostHub Community discussions:\n${groupLines.join('\n')}`,
      recommendedSlugs: [],
      followUpQuestions: isMm
        ? ['လုပ်ငန်းစာမျက်နှာအသစ် ဘယ်လိုထည့်မလဲ?']
        : ['How do I add my business page?'],
      suggestedRoute: 'groups',
      sources,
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
    sources: [],
  };
}


