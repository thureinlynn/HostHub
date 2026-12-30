import assert from 'node:assert/strict';
import test from 'node:test';
import { queryDemoSearchRecords } from '../data/demoResults';
import {
  addSearchHistoryItem,
  buildEnhancedQuery,
  evaluateMyanmarRelevance,
  filterAndNormalizeResults,
  splitHighlightSegments,
} from './myanmarFilter';

test('buildEnhancedQuery appends Myanmar context and quoted country', () => {
  assert.equal(
    buildEnhancedQuery('immigration lawyer', 'United States'),
    'immigration lawyer (Myanmar OR Burmese OR မြန်မာ) "United States"',
  );
  assert.equal(
    buildEnhancedQuery('apartment rental', 'Global'),
    'apartment rental (Myanmar OR Burmese OR မြန်မာ)',
  );
});

test('evaluateMyanmarRelevance detects Unicode and keyword matches while rejecting unrelated pages', () => {
  const unicodeMatch = evaluateMyanmarRelevance({
    title: 'Bangkok Living',
    link: 'https://example.com',
    snippet: 'မြန်မာအိမ်ငှားလမ်းညွှန် in Thailand',
  });
  assert.equal(unicodeMatch.isRelevant, true);
  assert.equal(unicodeMatch.reason, 'Myanmar Unicode');

  const kwMatch = evaluateMyanmarRelevance({
    title: 'Immigration Attorneys in Queens',
    link: 'https://example.org/burmese-legal-aid',
    snippet: 'Asylum and TPS guidance.',
  });
  assert.equal(kwMatch.isRelevant, true);
  assert.equal(kwMatch.reason, 'Burmese Keyword Match');

  const noise = evaluateMyanmarRelevance({
    title: 'General Corporate Attorneys Directory',
    link: 'https://example.com/lawyers',
    snippet: 'English-only corporate and real estate legal listings.',
  });
  assert.equal(noise.isRelevant, false);
  assert.equal(noise.reason, 'Web Result');
});

test('filterAndNormalizeResults enforces strict Myanmar relevance filter when enabled', () => {
  const demoLawyerPool = queryDemoSearchRecords('lawyer', 'United States', 'lawyers');
  const strictOut = filterAndNormalizeResults(demoLawyerPool, true);
  const relaxedOut = filterAndNormalizeResults(demoLawyerPool, false);

  assert.ok(strictOut.results.length >= 1);
  assert.ok(
    strictOut.results.every((r) => r.myanmarRelevance !== 'Web Result'),
    'strict mode removes generic non-Myanmar web noise',
  );
  assert.ok(
    relaxedOut.results.length >= strictOut.results.length,
    'non-strict mode preserves general web results too',
  );
});

test('splitHighlightSegments highlights matched query and Myanmar terms on word boundaries', () => {
  const segs = splitHighlightSegments('Burmese immigration lawyer for Medicaid and legal aid', 'legal aid');
  assert.ok(segs.some((s) => s.highlight && s.text.toLowerCase() === 'burmese'));
  assert.ok(segs.some((s) => s.highlight && s.text.toLowerCase() === 'aid'));
  assert.ok(!segs.some((s) => s.text === 'Medic'));
});

test('addSearchHistoryItem deduplicates and caps history at 10 items', () => {
  let items = [] as ReturnType<typeof addSearchHistoryItem>;
  for (let i = 1; i <= 12; i += 1) {
    items = addSearchHistoryItem(items, {
      query: `query ${i}`,
      country: 'Global',
      category: 'all',
    });
  }
  assert.equal(items.length, 10);
  assert.equal(items[0].query, 'query 12');

  items = addSearchHistoryItem(items, {
    query: 'query 5',
    country: 'Global',
    category: 'all',
  });
  assert.equal(items.length, 10);
  assert.equal(items[0].query, 'query 5');
});
