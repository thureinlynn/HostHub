import type { CategoryId } from '../types/search';
import { CATEGORY_DEFINITIONS } from '../utils/myanmarFilter';

interface CategoryChipsProps {
  activeCategory: CategoryId;
  onSelectCategory: (category: CategoryId) => void;
  variant?: 'home' | 'bar';
}

export function CategoryChips({
  activeCategory,
  onSelectCategory,
  variant = 'home',
}: CategoryChipsProps) {
  return (
    <div
      role="tablist"
      aria-label="Search categories"
      className={
        variant === 'home'
          ? 'flex flex-wrap items-center justify-center gap-2'
          : 'flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5'
      }
    >
      {CATEGORY_DEFINITIONS.map((cat) => {
        const isActive = activeCategory === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-testid={`category-chip-${cat.id}`}
            onClick={() => onSelectCategory(cat.id)}
            className={`whitespace-nowrap shrink-0 rounded-lg font-medium transition-colors cursor-pointer myanmar-text ${
              variant === 'home'
                ? 'px-3.5 py-2 text-xs sm:text-[13px] min-h-[40px]'
                : 'px-3 py-1.5 text-xs min-h-[36px]'
            } ${
              isActive
                ? 'bg-teal-700 text-white dark:bg-teal-600 dark:text-white shadow-xs'
                : 'bg-white dark:bg-[#121820] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            {cat.label}
          </button>
        );
      })}
    </div>
  );
}
