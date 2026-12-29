import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Globe,
  Languages,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Share2,
  Star,
  ThumbsUp,
} from 'lucide-react';
import { getCategoryMeta } from '../data/categories';
import { getCategoryTheme } from '../data/categoryThemes';
import { UI_COPY, type LanguageCode } from '../data/i18n';
import { buildDetailHash } from '../routing/hashRouter';
import { getSimilarListings } from '../search/ranking';
import type { UserAccount } from '../types/auth';
import type { Review, SuggestedEdit } from '../types/community';
import type { Listing } from '../types/listing';
import { CategoryIllustration } from './CategoryIllustration';
import { UserAvatar } from './UserAvatar';

interface ListingDetailProps {
  listing: Listing;
  allStateListings: Listing[];
  savedCategory: string | null;
  favoriteCategories: string[];
  currentUser: UserAccount | null;
  language: LanguageCode;
  reviews: Review[];
  votedReviewIds: string[];
  suggestedEdits: SuggestedEdit[];
  onBack: () => void;
  onNavigate: (hash: string) => void;
  onSaveWithCategory: (id: string, categoryLabel: string) => void;
  onRemoveFavorite: (id: string) => void;
  onAddReview: (input: {
    listing_id: string;
    user_id?: string;
    author_name: string;
    author_avatar?: string;
    rating: number;
    comment: string;
  }) => void;
  onVoteHelpful: (reviewId: string) => void;
  onOpenSuggestEdit: () => void;
  onEditMyPage?: () => void;
  onOpenAuthModal: () => void;
}

const STAR_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

export function ListingDetail({
  listing,
  allStateListings,
  savedCategory,
  favoriteCategories,
  currentUser,
  language,
  reviews,
  votedReviewIds,
  suggestedEdits,
  onBack,
  onNavigate,
  onSaveWithCategory,
  onRemoveFavorite,
  onAddReview,
  onVoteHelpful,
  onOpenSuggestEdit,
  onEditMyPage,
  onOpenAuthModal,
}: ListingDetailProps) {
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [mapEmbedFailed, setMapEmbedFailed] = useState(false);
  const [selectedSaveFolder, setSelectedSaveFolder] = useState(
    savedCategory || favoriteCategories[0] || 'Favorites',
  );

  const categoryMeta = getCategoryMeta(listing.category);
  const theme = getCategoryTheme(listing.category);
  const CategoryIcon = theme.icon;
  const t = UI_COPY[language];
  const isMm = language === 'mm';
  const isSaved = Boolean(savedCategory);

  const aggregatedRating = listing.avg_rating || 0;
  const aggregatedCount = listing.review_count || 0;

  const similarServices = useMemo(
    () => getSimilarListings(listing, allStateListings, 3),
    [listing, allStateListings],
  );

  const hasCoordinates =
    typeof listing.lat === 'number' &&
    typeof listing.lng === 'number' &&
    Number.isFinite(listing.lat) &&
    Number.isFinite(listing.lng);

  const mapQuery = hasCoordinates
    ? `${listing.lat},${listing.lng}`
    : listing.address
      ? listing.address
      : `${listing.city}, ${listing.state}`;

  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=15&output=embed`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery)}`;

  const handleCopyShareLink = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : buildDetailHash(listing.slug);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim() || comment.trim().length < 5) {
      setReviewError('Please enter a short review (at least 5 characters).');
      return;
    }
    setReviewError('');
    onAddReview({
      listing_id: listing.id,
      user_id: currentUser?.uid,
      author_name: currentUser?.displayName || authorName.trim() || 'Community Member',
      author_avatar: currentUser?.photoURL,
      rating,
      comment: comment.trim(),
    });
    setComment('');
    setAuthorName('');
    setRating(5);
  };

  const hasAnyContact = Boolean(
    listing.phone || listing.website || listing.facebook || listing.instagram || listing.telegram,
  );

  const activeStarValue = hoverRating ?? rating;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-snappy-enter">
      {/* Top Breadcrumb + Categorized Save */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t.backToSearch}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 btn-snappy cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copiedShare ? 'Link Copied' : 'Share Link'}</span>
          </button>

          <select
            aria-label="Favorite category folder"
            value={selectedSaveFolder}
            onChange={(e) => {
              const nextFolder = e.target.value;
              setSelectedSaveFolder(nextFolder);
              if (isSaved) {
                onSaveWithCategory(listing.id, nextFolder);
              }
            }}
            className="h-8 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {favoriteCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-pressed={isSaved}
            onClick={() =>
              isSaved
                ? onRemoveFavorite(listing.id)
                : onSaveWithCategory(listing.id, selectedSaveFolder)
            }
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold btn-snappy cursor-pointer ${
              isSaved
                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                : `${theme.primaryBtn} border-transparent`
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-amber-500 text-amber-600' : ''}`} aria-hidden="true" />
            <span>{isSaved ? `Saved · ${savedCategory}` : 'Save Favorite'}</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-8">
          <section
            data-testid="detail-hero-card"
            data-category={listing.category}
            className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-xs overflow-hidden ${theme.detailRing}`}
          >
            {/* Category-Themed Flat / Material Illustration Hero Banner */}
            <div className={`relative h-56 sm:h-64 w-full overflow-hidden ${theme.bannerBg}`}>
              <CategoryIllustration categoryId={listing.category} />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t ${theme.detailScrim}`}
              />
              <div
                className={`absolute bottom-4 left-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl shadow-sm text-xs font-semibold ${theme.iconBadge} bg-white/95 dark:bg-slate-900/90 backdrop-blur-xs`}
              >
                <CategoryIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isMm ? (categoryMeta?.name_mm ?? listing.category) : (categoryMeta?.name_en ?? listing.category)}
                </span>
              </div>
            </div>

            <div className="p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`font-semibold ${theme.kickerText}`}>
                    {listing.city}, {listing.state}
                  </span>
                </div>

                {listing.verified ? (
                  <span className="inline-flex items-center gap-1 text-[#048A4B] dark:text-emerald-400 font-semibold">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Verified Listing</span>
                  </span>
                ) : (
                  <span className="text-amber-800 dark:text-amber-400 font-semibold">
                    {listing.is_sample ? 'Sample Placeholder · Unverified' : 'Community Unverified'}
                  </span>
                )}
              </div>

              <h1 className="mt-2.5 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {isMm && listing.name_mm ? listing.name_mm : listing.name_en}
              </h1>
            {listing.name_mm && (
              <p className="mt-1.5 text-base sm:text-lg text-slate-600 dark:text-slate-300 font-medium">
                {isMm ? listing.name_en : listing.name_mm}
              </p>
            )}

            {/* Key Metrics Strip */}
            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-slate-700 dark:text-slate-200 tabular-nums pb-5 border-b border-slate-200/70 dark:border-slate-800">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />
                <span>{aggregatedRating > 0 ? aggregatedRating.toFixed(1) : 'No ratings yet'}</span>
              </span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span>{aggregatedCount} reviews</span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-400">{listing.base_points} base pts</span>
            </div>

            {/* Structured Attributes */}
            <dl className="mt-5 space-y-3 text-sm">
              {listing.address && (
                <div className="flex items-start gap-3">
                  <dt className="shrink-0 text-slate-400 mt-0.5">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">Address</span>
                  </dt>
                  <dd className="text-slate-800 dark:text-slate-200">{listing.address}</dd>
                </div>
              )}

              {listing.hours && (
                <div className="flex items-start gap-3">
                  <dt className="shrink-0 text-slate-400 mt-0.5">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">Hours</span>
                  </dt>
                  <dd className="text-slate-700 dark:text-slate-300">{listing.hours}</dd>
                </div>
              )}

              <div className="flex items-start gap-3">
                <dt className="shrink-0 text-slate-400 mt-0.5">
                  <Languages className="h-4 w-4" aria-hidden="true" />
                  <span className="sr-only">Languages</span>
                </dt>
                <dd className="text-slate-700 dark:text-slate-300">{listing.languages.join(' · ')}</dd>
              </div>

              {listing.tags.length > 0 && (
                <div className="pt-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 mr-2">Tags:</span>
                  <span>{listing.tags.join(' · ')}</span>
                </div>
              )}

              {listing.source_url && (
                <div className="pt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Source:</span>
                  <a
                    href={listing.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#048A4B] dark:text-emerald-400 hover:underline inline-flex items-center gap-1 truncate max-w-md"
                  >
                    <span className="truncate">{listing.source_url}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              )}
            </dl>

            {/* Contact & Official Links */}
            <div className="mt-6 pt-5 border-t border-slate-200/70 dark:border-slate-800">
              <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
                Contact &amp; Official Links
              </h2>

              {hasAnyContact ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  {listing.phone && (
                    <a
                      href={`tel:${listing.phone.replace(/[^\d+]/g, '')}`}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold btn-snappy whitespace-nowrap ${theme.primaryBtn}`}
                    >
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Call {listing.phone}</span>
                    </a>
                  )}

                  {listing.website && (
                    <a
                      href={listing.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold btn-snappy whitespace-nowrap"
                    >
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Website</span>
                    </a>
                  )}

                  {listing.facebook && (
                    <a
                      href={listing.facebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold btn-snappy whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Facebook</span>
                    </a>
                  )}

                  {listing.instagram && (
                    <a
                      href={listing.instagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold btn-snappy whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Instagram</span>
                    </a>
                  )}

                  {listing.telegram && (
                    <a
                      href={listing.telegram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:bg-white dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold btn-snappy whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Telegram</span>
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No verified phone or social links on file yet. Help the community by suggesting an update below.
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                {currentUser && listing.createdBy === currentUser.uid && onEditMyPage && (
                  <button
                    type="button"
                    data-testid="detail-edit-my-page-btn"
                    onClick={onEditMyPage}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-[#048A4B] text-white text-xs font-semibold btn-snappy cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isMm ? 'ကျွန်ုပ်၏ စာမျက်နှာ ပြင်ဆင်မည်' : 'Edit My Page'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenSuggestEdit}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-950 dark:text-amber-200 text-xs font-semibold btn-snappy cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Suggest Edit or Correction (+15 pts)</span>
                </button>
              </div>
            </div>
            </div>
          </section>

          {/* Suggested Edits Log */}
          {suggestedEdits.length > 0 && (
            <section className="liquid-glass rounded-2xl p-6">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Submitted Edit Suggestions ({suggestedEdits.length})
              </h2>
              <ul className="mt-3 divide-y divide-slate-200/70 dark:divide-slate-800 text-sm">
                {suggestedEdits.map((edit) => (
                  <li key={edit.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Field: {edit.field}
                      </span>
                      <span>
                        {edit.status === 'applied' ? 'Applied by Admin' : 'Pending · +15 pts awarded'}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-800 dark:text-slate-200 font-medium">
                      {edit.suggested_value}
                    </p>
                    {edit.reason && (
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{edit.reason}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Interactive Rating & Review Comment Section */}
          <section className="liquid-glass rounded-2xl p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {t.reviewsHeading}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.reviewsSub}</p>
              </div>
              {!currentUser && (
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="text-xs font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Sign in to post with your profile avatar →
                </button>
              )}
            </div>

            <form
              onSubmit={handleReviewSubmit}
              className="mt-5 pb-6 border-b border-slate-200/70 dark:border-slate-800 space-y-4"
            >
              {/* Interactive Star Picker */}
              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  Your Star Rating
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center gap-1" role="group" aria-label="Select star rating">
                    {[1, 2, 3, 4, 5].map((value) => {
                      const filled = value <= activeStarValue;
                      return (
                        <button
                          key={value}
                          type="button"
                          onMouseEnter={() => setHoverRating(value)}
                          onMouseLeave={() => setHoverRating(null)}
                          onClick={() => setRating(value)}
                          aria-label={`Rate ${value} out of 5 stars`}
                          aria-pressed={rating === value}
                          className="p-1.5 rounded-lg hover:scale-110 transition-transform duration-150 cursor-pointer"
                        >
                          <Star
                            className={`h-6 w-6 ${
                              filled
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                    {activeStarValue}/5 · {STAR_LABELS[activeStarValue]}
                  </span>
                </div>
              </div>

              {currentUser ? (
                <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <UserAvatar
                    name={currentUser.displayName}
                    photoURL={currentUser.photoURL}
                    sizeClass="h-7 w-7"
                  />
                  <span>
                    Posting as <strong className="text-slate-900 dark:text-white">{currentUser.displayName}</strong>
                  </span>
                </div>
              ) : (
                <div>
                  <label htmlFor="review-author" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Your Name
                  </label>
                  <input
                    id="review-author"
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g. Su Su or Community Member"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="review-comment" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Review Comment
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Was Burmese language support helpful? How were the hours, service, or prices?"
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                />
                {reviewError && (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{reviewError}</p>
                )}
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-sm font-semibold btn-snappy cursor-pointer shadow-sm"
              >
                {t.submitReview}
              </button>
            </form>

            {/* Reviews List */}
            <div className="mt-5">
              {reviews.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No community reviews submitted on this device yet. Be the first to add one above!
                </p>
              ) : (
                <ul className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {reviews.map((rev) => {
                    const hasVoted = votedReviewIds.includes(rev.id);
                    return (
                      <li key={rev.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 text-sm">
                            <UserAvatar
                              name={rev.author_name}
                              photoURL={rev.author_avatar}
                              sizeClass="h-7 w-7"
                            />
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {rev.author_name}
                            </span>
                            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-semibold tabular-nums">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                              {rev.rating}.0
                            </span>
                          </div>
                          <span className="text-xs text-slate-400 tabular-nums">
                            {new Date(rev.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {rev.comment}
                        </p>
                        <div className="mt-2.5">
                          <button
                            type="button"
                            aria-pressed={hasVoted}
                            onClick={() => onVoteHelpful(rev.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border btn-snappy cursor-pointer ${
                              hasVoted
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                                : 'bg-white/80 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                            }`}
                          >
                            <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                            <span>
                              {hasVoted ? 'Helpful' : 'Helpful (+2 pts)'} ({rev.helpful_count})
                            </span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Map Location + Similar Services */}
        <aside className="lg:col-span-5 space-y-6">
          <section className="liquid-glass rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Location &amp; Directions
              </h2>
              {hasCoordinates && (
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {listing.lat?.toFixed(4)}, {listing.lng?.toFixed(4)}
                </span>
              )}
            </div>

            {(hasCoordinates || listing.address) && !mapEmbedFailed ? (
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 aspect-[4/3]">
                <iframe
                  title={`Map showing ${listing.name_en}`}
                  src={embedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  onError={() => setMapEmbedFailed(true)}
                  className="w-full h-full border-0"
                />
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-6 text-center">
                <MapPin className="h-6 w-6 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                  {listing.address || `${listing.city}, ${listing.state}`}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Interactive map preview unavailable. Use the Google Maps directions button below.
                </p>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold btn-snappy whitespace-nowrap"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open in Google Maps</span>
              </a>
            </div>
          </section>

          {similarServices.length > 0 && (
            <section className="liquid-glass rounded-2xl p-5">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Similar Services in {listing.state}
              </h2>
              <div className="mt-3 divide-y divide-slate-200/70 dark:divide-slate-800">
                {similarServices.map((sim) => {
                  const simCat = getCategoryMeta(sim.category);
                  const href = buildDetailHash(sim.slug);
                  return (
                    <a
                      key={sim.id}
                      href={href}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(href);
                      }}
                      className="block py-3 first:pt-1 last:pb-1 group"
                    >
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {simCat?.short_en ?? sim.category} · {sim.city}, {sim.state}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white group-hover:text-[#048A4B] dark:group-hover:text-emerald-400 transition-colors">
                        {isMm && sim.name_mm ? sim.name_mm : sim.name_en}
                      </div>
                    </a>
                  );
                })}
              </div>
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
