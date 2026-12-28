import type { LanguageCode } from '../data/i18n';

export type VersionComparison = 'up_to_date' | 'update_available' | 'ahead';

export interface GuideStep {
  id: string;
  icon: 'search' | 'regions' | 'saved' | 'install';
  eyebrow: string;
  title: string;
  description: string;
  tip: string;
}

/**
 * Compares two semver strings (e.g. "1.2.0" vs "1.3.0").
 * Returns "update_available" when latest > current.
 */
export function compareSemver(current: string, latest: string): VersionComparison {
  const parse = (raw: string): [number, number, number] => {
    const cleaned = raw.trim().replace(/^v/i, '').split('-')[0] || '0.0.0';
    const parts = cleaned.split('.').map((p) => {
      const n = Number.parseInt(p, 10);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    });
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  };

  const c = parse(current);
  const l = parse(latest);

  for (let i = 0; i < 3; i += 1) {
    if (l[i] > c[i]) return 'update_available';
    if (l[i] < c[i]) return 'ahead';
  }
  return 'up_to_date';
}

/**
 * Determines whether to auto-open the intro guide for a new user.
 * Honors ?autostart=1 so automated runs or deep links skip straight to the app.
 */
export function shouldShowIntroGuide(hasSeenFlag: boolean, searchString: string): boolean {
  if (hasSeenFlag) return false;
  try {
    const params = new URLSearchParams(searchString);
    if (params.get('autostart') === '1') return false;
  } catch {
    // Ignore malformed query strings and fall through to hasSeenFlag
  }
  return true;
}

/**
 * Formats byte counts into compact human-readable strings (e.g. "1.4 MB").
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

/**
 * Returns the 4-step bilingual onboarding intro guide.
 */
export function getGuideSteps(language: LanguageCode): GuideStep[] {
  if (language === 'mm') {
    return [
      {
        id: 'search',
        icon: 'search',
        eyebrow: 'အဆင့် ၁ / ၄',
        title: 'မြန်မာဝန်ဆောင်မှုများ အလွယ်တကူ ရှာဖွေပါ',
        description:
          'အစားအသောက်၊ ရှေ့နေ၊ ဆေးခန်း၊ အခွန် နှင့် ဘုန်းကြီးကျောင်းများကို မြန်မာ သို့မဟုတ် အင်္ဂလိပ်ဘာသာဖြင့် တစ်နေရာတည်းတွင် ရှာဖွေနိုင်ပါသည်။',
        tip: 'Search box ကိုနှိပ်လိုက်သည်နှင့် လူကြိုက်များသော အကြံပြုချက်များ အလိုအလျောက် ပေါ်လာပါမည်။',
      },
      {
        id: 'regions',
        icon: 'regions',
        eyebrow: 'အဆင့် ၂ / ၄',
        title: 'လုပ်ငန်း စာမျက်နှာများ ကြည့်ရှုပြီး ဖန်တီးပါ',
        description:
          'Pages တဘ်မှတစ်ဆင့် အမေရိကန်တစ်ဝှမ်းရှိ မြန်မာလုပ်ငန်းများကို အောက်သို့ဆွဲကြည့်၍ ရှာဖွေနိုင်ပြီး သင့်လုပ်ငန်းစာမျက်နှာကိုလည်း ကိုယ်တိုင်ထည့်သွင်းနိုင်ပါသည်။',
        tip: 'စာမျက်နှာအသစ် ဖန်တီးရန် Pages အပေါ်ပိုင်းရှိ Create Page ခလုတ်ကို နှိပ်ပါ။',
      },
      {
        id: 'saved',
        icon: 'saved',
        eyebrow: 'အဆင့် ၃ / ၄',
        title: 'သိမ်းဆည်းမှုနှင့် သုံးသပ်ချက်များ ပေးပါ',
        description:
          'နှစ်သက်ရာ လုပ်ငန်းများကို ဖိုင်တွဲ (Category) ခွဲ၍ သိမ်းဆည်းနိုင်ပြီး ကြယ်ပွင့်အဆင့်သတ်မှတ်ချက်နှင့် မှတ်ချက်များ ရေးသားနိုင်ပါသည်။',
        tip: 'Google သို့မဟုတ် Email ဖြင့် အကောင့်ဖွင့်ပြီး ပါဝင်ကူညီနိုင်ပါသည်။',
      },
      {
        id: 'install',
        icon: 'install',
        eyebrow: 'အဆင့် ၄ / ၄',
        title: 'HostHub ကို App အဖြစ် ထည့်သွင်းအသုံးပြုပါ',
        description:
          'ဖုန်း သို့မဟုတ် ကွန်ပျူတာ Home Screen ပေါ်သို့ တိုက်ရိုက် Install လုပ်ထားပါက မြန်ဆန်စွာ ဖွင့်လှစ်နိုင်ပြီး အော့ဖ်လိုင်းတွင်ပါ ကြည့်ရှုနိုင်ပါမည်။',
        tip: 'Settings ထဲတွင် Version စစ်ဆေးခြင်း၊ Cache ရှင်းခြင်းနှင့် ဤလမ်းညွှန်ကို အချိန်မရွေး ပြန်ဖွင့်နိုင်ပါသည်။',
      },
    ];
  }

  return [
    {
      id: 'search',
      icon: 'search',
      eyebrow: 'Step 1 of 4',
      title: 'Search Burmese Services Instantly',
      description:
        'Find Burmese-speaking restaurants, groceries, lawyers, doctors, tax pros, and monasteries across the US using English or Myanmar keywords.',
      tip: 'Tap the search bar anytime to see instant preloaded suggestions.',
    },
    {
      id: 'regions',
      icon: 'regions',
      eyebrow: 'Step 2 of 4',
      title: 'Browse Business Pages & Add Yours',
      description:
        'Scroll through Burmese businesses across the US in the Pages tab, filter by state or category, or create a page for your own business.',
      tip: 'Tap Create Page at the top of Pages anytime to list and manage your business.',
    },
    {
      id: 'saved',
      icon: 'saved',
      eyebrow: 'Step 3 of 4',
      title: 'Save Favorites & Share Reviews',
      description:
        'Bookmark businesses into custom folders with personal notes, rate places with stars, and help the community with honest reviews.',
      tip: 'Sign in with one-click Google or Email to earn community points.',
    },
    {
      id: 'install',
      icon: 'install',
      eyebrow: 'Step 4 of 4',
      title: 'Install HostHub Like a Native App',
      description:
        'Add HostHub straight to your phone or desktop home screen for quick launch, full-screen focus, and offline access to cached listings.',
      tip: 'Reopen this guide, check for updates, or clear cache anytime in Settings.',
    },
  ];
}
