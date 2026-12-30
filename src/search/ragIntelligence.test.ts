import test from 'node:test';
import assert from 'node:assert/strict';
import { NY_SEED_LISTINGS } from '../data/nySeed';
import { OTHER_STATES_SEED_LISTINGS } from '../data/otherStatesSeed';
import { safeParseJson } from '../utils/safeJson';
import {
  buildBehaviorSummary,
  buildPersonalizedStarterPrompts,
  createEmptyBehaviorProfile,
  getBehaviorBoost,
  recordAiFeedbackBehavior,
  recordCategoryBehavior,
  recordListingViewBehavior,
  recordSaveBehavior,
  recordSearchBehavior,
  recordStateBehavior,
} from './behavior';
import {
  ingestJsonDocument,
  looksLikeJsonInput,
  retrieveJsonChunks,
} from './jsonKnowledge';
import {
  buildGroundedRagFallback,
  classifyChatIntent,
  retrieveRagContext,
  strictDirectorySearch,
} from './rag';

const ALL_SEED = [...NY_SEED_LISTINGS, ...OTHER_STATES_SEED_LISTINGS];

test('safeParseJson handles plain-text proxy errors, BOM, and markdown fenced JSON', () => {
  const nonJson = safeParseJson('The page could not be found');
  assert.equal(nonJson.ok, false);

  const fenced = safeParseJson<{ answer: string }>('Here is JSON:\n```json\n{"answer":"ok"}\n```');
  assert.equal(fenced.ok, true);
  if (fenced.ok) {
    assert.equal(fenced.data.answer, 'ok');
  }

  const bom = safeParseJson<{ count: number }>('\uFEFF{"count":42}');
  assert.equal(bom.ok, true);
  if (bom.ok) {
    assert.equal(bom.data.count, 42);
  }
});

test('behavior profile learns preferred category, state, views, saves, and feedback', () => {
  let profile = createEmptyBehaviorProfile(1_000_000);
  const foodListing = ALL_SEED.find((l) => l.category === 'food' && l.state === 'NY')!;
  const legalListing = ALL_SEED.find((l) => l.category === 'legal-immigration' && l.state === 'TX') ?? ALL_SEED.find((l) => l.category === 'legal-immigration')!;

  profile = recordSearchBehavior(profile, { query: 'mohinga queens', state: 'NY', category: 'food' }, 1_000_100);
  profile = recordStateBehavior(profile, 'NY', 1_000_200);
  profile = recordCategoryBehavior(profile, 'food', 1_000_300);
  profile = recordListingViewBehavior(profile, foodListing, 1_000_400);
  profile = recordSaveBehavior(profile, foodListing, 1_000_500);
  profile = recordAiFeedbackBehavior(
    profile,
    { query: 'mohinga queens', helpful: true, recommendedCategories: ['food'] },
    1_000_600,
  );

  const foodBoost = getBehaviorBoost(profile, foodListing);
  const legalBoost = getBehaviorBoost(profile, legalListing);
  assert.ok(foodBoost > legalBoost, `expected food boost (${foodBoost}) > legal boost (${legalBoost})`);

  const summary = buildBehaviorSummary(profile);
  assert.equal(summary.preferredStates[0], 'NY');
  assert.equal(summary.topCategories[0], 'food');
  assert.equal(summary.recentTopics[0], 'mohinga queens');

  const prompts = buildPersonalizedStarterPrompts(profile, 'en');
  assert.ok(prompts.some((p) => p.en.includes('NY')));
});

test('jsonKnowledge detects, ingests, and retrieves custom JSON records', () => {
  const sampleJson = JSON.stringify([
    { name: 'Shwe Bazaar Weekend Pop-Up', city: 'Queens', category: 'food', note: 'Fresh mohinga and laphet every Saturday' },
    { name: 'Myanmar Tax Clinic', city: 'Brooklyn', category: 'tax-accounting', note: 'Free ITIN filing help' },
  ]);

  assert.equal(looksLikeJsonInput(sampleJson), true);
  assert.equal(looksLikeJsonInput('Where can I eat mohinga?'), false);

  const ingested = ingestJsonDocument('events.json', sampleJson);
  assert.equal(ingested.ok, true);
  if (!ingested.ok) return;
  assert.equal(ingested.doc.recordCount, 2);

  const hits = retrieveJsonChunks([ingested.doc], ['itin', 'tax'], 3);
  assert.ok(hits.length > 0);
  assert.equal(hits[0].title, 'Myanmar Tax Clinic');

  const rag = retrieveRagContext({
    query: 'ITIN tax clinic in Brooklyn',
    selectedState: 'ALL',
    listings: ALL_SEED,
    jsonDocs: [ingested.doc],
    limit: 5,
  });
  assert.ok(rag.matchedJsonChunks.length > 0);

  const fallback = buildGroundedRagFallback({
    query: 'ITIN tax clinic in Brooklyn',
    language: 'en',
    selectedState: 'ALL',
    contextListings: rag.matchedListings,
    matchedGroups: [],
    matchedJsonChunks: rag.matchedJsonChunks,
  });
  assert.ok(fallback.sources.includes('JSON'));
  assert.ok(fallback.answer.includes('Myanmar Tax Clinic'));
});

test('classifyChatIntent routes casual, identity, general, howto, json, and directory queries accurately', () => {
  assert.equal(classifyChatIntent('hi'), 'greeting');
  assert.equal(classifyChatIntent('မင်္ဂလာပါ'), 'greeting');
  assert.equal(classifyChatIntent('thanks so much!'), 'gratitude');
  assert.equal(classifyChatIntent('who are you?'), 'identity');
  assert.equal(classifyChatIntent('explain photosynthesis'), 'general');
  assert.equal(classifyChatIntent('mohinga in queens'), 'directory_search');
  assert.equal(classifyChatIntent('summarize my json', true), 'json_query');
  assert.equal(classifyChatIntent('how do I add my business'), 'howto');
});

test('retrieveRagContext returns zero unrelated listings for greetings and general Q&A', () => {
  const hiCtx = retrieveRagContext({
    query: 'hi',
    selectedState: 'ALL',
    listings: ALL_SEED,
    limit: 8,
  });
  assert.equal(hiCtx.intent, 'greeting');
  assert.equal(hiCtx.matchedListings.length, 0);
  assert.equal(hiCtx.matchedGroups.length, 0);

  const mathCtx = retrieveRagContext({
    query: 'what is 12 * 12?',
    selectedState: 'ALL',
    listings: ALL_SEED,
    limit: 8,
  });
  assert.equal(mathCtx.intent, 'general');
  assert.equal(mathCtx.matchedListings.length, 0);
  assert.equal(mathCtx.matchedGroups.length, 0);
});

test('buildGroundedRagFallback gives warm natural replies without dumping listings for casual chat', () => {
  const greeting = buildGroundedRagFallback({
    query: 'hey there',
    language: 'en',
    selectedState: 'ALL',
    contextListings: [],
    matchedGroups: [],
  });
  assert.deepEqual(greeting.recommendedSlugs, []);
  assert.deepEqual(greeting.sources, []);
  assert.ok(!greeting.answer.includes('•'));

  const gratitude = buildGroundedRagFallback({
    query: 'thanks!',
    language: 'en',
    selectedState: 'ALL',
    contextListings: [],
    matchedGroups: [],
  });
  assert.deepEqual(gratitude.recommendedSlugs, []);
  assert.deepEqual(gratitude.sources, []);

  const identity = buildGroundedRagFallback({
    query: 'who are you',
    language: 'mm',
    selectedState: 'ALL',
    contextListings: [],
    matchedGroups: [],
  });
  assert.deepEqual(identity.recommendedSlugs, []);
  assert.deepEqual(identity.sources, []);
  assert.ok(identity.answer.includes('HostHub AI'));
});

test('strictDirectorySearch respects category and state filters with zero cross-category leaks', () => {
  const catalog = ALL_SEED.map((l) => ({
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
  }));

  const mohingaFood = strictDirectorySearch({
    listings: catalog,
    query: 'mohinga Queens',
    state: 'NY',
    category: 'food',
    limit: 6,
  });
  assert.ok(mohingaFood.length > 0);
  assert.ok(mohingaFood.every((l) => l.category === 'food' && l.state === 'NY'));
  assert.ok(!mohingaFood.some((l) => l.name_en.toLowerCase().includes('realty')));

  const legalNy = strictDirectorySearch({
    listings: catalog,
    query: 'TPS lawyer',
    state: 'NY',
    category: 'legal-immigration',
    limit: 6,
  });
  assert.ok(legalNy.length > 0);
  assert.ok(legalNy.every((l) => l.category === 'legal-immigration' && l.state === 'NY'));
});

test('everyday chat queries never trigger directory listings or how-to spam', () => {
  const everyday = [
    'how do I cook fried rice?',
    'what car should I buy?',
    'where can I buy an iPhone?',
    'my house is cold',
    'write a birthday post for my mom',
    'give me a phone number format example',
    'hello my friend',
    'what food is good for energy?',
    'my neighbor opened a new shop',
  ];

  for (const q of everyday) {
    const intent = classifyChatIntent(q, false);
    assert.notEqual(intent, 'directory_search', `unexpected directory_search for "${q}"`);

    const fallback = buildGroundedRagFallback({
      query: q,
      language: 'en',
      selectedState: 'ALL',
      contextListings: [],
      matchedGroups: [],
    });
    assert.deepEqual(fallback.recommendedSlugs, [], `unexpected cards for "${q}"`);
    assert.deepEqual(fallback.sources, [], `unexpected sources for "${q}"`);
  }
});

test('Burmese chat messages always reply in Burmese even when UI language is English', () => {
  assert.equal(classifyChatIntent('ဘာလုပ်နေလဲ', false), 'greeting');
  const reply = buildGroundedRagFallback({
    query: 'ဘာလုပ်နေလဲ',
    language: 'en',
    selectedState: 'ALL',
    contextListings: [],
    matchedGroups: [],
  });
  assert.match(reply.answer, /[\u1000-\u109F]/);
  assert.deepEqual(reply.recommendedSlugs, []);
  assert.deepEqual(reply.sources, []);
});

