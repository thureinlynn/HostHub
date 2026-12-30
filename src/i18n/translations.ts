import type { CategoryId, UiLanguage } from '../types/search';

export interface UiStrings {
  tagline: string;
  submitListing: string;
  switchLangLabel: string;
  searchPlaceholderCompact: string;
  typewriterPrompts: string[];
  searchBtn: string;
  searchingBtn: string;
  trySearching: string;
  recentSearches: string;
  clear: string;
  strictFilter: string;
  on: string;
  off: string;
  verifiedSectionTitle: string;
  verifiedSectionSubtitle: string;
  verifiedBadge: string;
  communityBadge: string;
  callBtn: string;
  mapBtn: string;
  websiteBtn: string;
  facebookBtn: string;
  webResultsHeading: string;
  resultsWord: string;
  resultWord: string;
  filteredOutSuffix: string;
  emptyTitle: string;
  emptyFallbackHint: string;
  turnOffStrict: string;
  searchGlobalInstead: string;
  backToHome: string;
  footerNote: string;
  categories: Record<CategoryId, string>;
}

export const UI_COPY: Record<UiLanguage, UiStrings> = {
  en: {
    tagline: 'Myanmar-focused Search Engine for the Global Diaspora',
    submitListing: 'Submit a Listing',
    switchLangLabel: 'Switch language',
    searchPlaceholderCompact: 'Search Myanmar services...',
    typewriterPrompts: [
      'Immigration lawyer for TPS or visa in US...',
      'Burmese speaking doctor or clinic in Tokyo...',
      'Condo rental near Peninsula Plaza or Bangkok...',
      'Authentic mohinga & laphet near me...',
    ],
    searchBtn: 'Search',
    searchingBtn: 'Searching',
    trySearching: 'Popular searches across regions',
    recentSearches: 'Recent Searches',
    clear: 'Clear',
    strictFilter: 'Strict Myanmar Filter',
    on: 'ON',
    off: 'OFF',
    verifiedSectionTitle: 'HostHub Verified Directory',
    verifiedSectionSubtitle: 'Curated & community-trusted Myanmar diaspora services',
    verifiedBadge: 'Verified',
    communityBadge: 'Community Listed',
    callBtn: 'Call',
    mapBtn: 'Map',
    websiteBtn: 'Website',
    facebookBtn: 'Facebook',
    webResultsHeading: 'Live Web Results',
    resultsWord: 'results',
    resultWord: 'result',
    filteredOutSuffix: 'non-Myanmar links filtered out',
    emptyTitle: 'No Myanmar-relevant results matched',
    emptyFallbackHint:
      'Try broader English or Myanmar keywords, switch country to Global, or turn off Strict Myanmar Filter.',
    turnOffStrict: 'Turn Off Strict Filter',
    searchGlobalInstead: 'Search Global Instead',
    backToHome: 'Back to Home',
    footerNote: 'Global Myanmar Diaspora Hybrid Search',
    categories: {
      all: 'All',
      lawyers: 'Lawyers',
      doctors: 'Doctors',
      housing: 'Housing',
      jobs: 'Jobs',
      food: 'Food',
      news: 'News',
    },
  },
  mm: {
    tagline: 'ကမ္ဘာတစ်ဝှမ်း မြန်မာများအတွက် သီးသန့်ရှာဖွေရေး',
    submitListing: 'စာရင်းသွင်းရန်',
    switchLangLabel: 'ဘာသာစကား ပြောင်းရန်',
    searchPlaceholderCompact: 'မြန်မာဝန်ဆောင်မှုများ ရှာဖွေရန်...',
    typewriterPrompts: [
      'အမေရိကန် TPS နှင့် လူဝင်မှုကြီးကြပ်ရေး ရှေ့နေ...',
      'တိုကျို မြန်မာစကားပြော ဆရာဝန်နှင့် ဆေးခန်း...',
      'ဘန်ကောက်နှင့် စင်ကာပူ အိမ်ခန်းအငှား...',
      'အနီးဆုံး မြန်မာ မုန့်ဟင်းခါးနှင့် စားသောက်ဆိုင်...',
    ],
    searchBtn: 'ရှာမည်',
    searchingBtn: 'ရှာနေသည်',
    trySearching: 'နိုင်ငံအလိုက် စမ်းရှာကြည့်ရန်',
    recentSearches: 'မကြာသေးမီ ရှာဖွေမှုများ',
    clear: 'ရှင်းမည်',
    strictFilter: 'မြန်မာသီးသန့် စစ်ထုတ်မှု',
    on: 'ဖွင့်',
    off: 'ပိတ်',
    verifiedSectionTitle: 'HostHub အတည်ပြု လမ်းညွှန်',
    verifiedSectionSubtitle: 'စိစစ်အတည်ပြုထားသော မြန်မာဝန်ဆောင်မှုများ',
    verifiedBadge: 'အတည်ပြုပြီး',
    communityBadge: 'အသုံးပြုသူ ထည့်သွင်းမှု',
    callBtn: 'ဖုန်းခေါ်',
    mapBtn: 'မြေပုံ',
    websiteBtn: 'ဝဘ်ဆိုဒ်',
    facebookBtn: 'Facebook',
    webResultsHeading: 'တိုက်ရိုက် ဝဘ်ရှာဖွေမှု ရလဒ်များ',
    resultsWord: 'ခု',
    resultWord: 'ခု',
    filteredOutSuffix: 'မြန်မာမဟုတ်သော လင့်ခ်များ ဖယ်ရှားပြီး',
    emptyTitle: 'ကိုက်ညီသော မြန်မာရလဒ် မတွေ့ပါ',
    emptyFallbackHint:
      'အင်္ဂလိပ် သို့မဟုတ် မြန်မာစကားလုံးများ ပြောင်းရှာကြည့်ပါ သို့မဟုတ် Global သို့ ပြောင်းပါ။',
    turnOffStrict: 'စစ်ထုတ်မှု ပိတ်မည်',
    searchGlobalInstead: 'Global ဖြင့် ရှာမည်',
    backToHome: 'ပင်မစာမျက်နှာသို့',
    footerNote: 'ကမ္ဘာလုံးဆိုင်ရာ မြန်မာလမ်းညွှန် ရှာဖွေရေး',
    categories: {
      all: 'အားလုံး',
      lawyers: 'ရှေ့နေ',
      doctors: 'ဆရာဝန်',
      housing: 'အိမ်ငှား',
      jobs: 'အလုပ်အကိုင်',
      food: 'အစားအသောက်',
      news: 'သတင်း',
    },
  },
};
