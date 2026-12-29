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
import { buildGroundedRagFallback, retrieveRagContext } from './rag';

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
