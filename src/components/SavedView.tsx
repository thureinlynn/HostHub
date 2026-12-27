import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Edit2,
  FolderPlus,
  Globe,
  Phone,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { getCategoryMeta } from '../data/categories';
import { UI_COPY, type LanguageCode } from '../data/i18n';
import { buildDetailHash } from '../routing/hashRouter';
import type { SavedFavorite } from '../types/auth';
import type { Listing } from '../types/listing';

interface SavedViewProps {
  savedListings: Listing[];
  favorites: SavedFavorite[];
  favoriteCategories: string[];
  language: LanguageCode;
  onNavigate: (hash: string) => void;
  onSaveWithCategory: (listingId: string, categoryLabel: string) => void;
  onUpdateFavoriteNote: (listingId: string, note: string) => void;
  onRemoveFavorite: (listingId: string) => void;
  onAddCategory: (label: string) => void;
  onRenameCategory: (oldLabel: string, newLabel: string) => void;
  onDeleteCategory: (label: string) => void;
}

export function SavedView({
  savedListings,
  favorites,
  favoriteCategories,
  language,
  onNavigate,
  onSaveWithCategory,
  onUpdateFavoriteNote,
  onRemoveFavorite,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
}: SavedViewProps) {
  const [activeFilter, setActiveFilter] = useState<string>('ALL');
  const [newFolderName, setNewFolderName] = useState('');
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const t = UI_COPY[language];
  const isMm = language === 'mm';

  const favMap = new Map<string, SavedFavorite>();
  for (const f of favorites) {
    favMap.set(f.listingId, f);
  }

  const countsByFolder: Record<string, number> = {};
  for (const item of savedListings) {
    const folder = favMap.get(item.id)?.categoryLabel || 'Favorites';
    countsByFolder[folder] = (countsByFolder[folder] || 0) + 1;
  }

  const filteredListings =
    activeFilter === 'ALL'
      ? savedListings
      : savedListings.filter(
          (item) => (favMap.get(item.id)?.categoryLabel || 'Favorites') === activeFilter,
        );

  const handleAddFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    onAddCategory(newFolderName.trim());
    setNewFolderName('');
  };

  const handleCommitRename = (oldLabel: string) => {
    if (editingValue.trim() && editingValue.trim() !== oldLabel) {
      onRenameCategory(oldLabel, editingValue.trim());
      if (activeFilter === oldLabel) {
        setActiveFilter(editingValue.trim());
      }
    }
    setEditingCategory(null);
    setEditingValue('');
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-snappy-enter">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t.savedTitle} ({savedListings.length})
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {t.savedSubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('#/')}
          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 btn-snappy cursor-pointer"
        >
          {t.backToSearch}
        </button>
      </div>

      {/* Category Folder Filter & Manager */}
      <section className="liquid-glass rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Favorite category folders">
            <button
              type="button"
              onClick={() => setActiveFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border btn-snappy cursor-pointer tabular-nums ${
                activeFilter === 'ALL'
                  ? 'bg-[#048A4B] border-[#048A4B] text-white'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {isMm ? 'အားလုံး' : 'All'} ({savedListings.length})
            </button>

            {favoriteCategories.map((catLabel) => {
              const isActive = activeFilter === catLabel;
              const isEditing = editingCategory === catLabel;

              if (isEditing) {
                return (
                  <div key={catLabel} className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-[#048A4B] rounded-xl px-2 py-1">
                    <input
                      type="text"
                      value={editingValue}
                      onChange={(e) => setEditingValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCommitRename(catLabel);
                        if (e.key === 'Escape') setEditingCategory(null);
                      }}
                      className="w-28 text-xs focus:outline-none bg-transparent"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleCommitRename(catLabel)}
                      aria-label="Save category rename"
                      className="text-[#048A4B] cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCategory(null)}
                      aria-label="Cancel category rename"
                      className="text-slate-400 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={catLabel}
                  className={`inline-flex items-center rounded-xl border text-xs font-semibold ${
                    isActive
                      ? 'bg-[#048A4B] border-[#048A4B] text-white'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveFilter(catLabel)}
                    className="px-3 py-1.5 cursor-pointer tabular-nums"
                  >
                    {catLabel} ({countsByFolder[catLabel] || 0})
                  </button>
                  {catLabel !== 'Favorites' && (
                    <div className="flex items-center pr-1.5 gap-0.5">
                      <button
                        type="button"
                        aria-label={`Rename ${catLabel}`}
                        onClick={() => {
                          setEditingCategory(catLabel);
                          setEditingValue(catLabel);
                        }}
                        className={`p-1 rounded-md cursor-pointer ${
                          isActive ? 'text-emerald-100 hover:text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                        }`}
                      >
                        <Edit2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${catLabel}`}
                        onClick={() => {
                          onDeleteCategory(catLabel);
                          if (activeFilter === catLabel) setActiveFilter('ALL');
                        }}
                        className={`p-1 rounded-md cursor-pointer ${
                          isActive ? 'text-emerald-100 hover:text-white' : 'text-slate-400 hover:text-[#DC2626]'
                        }`}
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddFolder} className="flex items-center gap-1.5">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder={isMm ? 'အမျိုးအစားသစ်...' : 'New category...'}
              aria-label="New favorite category name"
              className="h-8 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-[#048A4B]"
            />
            <button
              type="submit"
              className="h-8 px-3 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1 btn-snappy cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isMm ? 'ထည့်' : 'Add'}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Saved Businesses Grid with Direct Category Management & Notes */}
      {filteredListings.length === 0 ? (
        <div className="liquid-glass rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-slate-800 dark:text-white">
            {savedListings.length === 0
              ? isMm
                ? 'သိမ်းဆည်းထားသော လုပ်ငန်း မရှိသေးပါ'
                : 'No saved businesses yet'
              : `No saved businesses in "${activeFilter}" yet`}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Click &ldquo;Save&rdquo; on any listing card to add it to a category folder here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('#/')}
            className="mt-4 px-4 py-2 rounded-xl bg-[#048A4B] text-white text-xs font-semibold btn-snappy cursor-pointer"
          >
            Browse Directory
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredListings.map((item) => {
            const fav = favMap.get(item.id);
            const currentFolder = fav?.categoryLabel || 'Favorites';
            const catMeta = getCategoryMeta(item.category);
            const detailHref = buildDetailHash(item.slug);
            const isEditingNote = editingNoteId === item.id;

            return (
              <article
                key={item.id}
                data-testid="listing-card"
                className="liquid-glass rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {isMm ? (catMeta?.name_mm ?? item.category) : (catMeta?.name_en ?? item.category)} · {item.city}, {item.state}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100 tabular-nums shrink-0">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                      {item.avg_rating > 0 ? item.avg_rating.toFixed(1) : 'New'}
                    </span>
                  </div>

                  <h2 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    <a
                      href={detailHref}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(detailHref);
                      }}
                      className="hover:text-[#048A4B] dark:hover:text-emerald-400 transition-colors"
                    >
                      {isMm && item.name_mm ? item.name_mm : item.name_en}
                    </a>
                  </h2>

                  {item.address && (
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 truncate">
                      {item.address}
                    </p>
                  )}

                  {/* Quick contact pills if available */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
                    {item.phone && (
                      <a
                        href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex items-center gap-1 text-[#048A4B] dark:text-emerald-400 font-semibold hover:underline"
                      >
                        <Phone className="h-3 w-3" aria-hidden="true" />
                        <span>{item.phone}</span>
                      </a>
                    )}
                    {item.website && (
                      <a
                        href={item.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium hover:underline"
                      >
                        <Globe className="h-3 w-3" aria-hidden="true" />
                        <span>Website</span>
                      </a>
                    )}
                  </div>

                  {/* Personal Note per Saved Business */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                    {isEditingNote ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Add personal note..."
                          className="flex-1 h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-[#048A4B]"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateFavoriteNote(item.id, noteDraft);
                            setEditingNoteId(null);
                          }}
                          className="h-8 px-2.5 rounded-lg bg-[#048A4B] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(item.id);
                          setNoteDraft(fav?.note || '');
                        }}
                        className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white text-left cursor-pointer"
                      >
                        {fav?.note ? `Note: "${fav.note}" (Edit)` : '+ Add personal note'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Folder Reassignment + Actions */}
                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                  <select
                    aria-label={`Category folder for ${item.name_en}`}
                    value={currentFolder}
                    onChange={(e) => onSaveWithCategory(item.id, e.target.value)}
                    className="flex-1 min-w-0 h-8 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    {favoriteCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    aria-label={`Remove ${item.name_en} from saved`}
                    onClick={() => onRemoveFavorite(item.id)}
                    className="h-8 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#DC2626] hover:border-red-300 dark:hover:border-red-800 text-xs font-semibold btn-snappy cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <a
                    href={detailHref}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(detailHref);
                    }}
                    className="h-8 inline-flex items-center gap-1 px-3 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-[#048A4B] text-white text-xs font-semibold btn-snappy whitespace-nowrap"
                  >
                    <span>Open</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
