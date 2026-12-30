import {
  Briefcase,
  Home,
  LayoutGrid,
  Newspaper,
  Scale,
  Stethoscope,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { UI_COPY } from '../i18n/translations';
import type { CategoryId, UiLanguage } from '../types/search';
import { CATEGORY_DEFINITIONS } from '../utils/myanmarFilter';

interface CategoryChipsProps {
  activeCategory: CategoryId;
  uiLanguage: UiLanguage;
  onSelectCategory: (category: CategoryId) => void;
  variant?: 'home' | 'bar';
}

const CATEGORY_STYLE_MAP: Record<
  CategoryId,
  {
    icon: LucideIcon;
    iconBg: string;
    iconColor: string;
    activeGrad: string;
    hoverBorder: string;
  }
> = {
  all: {
    icon: LayoutGrid,
    iconBg: 'bg-teal-100/90 dark:bg-teal-950/80',
    iconColor: 'text-teal-600 dark:text-teal-400',
    activeGrad:
      'bg-gradient-to-r from-teal-600 to-emerald-600 text-white border-transparent shadow-md shadow-teal-600/25',
    hoverBorder: 'hover:border-teal-300 dark:hover:border-teal-700',
  },
  lawyers: {
    icon: Scale,
    iconBg: 'bg-indigo-100/90 dark:bg-indigo-950/80',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    activeGrad:
      'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-transparent shadow-md shadow-indigo-600/25',
    hoverBorder: 'hover:border-indigo-300 dark:hover:border-indigo-700',
  },
  doctors: {
    icon: Stethoscope,
    iconBg: 'bg-rose-100/90 dark:bg-rose-950/80',
    iconColor: 'text-rose-600 dark:text-rose-400',
    activeGrad:
      'bg-gradient-to-r from-rose-600 to-pink-600 text-white border-transparent shadow-md shadow-rose-600/25',
    hoverBorder: 'hover:border-rose-300 dark:hover:border-rose-700',
  },
  housing: {
    icon: Home,
    iconBg: 'bg-amber-100/90 dark:bg-amber-950/80',
    iconColor: 'text-amber-600 dark:text-amber-400',
    activeGrad:
      'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-transparent shadow-md shadow-amber-500/25',
    hoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700',
  },
  jobs: {
    icon: Briefcase,
    iconBg: 'bg-sky-100/90 dark:bg-sky-950/80',
    iconColor: 'text-sky-600 dark:text-sky-400',
    activeGrad:
      'bg-gradient-to-r from-sky-600 to-blue-600 text-white border-transparent shadow-md shadow-sky-600/25',
    hoverBorder: 'hover:border-sky-300 dark:hover:border-sky-700',
  },
  food: {
    icon: Utensils,
    iconBg: 'bg-orange-100/90 dark:bg-orange-950/80',
    iconColor: 'text-orange-600 dark:text-orange-400',
    activeGrad:
      'bg-gradient-to-r from-orange-500 to-red-500 text-white border-transparent shadow-md shadow-orange-500/25',
    hoverBorder: 'hover:border-orange-300 dark:hover:border-orange-700',
  },
  news: {
    icon: Newspaper,
    iconBg: 'bg-violet-100/90 dark:bg-violet-950/80',
    iconColor: 'text-violet-600 dark:text-violet-400',
    activeGrad:
      'bg-gradient-to-r from-violet-600 to-purple-600 text-white border-transparent shadow-md shadow-violet-600/25',
    hoverBorder: 'hover:border-violet-300 dark:hover:border-violet-700',
  },
};

export function CategoryChips({
  activeCategory,
  uiLanguage,
  onSelectCategory,
  variant = 'home',
}: CategoryChipsProps) {
  const labels = UI_COPY[uiLanguage].categories;

  return (
    <div
      role="tablist"
      aria-label="Search categories"
      className={
        variant === 'home'
          ? 'flex flex-wrap items-center justify-center gap-2.5'
          : 'flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5'
      }
    >
      {CATEGORY_DEFINITIONS.map((cat) => {
        const isActive = activeCategory === cat.id;
        const style = CATEGORY_STYLE_MAP[cat.id];
        const Icon = style.icon;

        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-testid={`category-chip-${cat.id}`}
            onClick={() => onSelectCategory(cat.id)}
            className={`group whitespace-nowrap shrink-0 inline-flex items-center gap-2 rounded-xl font-medium border transition-all duration-150 cursor-pointer active:scale-[0.97] myanmar-text ${
              variant === 'home'
                ? 'pl-2 pr-3.5 py-1.5 text-xs sm:text-[13px] min-h-[40px]'
                : 'pl-1.5 pr-3 py-1 text-xs min-h-[36px]'
            } ${
              isActive
                ? style.activeGrad
                : `bg-white/95 dark:bg-[#111824]/95 text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-slate-800 shadow-2xs hover:-translate-y-0.5 hover:shadow-sm ${style.hoverBorder}`
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-flex items-center justify-center rounded-lg transition-colors ${
                variant === 'home' ? 'w-7 h-7' : 'w-6 h-6'
              } ${
                isActive
                  ? 'bg-white/20 text-white'
                  : `${style.iconBg} ${style.iconColor}`
              }`}
            >
              <Icon className={variant === 'home' ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
            </span>
            <span>{labels[cat.id]}</span>
          </button>
        );
      })}
    </div>
  );
}
