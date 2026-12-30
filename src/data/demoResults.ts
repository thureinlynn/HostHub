import type { CategoryId, CountryOption, RawSearchResult } from '../types/search';

export interface DemoSearchRecord extends RawSearchResult {
  country: CountryOption;
  category: CategoryId;
  keywords: string[];
}

export const DEMO_SEARCH_RECORDS: DemoSearchRecord[] = [
  // United States — Lawyers
  {
    title: 'Mingalar Immigration & Asylum Law Group (US Burmese Legal Aid)',
    link: 'https://mingalarlaw.example.org/us-tps-asylum-burmese',
    snippet:
      'Bilingual Myanmar and English immigration attorneys in New York & Indiana assisting with Myanmar TPS extensions, asylum interviews, work permits (EAD), and family petitions. မြန်မာဘာသာဖြင့် တရားဝင် ဥပဒေအကြံပေးဝန်ဆောင်မှု။',
    date: '2026',
    country: 'United States',
    category: 'lawyers',
    keywords: ['lawyer', 'attorney', 'immigration', 'tps', 'asylum', 'visa', 'legal', 'ရှေ့နေ'],
  },
  {
    title: 'Nationalities Service & Burmese Community Legal Clinic — Queens / Indianapolis',
    link: 'https://burmeselegalclinic.example.org/diaspora/tps-guide',
    snippet:
      'Free and low-cost immigration legal consultations for Burmese families in the United States. Covers green cards, humanitarian parole, and naturalization with certified Myanmar interpreters.',
    date: '2026',
    country: 'United States',
    category: 'lawyers',
    keywords: ['lawyer', 'legal', 'clinic', 'tps', 'immigration', 'interpreter', 'ရှေ့နေ'],
  },
  {
    title: 'Golden Gate Burmese Legal Defense & Work Visa Practice',
    link: 'https://goldengatelegal.example.com/myanmar-employment-immigration',
    snippet:
      'Bay Area & Los Angeles attorneys serving the California Burmese diaspora with H-1B, EB-2, adjustment of status, and small business formation advice.',
    date: '2025',
    country: 'United States',
    category: 'lawyers',
    keywords: ['lawyer', 'attorney', 'california', 'visa', 'h1b', 'business', 'ရှေ့နေ'],
  },

  // Thailand — Housing
  {
    title: 'Bangkok Myanmar Tenant & Condo Rental Guide (မြန်မာအိမ်ငှားလမ်းညွှန်)',
    link: 'https://bangkokmyanmarhome.example.com/condo-rental-guide',
    snippet:
      'Verified condos and apartments in Huai Khwang, On Nut, and Ramkhamhaeng popular with Myanmar professionals and students in Thailand. Includes TM.30 registration checklist in Burmese.',
    date: '2026',
    country: 'Thailand',
    category: 'housing',
    keywords: ['housing', 'rent', 'condo', 'apartment', 'bangkok', 'tm30', 'အိမ်ငှား', 'အခန်း'],
  },
  {
    title: 'Siam Burmese Roommates & Monthly Apartment Listings — Chiang Mai & Bangkok',
    link: 'https://thaimyanmarliving.example.org/rentals/chiang-mai-bangkok',
    snippet:
      'မြန်မာနိုင်ငံသားများအတွက် ဘန်ကောက်နှင့် ချင်းမိုင်မြို့တွင်း စိတ်ချရသော အိမ်ငှား/အခန်းငှား ဝန်ဆောင်မှုများ။ Direct landlord contracts with zero hidden broker fees.',
    date: '2026',
    country: 'Thailand',
    category: 'housing',
    keywords: ['housing', 'apartment', 'roommate', 'chiang mai', 'bangkok', 'အိမ်ငှား'],
  },
  {
    title: 'Thailand DTV & Non-B Lease Documentation Checklist for Myanmar Expats',
    link: 'https://thaivisaexpat.example.com/myanmar-lease-rules',
    snippet:
      'What Burmese tenants need before signing a 6-month or 12-month apartment lease in Bangkok: passport copy, TM.30 landlord receipt, and utility deposit norms.',
    date: '2026',
    country: 'Thailand',
    category: 'housing',
    keywords: ['housing', 'lease', 'condo', 'thailand', 'visa', 'အိမ်ငှား'],
  },

  // Singapore — Jobs
  {
    title: 'Peninsula Myanmar Career Board — Singapore S Pass & EP Openings',
    link: 'https://sgmyanmarjobs.example.com/openings/tech-nursing-admin',
    snippet:
      'Daily curated Singapore job openings welcoming Myanmar applicants across software engineering, nursing, logistics, and hospitality. မြန်မာလူမျိုးများအတွက် စင်ကာပူ အလုပ်အကိုင်အခွင့်အလမ်းများ။',
    date: '2026',
    country: 'Singapore',
    category: 'jobs',
    keywords: ['jobs', 'career', 'hiring', 's pass', 'ep', 'singapore', 'အလုပ်အကိုင်'],
  },
  {
    title: 'Ministry of Manpower Guide & Myanmar Community Job Network (Singapore)',
    link: 'https://burmeseinsg.example.org/work-pass-career-support',
    snippet:
      'Salary benchmarks, COMPASS points calculator tips, and Burmese alumni referrals for recent graduates and skilled workers in Singapore.',
    date: '2026',
    country: 'Singapore',
    category: 'jobs',
    keywords: ['jobs', 'compass', 'work pass', 'career', 'singapore', 'အလုပ်အကိုင်'],
  },
  {
    title: 'Peninsula Plaza Myanmar Groceries, Remittance & Tech Meetups',
    link: 'https://peninsulaplazaguide.example.com/myanmar-services',
    snippet:
      'Complete directory of Burmese restaurants, travel agencies, healthcare referrals, and job networking spots around City Hall / Peninsula Plaza in Singapore.',
    date: '2026',
    country: 'Singapore',
    category: 'food',
    keywords: ['food', 'restaurant', 'grocery', 'peninsula', 'singapore', 'mohinga', 'အစားအသောက်'],
  },

  // Japan — Doctors
  {
    title: 'Takadanobaba Burmese-Friendly Medical Clinic & Interpreter Support (တိုကျို ဆေးခန်း)',
    link: 'https://tokyomyanmarhealth.example.jp/clinics/shinjuku-takadanobaba',
    snippet:
      'Internal medicine, dental, and health insurance guidance for Myanmar residents in Tokyo. မြန်မာစကားပြန် ဝန်ဆောင်မှုပါဝင်သော ဆေးခန်းများနှင့် ဂျပန်ကျန်းမာရေးအာမခံ လမ်းညွှန်။',
    date: '2026',
    country: 'Japan',
    category: 'doctors',
    keywords: ['doctor', 'clinic', 'hospital', 'medical', 'health', 'tokyo', 'japan', 'ဆရာဝန်', 'ဆေးခန်း'],
  },
  {
    title: 'AMDA International Medical Information Center — Burmese Hotline (Japan)',
    link: 'https://amdamedical-japan.example.org/myanmar-language-support',
    snippet:
      'Multilingual medical telephone consultation connecting Myanmar residents across Tokyo, Osaka, and Nagoya with clinics that accept National Health Insurance and provide Burmese translation.',
    date: '2026',
    country: 'Japan',
    category: 'doctors',
    keywords: ['doctor', 'medical', 'hotline', 'clinic', 'burmese', 'japan', 'ဆရာဝန်'],
  },
  {
    title: 'Tokyo Little Yangon Food & Tea House Directory (Takadanobaba)',
    link: 'https://littleyangontokyo.example.jp/restaurants-mohinga',
    snippet:
      'Authentic Shan noodles, mohinga, and Burmese grocery stores within 5 minutes of Takadanobaba Station in Tokyo.',
    date: '2026',
    country: 'Japan',
    category: 'food',
    keywords: ['food', 'restaurant', 'mohinga', 'shan', 'tokyo', 'japan', 'အစားအသောက်'],
  },

  // United Kingdom
  {
    title: 'UK Myanmar Community Healthcare & GP Registration Guide (NHS)',
    link: 'https://burmeseuk.example.org.uk/healthcare-nhs-guide',
    snippet:
      'Step-by-step instructions in Burmese and English on registering with a local NHS GP, requesting a Burmese medical interpreter, and accessing urgent care across London and Manchester.',
    date: '2026',
    country: 'United Kingdom',
    category: 'doctors',
    keywords: ['doctor', 'nhs', 'gp', 'medical', 'london', 'uk', 'ဆရာဝန်'],
  },
  {
    title: 'London Burmese Tea Leaf Salad, Mohinga & Diaspora Markets',
    link: 'https://londonburmesefood.example.co.uk/guide',
    snippet:
      'Where to dine and shop for laphet, pickled bamboo shoots, and traditional Burmese dishes across London and Southeast England.',
    date: '2026',
    country: 'United Kingdom',
    category: 'food',
    keywords: ['food', 'restaurant', 'mohinga', 'london', 'uk', 'အစားအသောက်'],
  },
  {
    title: 'British Asylum & Skilled Worker Visa Advice for Myanmar Nationals',
    link: 'https://ukmyanmarlegal.example.co.uk/immigration-solicitors',
    snippet:
      'Regulated UK immigration solicitors familiar with Myanmar country guidance, student-to-skilled-worker transitions, and family reunion visas.',
    date: '2026',
    country: 'United Kingdom',
    category: 'lawyers',
    keywords: ['lawyer', 'solicitor', 'visa', 'asylum', 'uk', 'london', 'ရှေ့နေ'],
  },

  // Australia
  {
    title: 'Myanmar Diaspora Migration Lawyers — Melbourne & Sydney (MARA)',
    link: 'https://aussieburmeselaw.example.com.au/visa-migration',
    snippet:
      'Registered Australian migration agents offering Burmese-language consultations for skilled visas (189/190), student renewals, and humanitarian pathways.',
    date: '2026',
    country: 'Australia',
    category: 'lawyers',
    keywords: ['lawyer', 'migration', 'visa', 'australia', 'melbourne', 'sydney', 'ရှေ့နေ'],
  },
  {
    title: 'Melbourne & Perth Burmese Community Associations & Housing Support',
    link: 'https://myanmaraustralia.example.org.au/housing-settlement',
    snippet:
      'New arrival housing, share-house boards, Medicare enrollment, and local Burmese food markets across Victoria and Western Australia.',
    date: '2026',
    country: 'Australia',
    category: 'housing',
    keywords: ['housing', 'rent', 'australia', 'melbourne', 'perth', 'အိမ်ငှား'],
  },

  // South Korea
  {
    title: 'Bupyeong Myanmar Street — Food, Money Transfer & EPS Worker Hub (Korea)',
    link: 'https://koreamyanmarhub.example.kr/bupyeong-incheon-services',
    snippet:
      'မြန်မာလုပ်သားများအတွက် ဘူဖြောင်း (Bupyeong) မြန်မာစားသောက်ဆိုင်များ၊ ကျန်းမာရေးဆေးခန်းနှင့် EPS E-9 ဗီဇာသတင်းများ။',
    date: '2026',
    country: 'South Korea',
    category: 'jobs',
    keywords: ['jobs', 'eps', 'korea', 'bupyeong', 'factory', 'food', 'အလုပ်အကိုင်'],
  },
  {
    title: 'Seoul Foreign Workers Medical & Legal Support Center (Burmese Desk)',
    link: 'https://seoulforeigncenter.example.kr/myanmar-counseling',
    snippet:
      'Free weekend Burmese medical checkups, labor rights legal counseling, and Korean housing deposit protection advice in Seoul and Ansan.',
    date: '2026',
    country: 'South Korea',
    category: 'doctors',
    keywords: ['doctor', 'medical', 'legal', 'korea', 'seoul', 'ဆရာဝန်'],
  },

  // News & Global Diaspora Resources
  {
    title: 'Myanmar Diaspora Weekly — Global Visa, Work Permit & Travel Updates',
    link: 'https://diasporamyanmar.example.org/news/global-visa-digest',
    snippet:
      'မြန်မာပြည်ပရောက် အသိုင်းအဝိုင်းအတွက် နိုင်ငံတကာ ဗီဇာ၊ အလုပ်အကိုင်နှင့် လူဝင်မှုကြီးကြပ်ရေး နောက်ဆုံးရ သတင်းများ။ Covers US TPS, Thailand TM.30/DTV, Singapore MOM, and Japan SSW updates.',
    date: '2026',
    country: 'Global',
    category: 'news',
    keywords: ['news', 'visa', 'tps', 'updates', 'global', 'သတင်း'],
  },
  {
    title: 'Irrawaddy Global Burmese Food & Culture Directory',
    link: 'https://burmesefoodworld.example.com/global-restaurants',
    snippet:
      'Map of authentic Burmese restaurants, tea shops, and specialty laphet grocers serving diaspora communities in the US, Thailand, Singapore, Japan, and the UK.',
    date: '2026',
    country: 'Global',
    category: 'food',
    keywords: ['food', 'restaurant', 'mohinga', 'laphet', 'tea', 'အစားအသောက်'],
  },
  {
    title: 'US Burmese Primary Care & Mental Health Network (NY / IN / CA)',
    link: 'https://usmyanmarhealth.example.org/doctors-directory',
    snippet:
      'Directory of Burmese-speaking primary care doctors, dentists, and Medicaid enrollment navigators across Queens NY, Indianapolis IN, and Daly City CA.',
    date: '2026',
    country: 'United States',
    category: 'doctors',
    keywords: ['doctor', 'clinic', 'dental', 'health', 'medicaid', 'us', 'ဆရာဝန်'],
  },
  {
    title: 'US Burmese Apartment & Roommate Board (Queens, Indianapolis, Fort Wayne)',
    link: 'https://usburmesehousing.example.org/listings',
    snippet:
      'Trusted community room rentals and 1–2 bedroom apartments near Burmese groceries and transit lines in Elmhurst NY, Southside Indianapolis, and Fort Wayne IN.',
    date: '2026',
    country: 'United States',
    category: 'housing',
    keywords: ['housing', 'apartment', 'rent', 'roommate', 'queens', 'indianapolis', 'အိမ်ငှား'],
  },
  {
    title: 'Singapore Myanmar Rental Rooms & HDB Sharing Guide',
    link: 'https://sgmyanmarhousing.example.com/hdb-room-guide',
    snippet:
      'စင်ကာပူရောက် မြန်မာများအတွက် HDB အခန်းငှားစာချုပ် စည်းကမ်းချက်များနှင့် မြန်မာအခန်းဖော် ရှာဖွေရေး။',
    date: '2026',
    country: 'Singapore',
    category: 'housing',
    keywords: ['housing', 'hdb', 'room', 'singapore', 'အိမ်ငှား'],
  },
  {
    title: 'Japan Myanmar Apartment Guarantor & Initial Cost Guide',
    link: 'https://japanmyanmarliving.example.jp/housing-guarantor',
    snippet:
      'How Myanmar students and engineers pass apartment screening in Tokyo using foreigner-friendly guarantor companies.',
    date: '2026',
    country: 'Japan',
    category: 'housing',
    keywords: ['housing', 'apartment', 'guarantor', 'tokyo', 'japan', 'အိမ်ငှား'],
  },

  // Generic Non-Myanmar Web Noise (filtered OUT when Strict Myanmar Filter is ON!)
  {
    title: 'Generic State Bar Association Directory — General Practice Attorneys',
    link: 'https://example-bar-directory.com/general-lawyers',
    snippet:
      'Find local corporate, real estate, and traffic attorneys by zip code across major metropolitan areas. English-only general listings.',
    date: '2026',
    country: 'United States',
    category: 'lawyers',
    keywords: ['lawyer', 'attorney', 'legal'],
  },
  {
    title: 'Global Metropolitan Apartment Classifieds — Standard Studio Leases',
    link: 'https://example-rentals.net/metro-studios',
    snippet:
      'Browse unfurnished studio and one-bedroom apartments in downtown business districts with instant online tour scheduling.',
    date: '2026',
    country: 'Thailand',
    category: 'housing',
    keywords: ['housing', 'apartment', 'condo', 'rent'],
  },
  {
    title: 'Asia Pacific General Tech & Logistics Career Portal',
    link: 'https://example-jobs-portal.io/apac-openings',
    snippet:
      'Explore regional operations, finance, and engineering vacancies across multinational offices.',
    date: '2026',
    country: 'Singapore',
    category: 'jobs',
    keywords: ['jobs', 'career', 'hiring'],
  },
];

export function queryDemoSearchRecords(
  rawQuery: string,
  country: CountryOption,
  category: CategoryId,
): RawSearchResult[] {
  const qLower = rawQuery.toLowerCase().trim();
  const tokens = qLower
    .split(/[\s,/"'()]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const scored = DEMO_SEARCH_RECORDS.map((record) => {
    let score = 0;
    const hay = `${record.title} ${record.snippet} ${record.keywords.join(' ')} ${record.country} ${record.category}`.toLowerCase();

    if (country === 'Global') {
      score += 4;
    } else if (record.country === country) {
      score += 30;
    } else if (record.country === 'Global') {
      score += 8;
    } else {
      score -= 10;
    }

    if (category !== 'all') {
      if (record.category === category) {
        score += 22;
      } else {
        score -= 5;
      }
    }

    for (const tok of tokens) {
      if (hay.includes(tok)) {
        score += 12;
      }
    }

    // Prefer Burmese-relevant matches first, keep non-Myanmar noise lower so strict toggle demonstrates real filtering
    const hasMyanmar = /(myanmar|burmese|burma|[\u1000-\u109F])/i.test(hay);
    if (hasMyanmar) score += 6;

    return { record, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const top = scored.filter((item) => item.score > 0).slice(0, 10);
  if (top.length > 0) {
    return top.map(({ record }) => ({
      title: record.title,
      link: record.link,
      snippet: record.snippet,
      date: record.date,
    }));
  }

  return DEMO_SEARCH_RECORDS.slice(0, 8).map((record) => ({
    title: record.title,
    link: record.link,
    snippet: record.snippet,
    date: record.date,
  }));
}
