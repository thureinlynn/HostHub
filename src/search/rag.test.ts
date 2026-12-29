import test from 'node:test';
import assert from 'node:assert/strict';
import { NY_SEED_LISTINGS } from '../data/nySeed';
import { OTHER_STATES_SEED_LISTINGS } from '../data/otherStatesSeed';
import { STATES_SEED } from '../data/statesSeed';
import {
  buildGroundedRagFallback,
  buildWebsiteKnowledgeSummary,
  extractSearchConcepts,
  retrieveRagContext,
} from './rag';

const ALL_SEED = [...NY_SEED_LISTINGS, ...OTHER_STATES_SEED_LISTINGS];

test('extractSearchConcepts strips conversational stop-words cleanly', () => {
  const res = extractSearchConcepts('Where can I find a Burmese TPS lawyer in NYC?');
  assert.deepEqual(res.keywords, ['tps', 'lawyer', 'nyc']);
  assert.equal(res.cleanedQuery, 'tps lawyer nyc');
});

test('retrieveRagContext finds legal/immigration NY listings for natural-language TPS question', () => {
  const ctx = retrieveRagContext({
    query: 'Where can I find a TPS immigration lawyer in New York?',
    selectedState: 'ALL',
    listings: ALL_SEED,
    limit: 6,
  });

  assert.ok(ctx.matchedListings.length > 0);
  assert.equal(ctx.matchedListings[0].category, 'legal-immigration');
  assert.equal(ctx.matchedListings[0].state, 'NY');
});

test('retrieveRagContext finds mohinga restaurants in Queens for conversational food query', () => {
  const ctx = retrieveRagContext({
    query: 'What are good places to eat mohinga in Queens?',
    selectedState: 'ALL',
    listings: ALL_SEED,
    limit: 6,
  });

  assert.ok(ctx.matchedListings.length > 0);
  assert.equal(ctx.matchedListings[0].category, 'food');
});

test('buildWebsiteKnowledgeSummary reflects active states and HostHub routes', () => {
  const summary = buildWebsiteKnowledgeSummary(ALL_SEED.length, STATES_SEED);
  assert.equal(summary.appName, 'HostHub');
  assert.ok(summary.activeStatesCount >= 15);
  assert.ok(summary.features.some((f) => f.route === '#/pages'));
  assert.ok(summary.features.some((f) => f.route === '#/groups'));
});

test('buildGroundedRagFallback returns grounded listing slugs and website route CTAs', () => {
  const ctx = retrieveRagContext({
    query: 'Where can I get mohinga in Queens?',
    selectedState: 'ALL',
    listings: ALL_SEED,
    limit: 5,
  });
  const foodFallback = buildGroundedRagFallback({
    query: 'Where can I get mohinga in Queens?',
    language: 'en',
    selectedState: 'ALL',
    contextListings: ctx.matchedListings,
    matchedGroups: [],
  });
  assert.ok(foodFallback.recommendedSlugs.length > 0);
  assert.ok(foodFallback.answer.includes(ctx.matchedListings[0].name_en));

  const pagesFallback = buildGroundedRagFallback({
    query: 'How do I add my business page?',
    language: 'en',
    selectedState: 'ALL',
    contextListings: ctx.matchedListings,
    matchedGroups: [],
  });
  assert.equal(pagesFallback.suggestedRoute, 'pages');
  assert.equal(pagesFallback.recommendedSlugs.length, 0);
});
