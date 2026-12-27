import { ArrowRight, Globe } from 'lucide-react';
import { UI_COPY, type LanguageCode } from '../data/i18n';
import type { CategoryId } from '../types/listing';
import type { StateInfo } from '../types/state';

interface ExploreCardItem {
  id: string;
  title_en: string;
  title_mm: string;
  subtitle_en: string;
  subtitle_mm: string;
  image: string;
  alt: string;
  imageClass?: string;
  category?: CategoryId | 'all';
  action: 'category' | 'states';
}

const EXPLORE_ITEMS: ExploreCardItem[] = [
  {
    id: 'explore-food',
    title_en: 'Mohinga & Tea Houses',
    title_mm: 'မုန့်ဟင်းခါး နှင့် လက်ဖက်ရည်',
    subtitle_en: 'Restaurants · Cafes',
    subtitle_mm: 'စားသောက်ဆိုင် · ကဖေး',
    image: '/src/assets/images/flat_human_food_1798412606259.jpg',
    alt: 'Flat design illustration of smiling Burmese friends sharing mohinga and tea leaf salad',
    category: 'food',
    action: 'category',
  },
  {
    id: 'explore-grocery',
    title_en: 'Burmese Markets',
    title_mm: 'မြန်မာကုန်စုံဆိုင်များ',
    subtitle_en: 'Laphet · Spices',
    subtitle_mm: 'လက်ဖက် · ဟင်းခတ်',
    image: '/src/assets/images/flat_human_market_1798412607933.jpg',
    alt: 'Flat design illustration of a Burmese grocer and shopper holding fresh greens and spices',
    category: 'grocery',
    action: 'category',
  },
  {
    id: 'explore-monastery',
    title_en: 'Monasteries & Faith',
    title_mm: 'ဘုန်းကြီးကျောင်း နှင့် ဘာသာရေး',
    subtitle_en: 'Dhamma · Youth',
    subtitle_mm: 'တရားစခန်း · လူငယ်',
    image: '/src/assets/images/flat_human_community_1798412606881.jpg',
    alt: 'Flat design illustration of Burmese community members outside a golden monastery courtyard',
    category: 'monastery-faith',
    action: 'category',
  },
  {
    id: 'explore-hubs',
    title_en: 'All US Regions',
    title_mm: 'အမေရိကန် ဒေသများ',
    subtitle_en: '50 Regions · Coast to Coast',
    subtitle_mm: 'ဒေသ ၅၀ · တစ်နိုင်ငံလုံး',
    image: '/src/assets/images/flat_human_hubs_1798412608646.jpg',
    alt: 'Flat design illustration of neighbors exploring local shops and a US map with pins',
    imageClass: 'scale-110',
    action: 'states',
  },
];

interface ExploreVisualsProps {
  selectedState: string;
  selectedCategory: CategoryId | 'all';
  states: StateInfo[];
  language: LanguageCode;
  onSelectCategory: (cat: CategoryId | 'all') => void;
  onSelectState: (code: string) => void;
  onOpenStatesDirectory: () => void;
}

export function ExploreVisuals({
  selectedState,
  selectedCategory,
  states,
  language,
  onSelectCategory,
  onSelectState,
  onOpenStatesDirectory,
}: ExploreVisualsProps) {
  const activeStates = states.filter((s) => s.status === 'active');
  const t = UI_COPY[language];
  const isMm = language === 'mm';

  return (
    <section
      aria-labelledby="explore-visuals-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-1 space-y-3"
    >
      <div className="flex items-center justify-between gap-4">
        <h2
          id="explore-visuals-heading"
          className="font-display text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 tracking-tight"
        >
          {t.exploreHeading}
        </h2>

        <button
          type="button"
          onClick={onOpenStatesDirectory}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#048A4B] hover:text-[#048A4B] dark:hover:text-emerald-400 btn-snappy whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Globe className="h-3.5 w-3.5 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
          <span>{t.view50States}</span>
        </button>
      </div>

      {/* Smaller White-Background Flat Design Illustration Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {EXPLORE_ITEMS.map((item) => {
          const isSelected = item.action === 'category' && item.category === selectedCategory;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={item.id}
              onClick={() => {
                if (item.action === 'states') {
                  onOpenStatesDirectory();
                } else if (item.category) {
                  onSelectCategory(item.category);
                }
              }}
              className={`group bg-white dark:bg-slate-900 rounded-2xl p-2.5 flex items-center gap-3 text-left border btn-snappy cursor-pointer ${
                isSelected
                  ? 'border-[#048A4B] ring-2 ring-[#048A4B]/20 shadow-sm'
                  : 'border-slate-200/90 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 shadow-xs'
              }`}
            >
              <div className="w-16 h-16 rounded-xl bg-white border border-slate-100 dark:border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                <img
                  src={item.image}
                  alt={item.alt}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 ${item.imageClass ?? ''}`}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {isMm ? item.title_mm : item.title_en}
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-[#048A4B] dark:text-emerald-400 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {isMm ? item.subtitle_mm : item.subtitle_en}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Lightweight Active Regions Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-2 flex items-center gap-1.5 overflow-x-auto shadow-xs">
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 pl-2 pr-1">
          {t.activeHubs} ({activeStates.length}):
        </span>
        <button
          type="button"
          onClick={() => onSelectState('ALL')}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold btn-snappy whitespace-nowrap shrink-0 cursor-pointer ${
            selectedState === 'ALL'
              ? 'bg-[#048A4B] text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700'
          }`}
        >
          {t.allStatesChip}
        </button>
        {activeStates.map((st) => {
          const isCurrent = selectedState === st.code;
          return (
            <button
              key={st.code}
              type="button"
              onClick={() => onSelectState(st.code)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium btn-snappy whitespace-nowrap shrink-0 cursor-pointer ${
                isCurrent
                  ? 'bg-[#048A4B] text-white font-semibold'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700'
              }`}
            >
              <span className="font-mono font-bold mr-1">{st.code}</span>
              <span>{isMm ? st.name_mm : st.name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
