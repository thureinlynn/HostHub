import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Clock,
  FileText,
  Flame,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  Users,
} from 'lucide-react';
import type { LanguageCode } from '../data/i18n';
import type { UserAccount } from '../types/auth';
import type {
  ForumGroup,
  GroupAccentColor,
  GroupComment,
  GroupIconId,
  GroupPost,
  GroupPostSort,
  PostTopicTag,
} from '../types/groups';
import {
  buildCommentTree,
  formatPostDateTime,
  formatRelativeTime,
  sanitizeGroupImageUrl,
  slicePaginatedPosts,
  sortAndFilterGroupPosts,
} from '../utils/groupsForum';
import { CreateGroupModal } from './CreateGroupModal';
import { GROUP_COLOR_CLASSES, GroupIcon } from './GroupIcon';
import { UserAvatar } from './UserAvatar';

interface GroupsViewProps {
  groups: ForumGroup[];
  selectedGroupId: string;
  posts: GroupPost[];
  comments: GroupComment[];
  currentUser: UserAccount | null;
  language: LanguageCode;
  onSelectGroup: (groupId: string) => void;
  onOpenAuthModal: () => void;
  onCreateGroup: (input: {
    nameEn: string;
    nameMm: string;
    descriptionEn: string;
    descriptionMm: string;
    icon: GroupIconId;
    color: GroupAccentColor;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteGroup: (groupId: string) => Promise<{ ok: boolean; error?: string }>;
  onCreatePost: (input: {
    groupId: string;
    content: string;
    topic: PostTopicTag;
    imageUrl?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onTogglePostLike: (postId: string) => void;
  onDeletePost: (postId: string) => void;
  onCreateComment: (input: {
    postId: string;
    groupId: string;
    parentCommentId: string | null;
    content: string;
    isStarterPost: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onToggleCommentLike: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
}

const POSTS_PAGE_SIZE = 5;

const TOPIC_META: Record<
  PostTopicTag,
  { labelEn: string; labelMm: string; cls: string }
> = {
  discussion: {
    labelEn: 'Discussion',
    labelMm: 'ဆွေးနွေးမှု',
    cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  question: {
    labelEn: 'Question',
    labelMm: 'မေးခွန်း',
    cls: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  },
  recommendation: {
    labelEn: 'Tip / Rec',
    labelMm: 'အကြံပြုချက်',
    cls: 'bg-emerald-50 text-[#048A4B] dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  event: {
    labelEn: 'Event',
    labelMm: 'ပွဲအစီအစဉ်',
    cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  },
  update: {
    labelEn: 'Update',
    labelMm: 'အသိပေးချက်',
    cls: 'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300',
  },
};

function PostSkeletonCard() {
  return (
    <div
      data-testid="groups-loading-skeleton"
      className="rounded-2xl bg-white dark:bg-[#121C18] border border-slate-200/80 dark:border-white/10 p-5 space-y-3 animate-pulse"
    >
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
        <div className="space-y-1.5 flex-1">
          <div className="h-3.5 w-36 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-2.5 w-24 rounded bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
      <div className="space-y-2 pt-1">
        <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-700" />
        <div className="h-3 w-5/6 rounded bg-slate-200 dark:bg-slate-700" />
        <div className="h-3 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
      </div>
    </div>
  );
}

export function GroupsView({
  groups,
  selectedGroupId,
  posts,
  comments,
  currentUser,
  language,
  onSelectGroup,
  onOpenAuthModal,
  onCreateGroup,
  onDeleteGroup,
  onCreatePost,
  onTogglePostLike,
  onDeletePost,
  onCreateComment,
  onToggleCommentLike,
  onDeleteComment,
}: GroupsViewProps) {
  const isMm = language === 'mm';
  const isAdmin = currentUser?.role === 'admin';
  const isStaff = currentUser?.role === 'admin' || currentUser?.role === 'moderator';

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) ?? groups[0],
    [groups, selectedGroupId],
  );

  // Composer state
  const [composerText, setComposerText] = useState('');
  const [composerTopic, setComposerTopic] = useState<PostTopicTag>('discussion');
  const [composerImageUrl, setComposerImageUrl] = useState('');
  const [showImageInput, setShowImageInput] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');

  // Create group modal
  const [createGroupOpen, setCreateGroupOpen] = useState(false);

  // Comments & reply UI state
  const [expandedPostIds, setExpandedPostIds] = useState<Set<string>>(() => new Set());
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentErrorByPost, setCommentErrorByPost] = useState<Record<string, string>>({});
  const [activeReplyTarget, setActiveReplyTarget] = useState<{
    postId: string;
    commentId: string;
    authorName: string;
  } | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyError, setReplyError] = useState('');
  const [submittingCommentId, setSubmittingCommentId] = useState<string | null>(null);

  // Feed sort & filters (default 'active' bumps posts when new comments/replies arrive)
  const [sortBy, setSortBy] = useState<GroupPostSort>('active');
  const [topicFilter, setTopicFilter] = useState<PostTopicTag | 'all'>('all');
  const [myPostsOnly, setMyPostsOnly] = useState(false);

  // Scroll-to-load older posts pagination
  const [visibleCount, setVisibleCount] = useState(POSTS_PAGE_SIZE);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadTimerRef = useRef<number | null>(null);

  // Reset My Posts view if user signs out
  useEffect(() => {
    if (!currentUser && myPostsOnly) {
      setMyPostsOnly(false);
    }
  }, [currentUser, myPostsOnly]);

  // Reset pagination & expand first post when switching groups
  useEffect(() => {
    setVisibleCount(POSTS_PAGE_SIZE);
    setIsLoadingOlder(false);
    setPostError('');
    setReplyError('');
    setCommentErrorByPost({});
    setActiveReplyTarget(null);
    setExpandedPostIds(new Set());
    if (loadTimerRef.current) {
      window.clearTimeout(loadTimerRef.current);
      loadTimerRef.current = null;
    }
  }, [activeGroup?.id]);

  // Back-to-top button visibility
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const groupById = useMemo(
    () => new Map(groups.map((g) => [g.id, g])),
    [groups],
  );

  const groupPosts = useMemo(
    () => (activeGroup ? posts.filter((p) => p.groupId === activeGroup.id) : []),
    [posts, activeGroup],
  );

  const postCountByGroup = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of posts) {
      map.set(p.groupId, (map.get(p.groupId) ?? 0) + 1);
    }
    return map;
  }, [posts]);

  const commentsByPost = useMemo(() => {
    const map = new Map<string, GroupComment[]>();
    for (const c of comments) {
      const list = map.get(c.postId);
      if (list) list.push(c);
      else map.set(c.postId, [c]);
    }
    return map;
  }, [comments]);

  const sortedFilteredPosts = useMemo(() => {
    const sourcePosts = myPostsOnly && currentUser ? posts : groupPosts;
    return sortAndFilterGroupPosts({
      posts: sourcePosts,
      comments,
      sortBy,
      topicFilter,
      authorIdFilter: myPostsOnly && currentUser ? currentUser.uid : null,
    });
  }, [myPostsOnly, currentUser, posts, groupPosts, comments, sortBy, topicFilter]);

  const { items: visiblePosts, hasMore, remaining } = useMemo(
    () => slicePaginatedPosts(sortedFilteredPosts, visibleCount),
    [sortedFilteredPosts, visibleCount],
  );

  // Auto-expand the first post's comments so new visitors immediately see reply threads
  useEffect(() => {
    if (visiblePosts.length > 0 && expandedPostIds.size === 0) {
      setExpandedPostIds(new Set([visiblePosts[0].id]));
    }
  }, [visiblePosts, expandedPostIds.size]);

  const triggerLoadOlder = () => {
    if (!hasMore || isLoadingOlder) return;
    setIsLoadingOlder(true);
    loadTimerRef.current = window.setTimeout(() => {
      setVisibleCount((prev) => prev + POSTS_PAGE_SIZE);
      setIsLoadingOlder(false);
      loadTimerRef.current = null;
    }, 450);
  };

  // IntersectionObserver loads older posts automatically with loading skeleton effect
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || isLoadingOlder) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          triggerLoadOlder();
        }
      },
      { rootMargin: '160px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  });

  useEffect(() => {
    return () => {
      if (loadTimerRef.current) window.clearTimeout(loadTimerRef.current);
    };
  }, []);

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    const text = composerText.trim();
    if (!text) {
      setPostError(isMm ? 'ပို့စ်အကြောင်းအရာ ထည့်ပါ။' : 'Write something to share with the group.');
      return;
    }
    const safeImg = composerImageUrl.trim()
      ? sanitizeGroupImageUrl(composerImageUrl)
      : undefined;
    if (composerImageUrl.trim() && !safeImg) {
      setPostError(
        isMm
          ? 'ပုံလင့်ခ်သည် https:// ဖြင့် စတင်ရပါမည်။'
          : 'Image URL must start with https://',
      );
      return;
    }

    setPosting(true);
    setPostError('');
    try {
      const res = await onCreatePost({
        groupId: activeGroup.id,
        content: text,
        topic: composerTopic,
        ...(safeImg ? { imageUrl: safeImg } : {}),
      });
      if (!res.ok) {
        setPostError(res.error || 'Could not publish post.');
        return;
      }
      setComposerText('');
      setComposerImageUrl('');
      setShowImageInput(false);
    } finally {
      setPosting(false);
    }
  };

  const toggleComments = (postId: string) => {
    setExpandedPostIds((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  };

  const handleAddTopComment = async (post: GroupPost) => {
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    const text = (commentDrafts[post.id] || '').trim();
    if (!text) return;
    setSubmittingCommentId(post.id);
    setCommentErrorByPost((prev) => ({ ...prev, [post.id]: '' }));
    try {
      const res = await onCreateComment({
        postId: post.id,
        groupId: post.groupId,
        parentCommentId: null,
        content: text,
        isStarterPost: Boolean(post.isStarter),
      });
      if (res.ok) {
        setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
        setExpandedPostIds((prev) => new Set(prev).add(post.id));
      } else {
        setCommentErrorByPost((prev) => ({
          ...prev,
          [post.id]: res.error || (isMm ? 'မှတ်ချက် တင်၍မရပါ။' : 'Could not post comment.'),
        }));
      }
    } finally {
      setSubmittingCommentId(null);
    }
  };

  const handleAddReply = async (post: GroupPost, parentCommentId: string) => {
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    const text = replyDraft.trim();
    if (!text) return;
    setSubmittingCommentId(parentCommentId);
    setReplyError('');
    try {
      const res = await onCreateComment({
        postId: post.id,
        groupId: post.groupId,
        parentCommentId,
        content: text,
        isStarterPost: Boolean(post.isStarter),
      });
      if (res.ok) {
        setReplyDraft('');
        setActiveReplyTarget(null);
        setExpandedPostIds((prev) => new Set(prev).add(post.id));
      } else {
        setReplyError(res.error || (isMm ? 'ပြန်ဖြေ၍မရပါ။' : 'Could not post reply.'));
      }
    } finally {
      setSubmittingCommentId(null);
    }
  };

  if (!activeGroup) return null;
  const colorSet = GROUP_COLOR_CLASSES[activeGroup.color] ?? GROUP_COLOR_CLASSES.emerald;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 md:pb-12">
      <div className="flex flex-col lg:grid lg:grid-cols-[300px_minmax(0,1fr)] gap-6 items-start">
        {/* Left Sidebar: Groups Directory */}
        <aside
          aria-label="Community Groups"
          className="w-full lg:sticky lg:top-20 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
                {isMm ? 'အဖွဲ့များ' : 'Groups'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isMm ? 'မြန်မာလူမှုဖိုရမ်' : 'Community Forum'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="my-posts-btn"
                aria-pressed={myPostsOnly}
                onClick={() => {
                  if (!currentUser) {
                    onOpenAuthModal();
                    return;
                  }
                  setMyPostsOnly((prev) => !prev);
                  setVisibleCount(POSTS_PAGE_SIZE);
                }}
                className={`h-9 px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 btn-snappy whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  myPostsOnly
                    ? 'bg-[#048A4B]/12 border-[#048A4B] text-[#048A4B] dark:text-emerald-400'
                    : 'bg-white dark:bg-[#121C18] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#048A4B] hover:text-[#048A4B]'
                }`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isMm ? 'ကျွန်တော့်ပို့စ်' : 'My Posts'}</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  data-testid="create-group-btn"
                  onClick={() => setCreateGroupOpen(true)}
                  className="h-9 px-3 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold inline-flex items-center gap-1.5 btn-snappy whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isMm ? 'အဖွဲ့သစ်' : 'New'}</span>
                </button>
              )}
            </div>
          </div>

          <div
            data-testid="groups-list"
            className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 -mx-1 px-1"
          >
            {groups.map((group) => {
              const selected = !myPostsOnly && group.id === activeGroup.id;
              const c = GROUP_COLOR_CLASSES[group.color] ?? GROUP_COLOR_CLASSES.emerald;
              const count = postCountByGroup.get(group.id) ?? 0;
              return (
                <div key={group.id} className="relative group/item shrink-0 lg:shrink">
                  <button
                    type="button"
                    data-testid={`group-tab-${group.id}`}
                    onClick={() => {
                      setMyPostsOnly(false);
                      onSelectGroup(group.id);
                    }}
                    className={`w-auto min-w-[172px] lg:w-full text-left px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 lg:gap-3 transition-all cursor-pointer ${
                      selected
                        ? 'bg-white dark:bg-[#121C18] border-[#048A4B] shadow-sm'
                        : 'bg-white/75 dark:bg-[#121C18]/70 border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                    }`}
                  >
                    <div
                      className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${c.badge}`}
                    >
                      <GroupIcon icon={group.icon} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {isMm ? group.nameMm : group.nameEn}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {count} {count === 1 ? 'post' : 'posts'}
                        {!group.isPreset ? ' · Custom' : ''}
                      </div>
                    </div>
                  </button>

                  {isAdmin && !group.isPreset && (
                    <button
                      type="button"
                      onClick={() => onDeleteGroup(group.id)}
                      aria-label={`Delete ${group.nameEn}`}
                      title={isMm ? 'အဖွဲ့ဖျက်ရန်' : 'Delete custom group'}
                      className="hidden lg:inline-flex absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Main Facebook-style Feed Column */}
        <section className="w-full min-w-0 space-y-5">
          {/* Active Group Banner */}
          <div className={`rounded-2xl bg-gradient-to-r ${colorSet.banner} text-white p-5 sm:p-6 shadow-sm`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="h-12 w-12 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center shrink-0">
                  <GroupIcon icon={activeGroup.icon} className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2
                    data-testid="active-group-title"
                    className="font-display text-xl sm:text-2xl font-extrabold leading-tight"
                  >
                    {isMm ? activeGroup.nameMm : activeGroup.nameEn}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-white/90 max-w-2xl">
                    {isMm && activeGroup.descriptionMm
                      ? activeGroup.descriptionMm
                      : activeGroup.descriptionEn}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-white/95 bg-white/15 border border-white/20 rounded-xl px-3 py-2 shrink-0 tabular-nums self-start sm:self-center">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{activeGroup.memberCount.toLocaleString()}</span>
                <span className="opacity-70">·</span>
                <span>{groupPosts.length} posts</span>
              </div>
            </div>
          </div>

          {/* Facebook-style Post Composer */}
          <form
            onSubmit={handlePublishPost}
            data-testid="group-post-composer"
            className="rounded-2xl bg-white dark:bg-[#121C18] border border-slate-200/80 dark:border-white/10 p-4 sm:p-5 shadow-xs space-y-3"
          >
            <div className="flex items-start gap-3">
              {currentUser ? (
                <UserAvatar
                  name={currentUser.displayName}
                  photoURL={currentUser.photoURL}
                  sizeClass="h-10 w-10"
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 flex items-center justify-center shrink-0">
                  <Users className="h-5 w-5 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
                </div>
              )}
              <textarea
                rows={2}
                maxLength={3000}
                readOnly={!currentUser}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onClick={() => {
                  if (!currentUser) onOpenAuthModal();
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && currentUser) {
                    e.preventDefault();
                    void handlePublishPost(e as unknown as React.FormEvent);
                  }
                }}
                placeholder={
                  isMm
                    ? `${activeGroup.nameMm} တွင် မေးခွန်း သို့မဟုတ် သတင်းမျှဝေပါ...`
                    : `Share an update, question, or tip in ${activeGroup.nameEn}...`
                }
                className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#048A4B]"
              />
            </div>

            {showImageInput && (
              <div className="pl-0 sm:pl-13">
                <input
                  type="url"
                  value={composerImageUrl}
                  onChange={(e) => setComposerImageUrl(e.target.value)}
                  placeholder="Paste safe image URL (https://...)"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#048A4B]"
                />
              </div>
            )}

            {postError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {postError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/5">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Post Topic"
                  value={composerTopic}
                  onChange={(e) => setComposerTopic(e.target.value as PostTopicTag)}
                  className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {(Object.keys(TOPIC_META) as PostTopicTag[]).map((tag) => (
                    <option key={tag} value={tag}>
                      {isMm ? TOPIC_META[tag].labelMm : TOPIC_META[tag].labelEn}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowImageInput((v) => !v)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-[#048A4B] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isMm ? 'ပုံထည့်' : 'Photo URL'}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={posting}
                data-testid="publish-post-btn"
                className="h-9 px-5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-bold inline-flex items-center gap-1.5 btn-snappy disabled:opacity-60 cursor-pointer"
              >
                {posting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{currentUser ? (isMm ? 'တင်မည်' : 'Post') : (isMm ? 'ဝင်ပြီးတင်မည်' : 'Sign in to Post')}</span>
              </button>
            </div>
          </form>

          {/* Post Sort & Topic Filter Bar */}
          <div
            data-testid="group-post-toolbar"
            className="rounded-2xl bg-white dark:bg-[#121C18] border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/70">
              {(
                [
                  {
                    id: 'active' as GroupPostSort,
                    labelEn: 'Recent Activity',
                    labelMm: 'လှုပ်ရှားမှုအသစ်',
                    icon: Flame,
                    testId: 'sort-active-btn',
                  },
                  {
                    id: 'latest' as GroupPostSort,
                    labelEn: 'Latest Posts',
                    labelMm: 'နောက်ဆုံးပို့စ်',
                    icon: Clock,
                    testId: 'sort-latest-btn',
                  },
                  {
                    id: 'most_commented' as GroupPostSort,
                    labelEn: 'Most Engaged',
                    labelMm: 'မှတ်ချက်အများဆုံး',
                    icon: MessageCircle,
                    testId: 'sort-engaged-btn',
                  },
                  {
                    id: 'most_liked' as GroupPostSort,
                    labelEn: 'Most Liked',
                    labelMm: 'နှစ်သက်မှုအများဆုံး',
                    icon: ThumbsUp,
                    testId: 'sort-liked-btn',
                  },
                ] as const
              ).map((option) => {
                const Icon = option.icon;
                const active = sortBy === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    data-testid={option.testId}
                    aria-pressed={active}
                    onClick={() => {
                      setSortBy(option.id);
                      setVisibleCount(POSTS_PAGE_SIZE);
                    }}
                    className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#17231E] text-[#048A4B] dark:text-emerald-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{isMm ? option.labelMm : option.labelEn}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <select
                aria-label={isMm ? 'အကြောင်းအရာ စစ်ထုတ်ရန်' : 'Filter posts by topic'}
                data-testid="group-topic-filter"
                value={topicFilter}
                onChange={(e) => {
                  setTopicFilter(e.target.value as PostTopicTag | 'all');
                  setVisibleCount(POSTS_PAGE_SIZE);
                }}
                className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{isMm ? 'အကြောင်းအရာအားလုံး' : 'All Topics'}</option>
                {(Object.keys(TOPIC_META) as PostTopicTag[]).map((tag) => (
                  <option key={tag} value={tag}>
                    {isMm ? TOPIC_META[tag].labelMm : TOPIC_META[tag].labelEn}
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                {sortedFilteredPosts.length}{' '}
                {sortedFilteredPosts.length === 1 ? 'post' : 'posts'}
              </span>
            </div>
          </div>

          {myPostsOnly && currentUser && (
            <div
              data-testid="my-posts-banner"
              className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {isMm ? 'သင်တင်ထားသော အဖွဲ့ပို့စ်များ' : 'My Group Posts'}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {isMm
                    ? `အဖွဲ့အားလုံးတွင် သင်တင်ထားသော ပို့စ် ${sortedFilteredPosts.length} ခု`
                    : `Showing ${sortedFilteredPosts.length} ${sortedFilteredPosts.length === 1 ? 'post' : 'posts'} you created across groups`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMyPostsOnly(false)}
                className="h-8 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#048A4B] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isMm ? 'အဖွဲ့သို့ ပြန်သွားရန်' : 'Back to group'}
              </button>
            </div>
          )}

          {/* Feed Posts */}
          <div data-testid="groups-feed" className="space-y-4">
            {visiblePosts.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-[#121C18] border border-slate-200/80 dark:border-white/10 p-10 text-center space-y-2.5">
                <MessageCircle className="h-8 w-8 mx-auto text-slate-300 dark:text-slate-600" aria-hidden="true" />
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {myPostsOnly
                    ? isMm
                      ? 'သင်တင်ထားသော ပို့စ်မရှိသေးပါ'
                      : "You haven't posted in groups yet"
                    : topicFilter !== 'all'
                      ? isMm
                        ? 'ရွေးချယ်ထားသော အကြောင်းအရာအတွက် ပို့စ်မရှိပါ'
                        : 'No posts match this topic filter'
                      : isMm
                        ? 'ပို့စ်မရှိသေးပါ'
                        : 'No posts in this group yet'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {myPostsOnly
                    ? isMm
                      ? 'အပေါ်ရှိ စာရေးကွက်မှ ပထမဆုံး ပို့စ်တင်ကြည့်ပါ။'
                      : 'Share a question or tip above to see your posts listed here.'
                    : topicFilter !== 'all'
                      ? isMm
                        ? 'အခြားအကြောင်းအရာများ ကြည့်ရှုရန် စစ်ထုတ်မှုကို ပြန်လည်သတ်မှတ်ပါ။'
                        : 'Clear the topic filter to view all posts in this group.'
                      : isMm
                        ? 'ပထမဆုံး မေးခွန်း သို့မဟုတ် ဆွေးနွေးမှု စတင်လိုက်ပါ!'
                        : 'Be the first to start a conversation here!'}
                </p>
                {(myPostsOnly || topicFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setMyPostsOnly(false);
                      setTopicFilter('all');
                    }}
                    className="mt-1 h-8 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#048A4B] cursor-pointer"
                  >
                    {isMm ? 'အားလုံးပြန်ပြရန်' : 'Show all posts'}
                  </button>
                )}
              </div>
            ) : (
              visiblePosts.map((post) => {
                const postComments = commentsByPost.get(post.id) ?? [];
                const commentTree = buildCommentTree(postComments);
                const isExpanded = expandedPostIds.has(post.id);
                const likedByMe = currentUser ? post.likedBy.includes(currentUser.uid) : false;
                const canDeletePost =
                  Boolean(currentUser) &&
                  (currentUser!.uid === post.authorId || isStaff) &&
                  !post.isStarter;
                const topicInfo = TOPIC_META[post.topic] ?? TOPIC_META.discussion;
                const postGroup = groupById.get(post.groupId);

                return (
                  <article
                    key={post.id}
                    data-testid={`group-post-${post.id}`}
                    className="rounded-2xl bg-white dark:bg-[#121C18] border border-slate-200/80 dark:border-white/10 shadow-xs overflow-hidden"
                  >
                    {/* Post Header */}
                    <div className="p-4 sm:p-5 pb-3 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <UserAvatar
                          name={post.authorName}
                          photoURL={post.authorAvatar}
                          sizeClass="h-10 w-10"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {post.authorName}
                            </span>
                            {(post.authorRole === 'admin' || post.authorRole === 'moderator') && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-[#048A4B] dark:text-emerald-300 text-[10px] font-bold">
                                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                                {post.authorRole === 'admin' ? 'Admin' : 'Mod'}
                              </span>
                            )}
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${topicInfo.cls}`}>
                              {isMm ? topicInfo.labelMm : topicInfo.labelEn}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <time dateTime={post.createdAt}>
                              {formatPostDateTime(post.createdAt)}
                            </time>
                            <span className="opacity-60">·</span>
                            <span>{formatRelativeTime(post.createdAt)}</span>
                            {myPostsOnly && postGroup && (
                              <>
                                <span className="opacity-60">·</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMyPostsOnly(false);
                                    onSelectGroup(postGroup.id);
                                  }}
                                  className="font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  {isMm ? postGroup.nameMm : postGroup.nameEn}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {canDeletePost && (
                        <button
                          type="button"
                          onClick={() => onDeletePost(post.id)}
                          aria-label="Delete post"
                          className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {/* Post Body */}
                    <div className="px-4 sm:px-5 pb-3 space-y-3">
                      <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words">
                        {post.content}
                      </p>
                      {post.imageUrl && (
                        <div className="rounded-xl overflow-hidden border border-slate-200/70 dark:border-white/10 bg-slate-100 dark:bg-slate-900">
                          <img
                            src={post.imageUrl}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full max-h-[420px] object-cover"
                          />
                        </div>
                      )}
                    </div>

                    {/* Counts Summary */}
                    <div className="px-4 sm:px-5 py-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-white/5 tabular-nums">
                      <span>
                        {post.likedBy.length}{' '}
                        {post.likedBy.length === 1 ? 'like' : 'likes'}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleComments(post.id)}
                        className="hover:underline cursor-pointer"
                      >
                        {postComments.length}{' '}
                        {postComments.length === 1 ? 'comment' : 'comments'}
                      </button>
                    </div>

                    {/* Facebook-style Action Bar (Like & Comment only) */}
                    <div className="px-2 py-1 border-t border-slate-100 dark:border-white/5 grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          currentUser ? onTogglePostLike(post.id) : onOpenAuthModal()
                        }
                        className={`h-9 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          likedByMe
                            ? 'text-[#048A4B] dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
                        }`}
                      >
                        <ThumbsUp
                          className={`h-4 w-4 ${likedByMe ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{isMm ? 'နှစ်သက်' : 'Like'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleComments(post.id)}
                        className="h-9 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        <span>{isMm ? 'မှတ်ချက်' : 'Comment'}</span>
                      </button>
                    </div>

                    {/* Threaded Comments Section */}
                    {isExpanded && (
                      <div className="bg-slate-50/70 dark:bg-black/20 border-t border-slate-100 dark:border-white/5 px-4 sm:px-5 py-4 space-y-3.5">
                        {commentTree.map((comment) => {
                          const cLiked = currentUser
                            ? comment.likedBy.includes(currentUser.uid)
                            : false;
                          const canDeleteComment =
                            Boolean(currentUser) &&
                            (currentUser!.uid === comment.authorId || isStaff) &&
                            !comment.isStarter;

                          return (
                            <div key={comment.id} className="space-y-2">
                              {/* Root Comment */}
                              <div className="flex items-start gap-2.5">
                                <UserAvatar
                                  name={comment.authorName}
                                  photoURL={comment.authorAvatar}
                                  sizeClass="h-8 w-8"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="rounded-2xl bg-white dark:bg-[#17231E] border border-slate-200/70 dark:border-white/10 px-3.5 py-2.5 inline-block max-w-full">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                                        {comment.authorName}
                                      </span>
                                      <time
                                        dateTime={comment.createdAt}
                                        className="text-[10px] text-slate-400 dark:text-slate-500"
                                      >
                                        {formatPostDateTime(comment.createdAt)}
                                      </time>
                                    </div>
                                    <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words">
                                      {comment.content}
                                    </p>
                                  </div>
                                  <div className="mt-1 pl-2 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        currentUser
                                          ? onToggleCommentLike(comment.id)
                                          : onOpenAuthModal()
                                      }
                                      className={`cursor-pointer hover:underline ${
                                        cLiked ? 'text-[#048A4B] dark:text-emerald-400' : ''
                                      }`}
                                    >
                                      {isMm ? 'နှစ်သက်' : 'Like'}
                                      {comment.likedBy.length > 0
                                        ? ` (${comment.likedBy.length})`
                                        : ''}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!currentUser) {
                                          onOpenAuthModal();
                                          return;
                                        }
                                        setActiveReplyTarget({
                                          postId: post.id,
                                          commentId: comment.id,
                                          authorName: comment.authorName,
                                        });
                                        setReplyDraft('');
                                        setReplyError('');
                                      }}
                                      className="cursor-pointer hover:underline"
                                    >
                                      {isMm ? 'ပြန်ဖြေရန်' : 'Reply'}
                                    </button>
                                    <span className="font-normal text-[10px] opacity-80">
                                      {formatRelativeTime(comment.createdAt)}
                                    </span>
                                    {canDeleteComment && (
                                      <button
                                        type="button"
                                        onClick={() => onDeleteComment(comment.id)}
                                        className="text-red-500 hover:underline cursor-pointer"
                                      >
                                        {isMm ? 'ဖျက်' : 'Delete'}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Nested Reply Thread */}
                              {(comment.replies.length > 0 ||
                                activeReplyTarget?.commentId === comment.id) && (
                                <div className="ml-5 sm:ml-8 pl-3.5 border-l-2 border-slate-200 dark:border-white/10 space-y-2.5">
                                  {comment.replies.map((reply) => {
                                    const rLiked = currentUser
                                      ? reply.likedBy.includes(currentUser.uid)
                                      : false;
                                    const canDeleteReply =
                                      Boolean(currentUser) &&
                                      (currentUser!.uid === reply.authorId || isStaff) &&
                                      !reply.isStarter;
                                    return (
                                      <div key={reply.id} className="flex items-start gap-2">
                                        <UserAvatar
                                          name={reply.authorName}
                                          photoURL={reply.authorAvatar}
                                          sizeClass="h-7 w-7"
                                        />
                                        <div className="min-w-0 flex-1">
                                          <div className="rounded-2xl bg-white dark:bg-[#17231E] border border-slate-200/70 dark:border-white/10 px-3 py-2 inline-block max-w-full">
                                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                              <span className="text-xs font-bold text-slate-900 dark:text-white">
                                                {reply.authorName}
                                              </span>
                                              <time
                                                dateTime={reply.createdAt}
                                                className="text-[10px] text-slate-400 dark:text-slate-500"
                                              >
                                                {formatPostDateTime(reply.createdAt)}
                                              </time>
                                            </div>
                                            <p className="mt-0.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words">
                                              {reply.content}
                                            </p>
                                          </div>
                                          <div className="mt-1 pl-2 flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                currentUser
                                                  ? onToggleCommentLike(reply.id)
                                                  : onOpenAuthModal()
                                              }
                                              className={`cursor-pointer hover:underline ${
                                                rLiked
                                                  ? 'text-[#048A4B] dark:text-emerald-400'
                                                  : ''
                                              }`}
                                            >
                                              {isMm ? 'နှစ်သက်' : 'Like'}
                                              {reply.likedBy.length > 0
                                                ? ` (${reply.likedBy.length})`
                                                : ''}
                                            </button>
                                            <span className="font-normal text-[10px] opacity-80">
                                              {formatRelativeTime(reply.createdAt)}
                                            </span>
                                            {canDeleteReply && (
                                              <button
                                                type="button"
                                                onClick={() => onDeleteComment(reply.id)}
                                                className="text-red-500 hover:underline cursor-pointer"
                                              >
                                                {isMm ? 'ဖျက်' : 'Delete'}
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}

                                  {activeReplyTarget?.commentId === comment.id && (
                                    <div className="space-y-1.5 pt-1">
                                      <form
                                        onSubmit={(e) => {
                                          e.preventDefault();
                                          handleAddReply(post, comment.id);
                                        }}
                                        className="flex items-center gap-2"
                                      >
                                        {currentUser && (
                                          <UserAvatar
                                            name={currentUser.displayName}
                                            photoURL={currentUser.photoURL}
                                            sizeClass="h-7 w-7"
                                          />
                                        )}
                                        <input
                                          type="text"
                                          autoFocus
                                          maxLength={1500}
                                          value={replyDraft}
                                          onChange={(e) => setReplyDraft(e.target.value)}
                                          placeholder={
                                            isMm
                                              ? `${activeReplyTarget.authorName} ထံ ပြန်ဖြေပါ...`
                                              : `Reply to ${activeReplyTarget.authorName}...`
                                          }
                                          className="flex-1 h-9 px-3 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#048A4B]"
                                        />
                                        <button
                                          type="submit"
                                          disabled={
                                            submittingCommentId === comment.id || !replyDraft.trim()
                                          }
                                          className="h-9 px-3 rounded-full bg-[#048A4B] text-white text-xs font-semibold inline-flex items-center justify-center disabled:opacity-50 cursor-pointer"
                                        >
                                          {submittingCommentId === comment.id ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                          ) : (
                                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                                          )}
                                        </button>
                                      </form>
                                      {replyError && (
                                        <p role="alert" className="text-[11px] font-medium text-red-600 dark:text-red-400 pl-9">
                                          {replyError}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {/* Add Top-level Comment Input */}
                        <div className="space-y-1.5 pt-1">
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleAddTopComment(post);
                            }}
                            className="flex items-center gap-2"
                          >
                            {currentUser ? (
                              <UserAvatar
                                name={currentUser.displayName}
                                photoURL={currentUser.photoURL}
                                sizeClass="h-8 w-8"
                              />
                            ) : (
                              <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
                            )}
                            <input
                              type="text"
                              readOnly={!currentUser}
                              maxLength={1500}
                              value={commentDrafts[post.id] || ''}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [post.id]: e.target.value,
                                }))
                              }
                              onClick={() => {
                                if (!currentUser) onOpenAuthModal();
                              }}
                              placeholder={
                                isMm ? 'မှတ်ချက် ရေးသားပါ...' : 'Write a comment...'
                              }
                              className="flex-1 h-9 px-3.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#048A4B]"
                            />
                            <button
                              type="submit"
                              disabled={
                                submittingCommentId === post.id ||
                                !(commentDrafts[post.id] || '').trim()
                              }
                              aria-label="Send comment"
                              className="h-9 w-9 rounded-full bg-[#048A4B] hover:bg-[#036E3C] text-white inline-flex items-center justify-center disabled:opacity-50 cursor-pointer shrink-0"
                            >
                              {submittingCommentId === post.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </form>
                          {commentErrorByPost[post.id] && (
                            <p
                              role="alert"
                              data-testid="comment-error-banner"
                              className="text-[11px] font-medium text-red-600 dark:text-red-400 pl-10"
                            >
                              {commentErrorByPost[post.id]}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}

            {/* Loading Skeleton Effect for Older Posts */}
            {isLoadingOlder && (
              <div className="space-y-4">
                <PostSkeletonCard />
                <div className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-[#048A4B] dark:text-emerald-400">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{isMm ? 'ပို့စ်အဟောင်းများ ဆွဲတင်နေသည်...' : 'Loading older posts...'}</span>
                </div>
              </div>
            )}

            {/* Scroll Sentinel + Fallback Load Button */}
            <div ref={sentinelRef} className="pt-1 pb-4 text-center">
              {hasMore ? (
                !isLoadingOlder && (
                  <button
                    type="button"
                    data-testid="load-older-posts-btn"
                    onClick={triggerLoadOlder}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C18] hover:border-[#048A4B] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 btn-snappy cursor-pointer"
                  >
                    <span>
                      {isMm
                        ? `ပို့စ်အဟောင်း ${remaining} ခု ဆက်ကြည့်ရန်`
                        : `Load older posts (${remaining} remaining)`}
                    </span>
                  </button>
                )
              ) : (
                sortedFilteredPosts.length > 0 && (
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    {isMm
                      ? 'ပို့စ်အဟောင်းများ အားလုံး ပြသပြီးပါပြီ။'
                      : "You're all caught up on older posts."}
                  </p>
                )
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Back to top floating pill */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          className="fixed right-4 bottom-24 md:bottom-6 z-40 h-10 px-3.5 rounded-full bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold shadow-lg inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isMm ? 'အပေါ်သို့' : 'Top'}</span>
        </button>
      )}

      <CreateGroupModal
        open={createGroupOpen}
        language={language}
        onClose={() => setCreateGroupOpen(false)}
        onCreate={onCreateGroup}
      />
    </main>
  );
}
