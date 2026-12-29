import { Bookmark, CheckCircle2, Download, LayoutGrid } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import { getCategoryTheme } from '../data/categoryThemes';
import { UI_COPY, type LanguageCode } from '../data/i18n';
import type { CategoryId, SortOption } from '../types/listing';

interface FilterBarProps {
  selectedCategory: CategoryId | 'all';
  verifiedOnly: boolean;
  savedOnly: boolean;
  sort: SortOption;
  language: LanguageCode;
  resultCount: number;
  categoryCounts: Record<string, number>;
  onCategoryChange: (cat: CategoryId | 'all') => void;
  onToggleVerified: () => void;
  onToggleSaved: () => void;
  onSortChange: (sort: SortOption) => void;
  onExportJson: () => void;
}

export function FilterBar({
  selectedCategory,
  verifiedOnly,
  savedOnly,
  sort,
  language,
  resultCount,
  categoryCounts,
  onCategoryChange,
  onToggleVerified,
  onToggleSaved,
  onSortChange,
  onExportJson,
}: FilterBarProps) {
  const t = UI_COPY[language];
  const isMm = language === 'mm';

  return (
    <div className="liquid-glass rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Category Chips with Icons & Category Themes */}
      <div
        role="group"
        aria-label="Service Categories"
        className="flex flex-nowrap overflow-x-auto pb-1.5 sm:pb-0 sm:flex-wrap sm:overflow-visible items-center gap-2"
      >
        <button
          type="button"
          onClick={() => onCategoryChange('all')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border btn-snappy whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-[#048A4B] border-[#048A4B] text-white shadow-xs'
              : 'bg-white/85 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
          }`}
        >
          <LayoutGrid
            className={`h-3.5 w-3.5 shrink-0 ${selectedCategory === 'all' ? 'text-white' : 'text-[#048A4B] dark:text-emerald-400'}`}
            aria-hidden="true"
          />
          <span>{t.allCategories}</span>
        </button>

        {CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat.id;
          const count = categoryCounts[cat.id] ?? 0;
          const theme = getCategoryTheme(cat.id);
          const Icon = theme.icon;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onCategoryChange(cat.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border btn-snappy whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? `${theme.activeChip} font-semibold`
                  : `bg-white/85 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 ${theme.inactiveChipHover}`
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-white' : theme.iconColor}`}
                aria-hidden="true"
              />
              <span>{isMm ? cat.name_mm : cat.name_en}</span>
              <span className={`ml-0.5 tabular-nums ${isActive ? 'text-white/85' : 'text-slate-400 dark:text-slate-400'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Facet Toggles + Sort + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/70 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm text-slate-700 dark:text-slate-200 font-semibold tabular-nums mr-1">
            {resultCount} {resultCount === 1 ? t.servicesSingular : t.servicesPlural}
          </span>

          <button
            type="button"
            aria-pressed={verifiedOnly}
            onClick={onToggleVerified}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border btn-snappy whitespace-nowrap cursor-pointer ${
              verifiedOnly
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                : 'bg-white/80 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.verifiedOnly}</span>
          </button>

          <button
            type="button"
            aria-pressed={savedOnly}
            onClick={onToggleSaved}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border btn-snappy whitespace-nowrap cursor-pointer ${
              savedOnly
                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                : 'bg-white/80 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.savedOnly}</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="hosthub-sort-select" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.sortLabel}
          </label>
          <select
            id="hosthub-sort-select"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            className="h-9 px-3 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/85 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#048A4B] cursor-pointer"
          >
            <option value="relevance">Relevance</option>
            <option value="highest-points">Highest Points</option>
            <option value="most-reviewed">Most Reviewed</option>
            <option value="highest-rated">Highest Rated</option>
          </select>

          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/85 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-100 btn-snappy whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.exportJson}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
