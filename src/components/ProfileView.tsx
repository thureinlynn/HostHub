import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bookmark,
  Building2,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Heart,
  LogOut,
  MessageSquare,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  UserCircle,
  Users,
} from 'lucide-react';
import { getCategoryMeta } from '../data/categories';
import { getCategoryTheme } from '../data/categoryThemes';
import type { LanguageCode } from '../data/i18n';
import { buildDetailHash } from '../routing/hashRouter';
import { isConsoleAuthorized } from '../storage/authAdapter';
import type { UserAccount } from '../types/auth';
import type { UserPointsSummary } from '../types/community';
import type { ForumGroup, GroupPost } from '../types/groups';
import type { Listing } from '../types/listing';
import { formatRelativeTime } from '../utils/groupsForum';
import { CategoryIllustration } from './CategoryIllustration';
import { UserAvatar } from './UserAvatar';

interface ProfileViewProps {
  currentUser: UserAccount | null;
  authReady: boolean;
  pointsSummary: UserPointsSummary;
  savedCount: number;
  allListings: Listing[];
  groups: ForumGroup[];
  groupPosts: GroupPost[];
  language: LanguageCode;
  onNavigate: (hash: string) => void;
  onOpenAuthModal: () => void;
  onOpenCreatePage: () => void;
  onOpenEditPage: (listing: Listing) => void;
  onSignOut: () => Promise<void>;
}

type ProfileSectionTab = 'all' | 'pages' | 'posts';

export function ProfileView({
  currentUser,
  authReady,
  pointsSummary,
  savedCount,
  allListings,
  groups,
  groupPosts,
  language,
  onNavigate,
  onOpenAuthModal,
  onOpenCreatePage,
  onOpenEditPage,
  onSignOut,
}: ProfileViewProps) {
  const isMm = language === 'mm';
  const [activeTab, setActiveTab] = useState<ProfileSectionTab>('all');

  const groupMap = useMemo(() => {
    const map = new Map<string, ForumGroup>();
    for (const g of groups) map.set(g.id, g);
    return map;
  }, [groups]);

  const myPages = useMemo(() => {
    if (!currentUser) return [];
    return allListings
      .filter((item) => item.createdBy === currentUser.uid)
      .sort((a, b) => (Date.parse(b.updated_at || '') || 0) - (Date.parse(a.updated_at || '') || 0));
  }, [allListings, currentUser]);

  const myGroupPosts = useMemo(() => {
    if (!currentUser) return [];
    return groupPosts
      .filter((post) => post.authorId === currentUser.uid)
      .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
  }, [groupPosts, currentUser]);

  if (!authReady) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16">
        <div className="liquid-glass-strong rounded-2xl p-8 text-center">
          <div className="mx-auto h-8 w-8 rounded-full border-2 border-[#048A4B]/30 border-t-[#048A4B] animate-spin" />
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            {isMm ? 'ပရိုဖိုင် ဖွင့်နေပါသည်...' : 'Loading profile...'}
          </p>
        </div>
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16 animate-snappy-enter">
        <div
          data-testid="profile-signed-out"
          className="liquid-glass-strong rounded-3xl p-8 text-center space-y-4"
        >
          <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center">
            <UserCircle className="h-8 w-8 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            {isMm ? 'သင့်ပရိုဖိုင် ကြည့်ရှုရန် အကောင့်ဝင်ပါ' : 'Sign in to view your Profile'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {isMm
              ? 'သင့် Group ပို့စ်များနှင့် ဖန်တီးထားသော လုပ်ငန်းစာမျက်နှာများကို တစ်နေရာတည်းတွင် ကြည့်ရှုပြင်ဆင်နိုင်ပါသည်။'
              : 'Manage your created business pages, view your group posts, and track your community points.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              data-testid="profile-signin-btn"
              onClick={onOpenAuthModal}
              className="px-6 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-sm font-semibold btn-snappy cursor-pointer"
            >
              {isMm ? 'အကောင့်ဝင်ရန်' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/')}
              className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 btn-snappy cursor-pointer"
            >
              {isMm ? 'ပင်မစာမျက်နှာသို့' : 'Back to Search'}
            </button>
          </div>
        </div>
      </main>
    );
  }

  const hasConsoleAccess = isConsoleAuthorized(currentUser);
  const roleLabel =
    currentUser.role === 'admin'
      ? isMm
        ? 'စီမံခန့်ခွဲသူ (Admin)'
        : 'Admin'
      : currentUser.role === 'moderator'
        ? isMm
          ? 'ကြီးကြပ်သူ (Moderator)'
          : 'Moderator'
        : isMm
          ? 'အသုံးပြုသူ (Member)'
          : 'Community Member';

  return (
    <main
      data-testid="profile-view"
      className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-6 animate-snappy-enter"
    >
      {/* Profile Identity & Actions Card */}
      <section className="liquid-glass-strong rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <UserAvatar
              name={currentUser.displayName}
              photoURL={currentUser.photoURL}
              sizeClass="h-16 w-16 sm:h-20 sm:w-20 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                  {currentUser.displayName}
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-[#048A4B] dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{roleLabel}</span>
                </span>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {currentUser.email}
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                {currentUser.provider === 'google'
                  ? isMm
                    ? 'Google အကောင့်ဖြင့် ချိတ်ဆက်ထားသည်'
                    : 'Signed in with Google'
                  : isMm
                    ? 'Email ဖြင့် ချိတ်ဆက်ထားသည်'
                    : 'Signed in with Email'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {hasConsoleAccess && (
              <button
                type="button"
                data-testid="profile-admin-console-btn"
                onClick={() => onNavigate('#/admin')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-700 hover:bg-[#048A4B] text-white text-xs sm:text-sm font-semibold btn-snappy cursor-pointer"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>{isMm ? 'Admin Console ဖွင့်ရန်' : 'Open Admin Console'}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="profile-create-page-btn"
              onClick={onOpenCreatePage}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs sm:text-sm font-semibold btn-snappy cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{isMm ? 'စာမျက်နှာ ဖန်တီးမည်' : 'Create Page'}</span>
            </button>

            <button
              type="button"
              data-testid="profile-signout-btn"
              onClick={async () => {
                await onSignOut();
                onNavigate('#/');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-red-300 hover:text-[#DC2626] text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 btn-snappy cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{isMm ? 'အကောင့်ထွက်ရန်' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-200/80 dark:border-slate-800">
          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Building2 className="h-3.5 w-3.5 text-[#048A4B]" aria-hidden="true" />
              <span>{isMm ? 'ဖန်တီးထားသော စာမျက်နှာ' : 'Created Pages'}</span>
            </div>
            <div className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {myPages.length}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Users className="h-3.5 w-3.5 text-[#048A4B]" aria-hidden="true" />
              <span>{isMm ? 'Group ပို့စ်များ' : 'Group Posts'}</span>
            </div>
            <div className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {myGroupPosts.length}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Bookmark className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              <span>{isMm ? 'သိမ်းထားသော လုပ်ငန်း' : 'Saved Places'}</span>
            </div>
            <div className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {savedCount}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Award className="h-3.5 w-3.5 text-[#048A4B]" aria-hidden="true" />
              <span>{isMm ? 'ရရှိသော အမှတ်' : 'Points'}</span>
            </div>
            <div className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {pointsSummary.totalPoints}
            </div>
          </div>
        </div>
      </section>

      {/* Section Filter Tabs */}
      <div className="flex items-center gap-4 sm:gap-6 border-b border-slate-200 dark:border-slate-800 px-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'all'
              ? 'border-[#048A4B] text-slate-900 dark:text-white'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          {isMm ? 'အားလုံး' : 'All Activity'}
        </button>
        <button
          type="button"
          data-testid="profile-tab-pages"
          onClick={() => setActiveTab('pages')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'pages'
              ? 'border-[#048A4B] text-slate-900 dark:text-white'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          {isMm ? `ကျွန်ုပ်၏ စာမျက်နှာများ (${myPages.length})` : `My Business Pages (${myPages.length})`}
        </button>
        <button
          type="button"
          data-testid="profile-tab-posts"
          onClick={() => setActiveTab('posts')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'posts'
              ? 'border-[#048A4B] text-slate-900 dark:text-white'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          {isMm ? `Group ပို့စ်များ (${myGroupPosts.length})` : `My Group Posts (${myGroupPosts.length})`}
        </button>
      </div>

      {/* Created Business Pages Section */}
      {(activeTab === 'all' || activeTab === 'pages') && (
        <section data-testid="profile-pages-section" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                {isMm ? 'ကျွန်ုပ် ဖန်တီးထားသော လုပ်ငန်းစာမျက်နှာများ' : 'My Business Pages'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isMm
                  ? 'သင်ထည့်သွင်းထားသော စာမျက်နှာများကို ဤနေရာမှ တိုက်ရိုက်ပြင်ဆင်နိုင်ပါသည်။'
                  : 'Edit any business page you created right from here.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCreatePage}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#048A4B]/30 bg-emerald-50 dark:bg-emerald-950/50 text-[#048A4B] dark:text-emerald-300 text-xs font-semibold btn-snappy cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isMm ? 'အသစ်ထည့်မည်' : 'Add Business'}</span>
            </button>
          </div>

          {myPages.length === 0 ? (
            <div className="liquid-glass rounded-2xl p-6 text-center space-y-2.5">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {isMm
                  ? 'သင် ဖန်တီးထားသော လုပ်ငန်းစာမျက်နှာ မရှိသေးပါ။'
                  : 'You have not created any business pages yet.'}
              </p>
              <button
                type="button"
                onClick={onOpenCreatePage}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold btn-snappy cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isMm ? 'ပထမဆုံး စာမျက်နှာ ဖန်တီးမည်' : 'Create Your First Business Page'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myPages.map((page) => {
                const catMeta = getCategoryMeta(page.category);
                const theme = getCategoryTheme(page.category);
                const CategoryIcon = theme.icon;
                const detailHref = buildDetailHash(page.slug);
                return (
                  <article
                    key={page.id}
                    data-testid={`profile-page-card-${page.id}`}
                    data-category={page.category}
                    className={`rounded-2xl border overflow-hidden flex flex-col justify-between shadow-xs transition-all duration-150 ${theme.cardSurface}`}
                  >
                    <div className={`h-24 w-full overflow-hidden ${theme.bannerBg}`}>
                      <CategoryIllustration categoryId={page.category} />
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className={`inline-flex items-center gap-1.5 font-semibold truncate ${theme.kickerText}`}>
                            <CategoryIcon className={`h-3.5 w-3.5 shrink-0 ${theme.iconColor}`} aria-hidden="true" />
                            <span className="truncate">
                              {isMm ? (catMeta?.name_mm ?? page.category) : (catMeta?.name_en ?? page.category)} · {page.city}, {page.state}
                            </span>
                          </span>
                          {page.verified ? (
                            <span className="inline-flex items-center gap-1 text-[#048A4B] dark:text-emerald-400 font-semibold shrink-0">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isMm ? 'အတည်ပြုပြီး' : 'Verified'}</span>
                            </span>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-400 font-medium shrink-0">
                              {isMm ? 'တင်သွင်းပြီး' : 'Published'}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                          {isMm && page.name_mm ? page.name_mm : page.name_en}
                        </h3>
                        {page.name_mm && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            {isMm ? page.name_en : page.name_mm}
                          </p>
                        )}
                        {page.address && (
                          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                            {page.address}
                          </p>
                        )}
                        {page.phone && (
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 font-mono">
                            {page.phone}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                        <a
                          href={detailHref}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate(detailHref);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#048A4B] dark:hover:text-emerald-400"
                        >
                          <span>{isMm ? 'စာမျက်နှာ ကြည့်ရန်' : 'View Page'}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>

                        <button
                          type="button"
                          data-testid={`profile-edit-page-${page.id}`}
                          onClick={() => onOpenEditPage(page)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold btn-snappy cursor-pointer ${theme.primaryBtn}`}
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isMm ? 'ပြင်ဆင်မည်' : 'Edit Page'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* User's Group Posts List Section */}
      {(activeTab === 'all' || activeTab === 'posts') && (
        <section data-testid="profile-posts-section" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                {isMm ? 'Group များတွင် တင်ထားသော ပို့စ်များ' : 'My Group Posts'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isMm
                  ? 'အသိုင်းအဝိုင်း Group များတွင် သင်ရေးသားထားသော ပို့စ်စာရင်း။'
                  : 'All posts you have published across community groups.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('#/groups')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <span>{isMm ? 'Group များသို့ သွားမည်' : 'Go to Groups'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {myGroupPosts.length === 0 ? (
            <div className="liquid-glass rounded-2xl p-6 text-center space-y-2.5">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {isMm
                  ? 'Group များတွင် သင်တင်ထားသော ပို့စ် မရှိသေးပါ။'
                  : 'You have not posted in any group yet.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('#/groups')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 btn-snappy cursor-pointer"
              >
                <span>{isMm ? 'Group များတွင် ပါဝင်ရေးသားမည်' : 'Explore Groups'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {myGroupPosts.map((post) => {
                const grp = groupMap.get(post.groupId);
                const groupHref = `#/groups/${encodeURIComponent(post.groupId)}`;
                return (
                  <article
                    key={post.id}
                    data-testid={`profile-group-post-${post.id}`}
                    className="liquid-glass rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={groupHref}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate(groupHref);
                          }}
                          className="font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline"
                        >
                          {grp ? (isMm ? grp.nameMm : grp.nameEn) : post.groupId}
                        </a>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{post.topic}</span>
                      </div>
                      <span>{formatRelativeTime(post.createdAt)}</span>
                    </div>

                    <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-line leading-relaxed">
                      {post.content}
                    </p>

                    {post.imageUrl && (
                      <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 max-h-60">
                        <img
                          src={post.imageUrl}
                          alt="Post attachment"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-4 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                          <span>{post.likedBy.length}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{post.commentCount}</span>
                        </span>
                      </div>

                      <a
                        href={groupHref}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(groupHref);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline"
                      >
                        <span>{isMm ? 'Group တွင်ကြည့်ရန်' : 'View in Group'}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
