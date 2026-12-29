import { useState } from 'react';
import { ArrowRight, Bookmark, Check, CheckCircle2, FolderPlus, Star } from 'lucide-react';
import { getCategoryMeta } from '../data/categories';
import { getCategoryTheme } from '../data/categoryThemes';
import type { LanguageCode } from '../data/i18n';
import { buildDetailHash } from '../routing/hashRouter';
import type { Listing } from '../types/listing';
import { CategoryIllustration } from './CategoryIllustration';

interface ListingCardProps {
  listing: Listing;
  savedCategory: string | null;
  favoriteCategories: string[];
  language: LanguageCode;
  displayRating: number;
  displayReviewCount: number;
  onSaveWithCategory: (id: string, categoryLabel: string) => void;
  onRemoveFavorite: (id: string) => void;
  onNavigate: (hash: string) => void;
}

export function ListingCard({
  listing,
  savedCategory,
  favoriteCategories,
  language,
  displayRating,
  displayReviewCount,
  onSaveWithCategory,
  onRemoveFavorite,
  onNavigate,
}: ListingCardProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [customCat, setCustomCat] = useState('');

  const categoryMeta = getCategoryMeta(listing.category);
  const theme = getCategoryTheme(listing.category);
  const CategoryIcon = theme.icon;
  const detailHref = buildDetailHash(listing.slug);
  const isSaved = Boolean(savedCategory);
  const isMm = language === 'mm';

  const handleQuickCustomSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCat.trim()) return;
    onSaveWithCategory(listing.id, customCat.trim());
    setCustomCat('');
    setPickerOpen(false);
  };

  return (
    <article
      data-testid="listing-card"
      data-category={listing.category}
      className={`group relative rounded-2xl border overflow-hidden flex flex-col justify-between shadow-xs hover:-translate-y-0.5 transition-all duration-150 ${theme.cardSurface}`}
    >
      {/* Faded Category Illustration Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute inset-0 opacity-[0.26] dark:opacity-[0.20] transition-opacity duration-300 group-hover:opacity-[0.34] dark:group-hover:opacity-[0.28]">
          <CategoryIllustration
            categoryId={listing.category}
            className="scale-[1.02] transition-transform duration-500 group-hover:scale-[1.06]"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/85 to-transparent dark:from-slate-900 dark:via-slate-900/85 dark:to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-white via-white/30 to-transparent dark:from-slate-900 dark:via-slate-900/35 dark:to-transparent" />
      </div>

      <div className="relative z-10 p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Clean unboxed 1-line category-themed kicker metadata */}
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5 min-w-0">
              <CategoryIcon className={`h-3.5 w-3.5 shrink-0 ${theme.iconColor}`} aria-hidden="true" />
              <span className={`font-semibold truncate ${theme.kickerText}`}>
                {isMm ? (categoryMeta?.name_mm ?? listing.category) : (categoryMeta?.name_en ?? listing.category)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {listing.city}, {listing.state}
              </span>
            </div>

            <div className="shrink-0">
              {listing.verified ? (
                <span className="inline-flex items-center gap-1 text-[#048A4B] dark:text-emerald-400 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isMm ? 'အတည်ပြုပြီး' : 'Verified'}</span>
                </span>
              ) : (
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  {listing.is_sample ? 'Sample' : 'Unverified'}
                </span>
              )}
            </div>
          </div>

          {/* Title */}
          <h2 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
            <a
              href={detailHref}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(detailHref);
              }}
              className="hover:text-[#048A4B] dark:hover:text-emerald-400 transition-colors"
            >
              {isMm && listing.name_mm ? listing.name_mm : listing.name_en}
            </a>
          </h2>

          {listing.name_mm && (
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
              {isMm ? listing.name_en : listing.name_mm}
            </p>
          )}

          {/* Address & Hours */}
          <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {listing.address && <p className="truncate">{listing.address}</p>}
            {listing.hours && <p className="text-slate-500 dark:text-slate-400">{listing.hours}</p>}
          </div>

          {/* Unboxed inline languages & tags */}
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {listing.languages.join(' · ')}
            </span>
            {listing.tags.length > 0 && (
              <>
                <span className="mx-1.5 text-slate-300 dark:text-slate-600" aria-hidden="true">|</span>
                <span>{listing.tags.slice(0, 4).join(' · ')}</span>
              </>
            )}
          </div>
        </div>

        {/* Footer Metrics + Category-Themed Actions */}
        <div className="mt-5 pt-3.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 tabular-nums">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
              <span>{displayRating > 0 ? displayRating.toFixed(1) : 'New'}</span>
            </span>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
            <span>{displayReviewCount}</span>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
            <span className="font-mono text-slate-600 dark:text-slate-400">{listing.base_points} pts</span>
          </div>

          <div className="relative flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-pressed={isSaved}
              aria-label={isSaved ? `Saved ${listing.name_en} in ${savedCategory}` : `Save ${listing.name_en}`}
              onClick={() => setPickerOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border btn-snappy cursor-pointer max-w-[130px] ${
                isSaved
                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                  : 'bg-white/85 dark:bg-slate-800/85 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 shrink-0 ${isSaved ? 'fill-amber-500 text-amber-600 dark:text-amber-400' : ''}`}
                aria-hidden="true"
              />
              <span className="truncate">{isSaved ? savedCategory : isMm ? 'သိမ်းရန်' : 'Save'}</span>
            </button>

            {pickerOpen && (
              <div className="absolute right-0 bottom-10 z-30 w-56 liquid-glass-strong rounded-2xl p-2.5 shadow-xl animate-snappy-enter text-xs">
                <div className="px-2 py-1 font-bold text-slate-700 dark:text-slate-200">
                  Save to Category
                </div>
                <div className="mt-1 space-y-1 max-h-40 overflow-y-auto">
                  {favoriteCategories.map((catLabel) => {
                    const selected = savedCategory === catLabel;
                    return (
                      <button
                        key={catLabel}
                        type="button"
                        onClick={() => {
                          onSaveWithCategory(listing.id, catLabel);
                          setPickerOpen(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between text-left font-medium btn-snappy cursor-pointer ${
                          selected
                            ? 'bg-[#048A4B] text-white'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span className="truncate">{catLabel}</span>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={handleQuickCustomSave} className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700 flex gap-1">
                  <input
                    type="text"
                    value={customCat}
                    onChange={(e) => setCustomCat(e.target.value)}
                    placeholder="New folder..."
                    className="flex-1 min-w-0 h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] focus:outline-none focus:border-[#048A4B]"
                  />
                  <button
                    type="submit"
                    aria-label="Add category folder"
                    className="h-7 px-2 rounded-lg bg-[#048A4B] text-white cursor-pointer"
                  >
                    <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>

                {isSaved && (
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveFavorite(listing.id);
                      setPickerOpen(false);
                    }}
                    className="mt-1.5 w-full py-1.5 rounded-lg text-[11px] font-semibold text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                  >
                    Remove from Saved
                  </button>
                )}
              </div>
            )}

            <a
              href={detailHref}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(detailHref);
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold btn-snappy whitespace-nowrap ${theme.primaryBtn}`}
            >
              <span>{isMm ? 'အသေးစိတ်' : 'Details'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
