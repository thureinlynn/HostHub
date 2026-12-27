import test from 'node:test';
import assert from 'node:assert/strict';
import { NY_SEED_LISTINGS } from '../data/nySeed';
import { deduplicateListings, getBundledListingsForState, normalizeListingInput } from '../data/loader';
import { DEFAULT_RANKING_WEIGHTS } from '../types/aiTraining';
import { searchListings } from './engine';
import { getSimilarListings } from './ranking';

test('city alias normalization maps nyc to NY metro matches', () => {
  const { results, normalizedCityLabel } = searchListings(
    NY_SEED_LISTINGS,
    {
      query: 'nyc',
      state: 'NY',
      category: 'all',
      verifiedOnly: false,
      savedOnly: false,
      sort: 'relevance',
    },
    new Set(),
  );

  assert.equal(normalizedCityLabel, 'New York');
  assert.ok(results.length > 0, 'Expected NYC alias to match Queens/Brooklyn/Manhattan listings');
  assert.ok(
    results.every((r) => ['Queens', 'Brooklyn', 'New York'].includes(r.listing.city)),
    'Expected nyc alias to exclude upstate cities like Buffalo or Syracuse',
  );
});

test('fuzzy matching finds Mohinga and suggests correction for typos', () => {
  const direct = searchListings(
    NY_SEED_LISTINGS,
    {
      query: 'mohinga',
      state: 'NY',
      category: 'all',
      verifiedOnly: false,
      savedOnly: false,
      sort: 'relevance',
    },
    new Set(),
  );
  assert.equal(direct.results[0]?.listing.slug, 'golden-irrawaddy-kitchen-elmhurst');

  const typo = searchListings(
    NY_SEED_LISTINGS,
    {
      query: 'mohnga',
      state: 'NY',
      category: 'all',
      verifiedOnly: false,
      savedOnly: false,
      sort: 'relevance',
    },
    new Set(),
  );
  assert.ok(
    typo.results.length >= 1 || typo.didYouMean.includes('mohinga'),
    'Expected typo query to either fuzzy match or suggest mohinga',
  );
});

test('verifiedOnly filter and savedOnly filter work deterministically', () => {
  const sampleVerified = normalizeListingInput(
    {
      name_en: 'Verified Burmese Clinic',
      category: 'health-dental',
      state: 'NY',
      city: 'Queens',
      verified: true,
      source_url: 'https://health.ny.gov',
    },
    'NY',
  ).listing!;

  const combined = [sampleVerified, ...NY_SEED_LISTINGS];

  const verifiedRes = searchListings(
    combined,
    {
      query: '',
      state: 'NY',
      category: 'all',
      verifiedOnly: true,
      savedOnly: false,
      sort: 'relevance',
    },
    new Set(),
  );

  assert.equal(verifiedRes.results.length, 1);
  assert.equal(verifiedRes.results[0].listing.id, sampleVerified.id);

  const savedRes = searchListings(
    combined,
    {
      query: '',
      state: 'NY',
      category: 'all',
      verifiedOnly: false,
      savedOnly: true,
      sort: 'relevance',
    },
    new Set(['ny-food-001']),
  );
  assert.equal(savedRes.results.length, 1);
  assert.equal(savedRes.results[0].listing.id, 'ny-food-001');
});

test('deduplication catches duplicate normalized name + state + zip/phone', () => {
  const first = normalizeListingInput(
    {
      id: 'one',
      name_en: 'Golden Irrawaddy Kitchen',
      category: 'food',
      state: 'NY',
      city: 'Queens',
      zip: '11373',
      phone: '718-555-0199',
    },
    'NY',
  ).listing!;

  const duplicateByZip = normalizeListingInput(
    {
      id: 'two',
      name_en: 'Golden Irrawaddy Kitchen (Sample)',
      category: 'food',
      state: 'ny',
      city: 'Elmhurst',
      address: '82-14 Broadway, Elmhurst, NY 11373',
    },
    'NY',
  ).listing!;

  const deduped = deduplicateListings([first, duplicateByZip]);
  assert.equal(deduped.length, 1);
});

test('similar services excludes target and prioritizes same category', () => {
  const target = NY_SEED_LISTINGS[0];
  const similar = getSimilarListings(target, NY_SEED_LISTINGS, 3);
  assert.equal(similar.length, 3);
  assert.ok(similar.every((item) => item.id !== target.id));
  assert.equal(similar[0].category, target.category);
});

test('nationwide ALL state search finds Burmese services across multiple active US states', () => {
  const allBundled = getBundledListingsForState('ALL');
  assert.ok(allBundled.length >= 100, `Expected 100+ multi-state listings, got ${allBundled.length}`);

  const uniqueStates = new Set(allBundled.map((item) => item.state));
  assert.ok(uniqueStates.size >= 17, `Expected 17 active states, got ${uniqueStates.size}`);

  const indySearch = searchListings(
    allBundled,
    {
      query: 'indianapolis',
      state: 'ALL',
      category: 'all',
      verifiedOnly: false,
      savedOnly: false,
      sort: 'relevance',
    },
    new Set(),
  );
  assert.ok(indySearch.results.length > 0, 'Expected Indianapolis query in ALL states to return IN results');
  assert.ok(indySearch.results.some((r) => r.listing.state === 'IN'));

  const caOnly = getBundledListingsForState('CA');
  assert.ok(caOnly.length >= 6);
  assert.ok(caOnly.every((item) => item.state === 'CA' && item.is_sample === true && item.verified === false));
});

test('AI training custom synonym rules expand queries to match related listings', () => {
  const customListing = normalizeListingInput(
    {
      name_en: 'Shwe Mandalay Bistro',
      category: 'food',
      state: 'NY',
      city: 'Queens',
      tags: ['burmese', 'pork vermicelli', 'soup'],
    },
    'NY',
  ).listing!;

  const withoutRule = searchListings(
    [customListing],
    {
      query: 'kyay oh',
      state: 'NY',
      category: 'all',
      verifiedOnly: false,
      savedOnly: false,
      sort: 'relevance',
    },
    new Set(),
    Date.now(),
    {
      synonyms: [],
      weights: { ...DEFAULT_RANKING_WEIGHTS },
      notes: '',
      updatedAt: new Date().toISOString(),
    },
  );
  assert.equal(withoutRule.results.length, 0);

  const withRule = searchListings(
    [customListing],
    {
      query: 'kyay oh',
      state: 'NY',
      category: 'all',
      verifiedOnly: false,
      savedOnly: false,
      sort: 'relevance',
    },
    new Set(),
    Date.now(),
    {
      synonyms: [
        {
          id: 'r1',
          trigger: 'kyay oh',
          canonical: 'Kyay Oh Noodle Soup',
          expandedTerms: ['pork vermicelli', 'soup'],
          enabled: true,
          createdAt: new Date().toISOString(),
        },
      ],
      weights: { ...DEFAULT_RANKING_WEIGHTS },
      notes: '',
      updatedAt: new Date().toISOString(),
    },
  );
  assert.equal(withRule.results.length, 1);
  assert.equal(withRule.results[0].listing.id, customListing.id);
});
