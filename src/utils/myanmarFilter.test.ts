import assert from 'node:assert/strict';
import test from 'node:test';
import { VERIFIED_DIRECTORY } from '../data/verifiedDirectory';
import type { RawSearchResult, VerifiedListing } from '../types/search';
import { searchVerifiedDirectory } from './directorySearch';
import {
  addSearchHistoryItem,
  buildEnhancedQuery,
  decodeHtmlEntities,
  deduplicateRawResults,
  evaluateMyanmarRelevance,
  expandBurmeseSearchFallback,
  filterAndNormalizeResults,
  splitHighlightSegments,
  unwrapSearchResultUrl,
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

test('decodeHtmlEntities decodes Burmese hex/decimal entities and XML entities', () => {
  assert.equal(
    decodeHtmlEntities('&#x1019;&#x103C;&#x1014;&#x103A;&#x1019;&#x102C; &amp; News'),
    'မြန်မာ & News',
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

test('filterAndNormalizeResults enforces strict Myanmar relevance filter and preserves publisher domain', () => {
  const liveSamplePool: RawSearchResult[] = [
    {
      title: 'Refugees from Myanmar lose TPS protections',
      link: 'https://news.google.com/rss/articles/CBMiTest1',
      snippet: 'Legal aid attorneys assist Myanmar families in Minnesota.',
      sourceEngine: 'Google News',
      sourceDomain: 'sahanjournal.com',
    },
    {
      title: 'General US Corporate Tax Attorneys',
      link: 'https://example.com/corporate-tax',
      snippet: 'Nationwide corporate tax representation for US enterprises.',
      sourceEngine: 'Google',
    },
    {
      title: 'မြန်မာ ဆေးခန်း လမ်းညွှန်',
      link: 'https://my.wikipedia.org/wiki/Test',
      snippet: 'မြန်မာဘာသာဖြင့် ကျန်းမာရေး အချက်အလက်များ',
      sourceEngine: 'Wikipedia MY',
    },
  ];

  const strictOut = filterAndNormalizeResults(liveSamplePool, true);
  const relaxedOut = filterAndNormalizeResults(liveSamplePool, false);

  assert.equal(strictOut.results.length, 2);
  assert.equal(strictOut.results[0].domain, 'sahanjournal.com');
  assert.equal(strictOut.results[0].sourceEngine, 'Google News');
  assert.ok(
    strictOut.results.every((r) => r.myanmarRelevance !== 'Web Result'),
    'strict mode removes non-Myanmar web links',
  );
  assert.equal(relaxedOut.results.length, 3);
});

test('deduplicateRawResults removes duplicate URLs and identical titles across engines', () => {
  const duped: RawSearchResult[] = [
    {
      title: 'Burmese Cuisine',
      link: 'https://en.wikipedia.org/wiki/Burmese_cuisine/',
      snippet: 'From Google',
      sourceEngine: 'Google',
    },
    {
      title: 'Burmese Cuisine',
      link: 'https://en.wikipedia.org/wiki/Burmese_cuisine',
      snippet: 'From Wikipedia',
      sourceEngine: 'Wikipedia',
    },
  ];
  const out = deduplicateRawResults(duped);
  assert.equal(out.length, 1);
  assert.equal(out[0].sourceEngine, 'Google');
});

test('searchVerifiedDirectory finds country-scoped and user-submitted Myanmar listings', () => {
  const usLawyers = searchVerifiedDirectory(VERIFIED_DIRECTORY, {
    rawQuery: 'immigration lawyer',
    country: 'United States',
    category: 'lawyers',
  });
  assert.ok(usLawyers.length >= 1);
  assert.ok(usLawyers.every((l) => l.country === 'United States' && l.category === 'lawyers'));

  const custom: VerifiedListing = {
    id: 'user-test-1',
    name: 'Yangon Noodle House',
    category: 'food',
    country: 'Japan',
    city: 'Osaka',
    description: 'Authentic Burmese mohinga and snacks in Osaka.',
    isVerified: true,
    userSubmitted: true,
  };
  const japanFood = searchVerifiedDirectory([custom, ...VERIFIED_DIRECTORY], {
    rawQuery: 'Yangon Noodle House',
    country: 'Japan',
    category: 'food',
  });
  assert.equal(japanFood[0].id, 'user-test-1');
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

test('expandBurmeseSearchFallback maps Burmese queries to English search keywords', () => {
  const expanded = expandBurmeseSearchFallback('တိုကျို ဆေးခန်း', 'Japan');
  assert.ok(expanded.includes('Tokyo'));
  assert.ok(expanded.includes('clinic'));
  assert.ok(expanded.includes('Japan'));
});

test('unwrapSearchResultUrl unwraps Bing News apiclick redirects to clean URLs', () => {
  const wrapped =
    'http://www.bing.com/news/apiclick.aspx?ref=FexRss&aid=&tid=abc&url=https%3A%2F%2Fwww.irrawaddy.com%2Fnews%2Fburma%2Ftest.html&c=123';
  assert.equal(
    unwrapSearchResultUrl(wrapped),
    'https://www.irrawaddy.com/news/burma/test.html',
  );
  assert.equal(unwrapSearchResultUrl('https://example.com/page'), 'https://example.com/page');
});
