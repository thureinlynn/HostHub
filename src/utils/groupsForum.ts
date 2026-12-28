import type {
  AppNotification,
  CommentThreadNode,
  GroupComment,
  GroupPost,
  GroupPostSort,
  PostTopicTag,
} from '../types/groups';

export function formatPostDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeTime(iso: string, nowMs = Date.now()): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo}mo ago`;
  return `${Math.floor(diffMo / 12)}y ago`;
}

export function buildCommentTree(comments: GroupComment[]): CommentThreadNode[] {
  const sorted = [...comments].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
  const topLevel: CommentThreadNode[] = [];
  const byId = new Map<string, CommentThreadNode>();
  const orphanReplies: GroupComment[] = [];

  for (const c of sorted) {
    if (!c.parentCommentId) {
      const node: CommentThreadNode = { ...c, replies: [] };
      topLevel.push(node);
      byId.set(c.id, node);
    } else {
      orphanReplies.push(c);
    }
  }

  for (const reply of orphanReplies) {
    const parent = reply.parentCommentId ? byId.get(reply.parentCommentId) : undefined;
    if (parent) {
      parent.replies.push(reply);
    } else {
      // Promote dangling reply cleanly to top-level so no comment is ever hidden.
      topLevel.push({ ...reply, replies: [] });
    }
  }

  return topLevel;
}

export function getPostLastActivityMs(
  post: Pick<GroupPost, 'createdAt'>,
  postComments: Pick<GroupComment, 'createdAt'>[] = [],
): number {
  let latestMs = Date.parse(post.createdAt);
  if (Number.isNaN(latestMs)) latestMs = 0;
  for (const c of postComments) {
    const cMs = Date.parse(c.createdAt);
    if (!Number.isNaN(cMs) && cMs > latestMs) {
      latestMs = cMs;
    }
  }
  return latestMs;
}

export function sortAndFilterGroupPosts(params: {
  posts: GroupPost[];
  comments: GroupComment[];
  sortBy?: GroupPostSort;
  topicFilter?: PostTopicTag | 'all';
  authorIdFilter?: string | null;
}): GroupPost[] {
  const {
    posts,
    comments,
    sortBy = 'active',
    topicFilter = 'all',
    authorIdFilter = null,
  } = params;

  const commentsByPost = new Map<string, GroupComment[]>();
  for (const c of comments) {
    const list = commentsByPost.get(c.postId);
    if (list) list.push(c);
    else commentsByPost.set(c.postId, [c]);
  }

  const filtered = posts.filter((post) => {
    if (authorIdFilter && post.authorId !== authorIdFilter) return false;
    if (topicFilter !== 'all' && post.topic !== topicFilter) return false;
    return true;
  });

  return [...filtered].sort((a, b) => {
    const aComments = commentsByPost.get(a.id) ?? [];
    const bComments = commentsByPost.get(b.id) ?? [];
    const aActivity = getPostLastActivityMs(a, aComments);
    const bActivity = getPostLastActivityMs(b, bComments);

    if (sortBy === 'latest') {
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    }

    if (sortBy === 'most_commented') {
      const aCount = Math.max(a.commentCount, aComments.length);
      const bCount = Math.max(b.commentCount, bComments.length);
      if (bCount !== aCount) return bCount - aCount;
      if (b.likedBy.length !== a.likedBy.length) return b.likedBy.length - a.likedBy.length;
      return bActivity - aActivity;
    }

    if (sortBy === 'most_liked') {
      if (b.likedBy.length !== a.likedBy.length) return b.likedBy.length - a.likedBy.length;
      const aCount = Math.max(a.commentCount, aComments.length);
      const bCount = Math.max(b.commentCount, bComments.length);
      if (bCount !== aCount) return bCount - aCount;
      return bActivity - aActivity;
    }

    // Default ('active'): bumps posts with the newest comments/replies to the top
    if (bActivity !== aActivity) return bActivity - aActivity;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

export function slicePaginatedPosts<T>(
  sortedPosts: T[],
  visibleCount: number,
): { items: T[]; hasMore: boolean; remaining: number } {
  const safeCount = Math.max(1, visibleCount);
  const items = sortedPosts.slice(0, safeCount);
  const remaining = Math.max(0, sortedPosts.length - items.length);
  return {
    items,
    hasMore: remaining > 0,
    remaining,
  };
}

export function paginatePosts<T extends { createdAt: string }>(
  posts: T[],
  visibleCount: number,
): { items: T[]; hasMore: boolean; remaining: number } {
  const sorted = [...posts].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  return slicePaginatedPosts(sorted, visibleCount);
}

export function sanitizeGroupImageUrl(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 600);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function makeGroupSlugId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'group'}-${suffix}`;
}

export function buildGroupNotifications(params: {
  posts: GroupPost[];
  comments: GroupComment[];
  currentUserId: string | null;
  readIds: Set<string>;
  nameByUid?: Record<string, string>;
}): AppNotification[] {
  const { posts, comments, currentUserId, readIds, nameByUid } = params;
  if (!currentUserId) return [];

  const knownNames = new Map<string, string>();
  if (nameByUid) {
    for (const [uid, name] of Object.entries(nameByUid)) {
      if (uid && name) knownNames.set(uid, name);
    }
  }
  for (const p of posts) {
    if (p.authorId && p.authorName) knownNames.set(p.authorId, p.authorName);
  }
  for (const c of comments) {
    if (c.authorId && c.authorName) knownNames.set(c.authorId, c.authorName);
  }

  const formatActors = (uids: string[]): { en: string; mm: string } => {
    const names = uids
      .map((uid) => knownNames.get(uid))
      .filter((name): name is string => Boolean(name));
    if (uids.length === 1) {
      const single = names[0];
      return {
        en: single || 'Someone',
        mm: single || 'တစ်စုံတစ်ဦး',
      };
    }
    const othersCount = uids.length - 1;
    if (names.length > 0) {
      return {
        en: `${names[0]} and ${othersCount} ${othersCount === 1 ? 'other' : 'others'}`,
        mm: `${names[0]} နှင့် အခြား ${othersCount} ဦး`,
      };
    }
    return {
      en: `${uids.length} people`,
      mm: `လူ ${uids.length} ဦး`,
    };
  };

  const postById = new Map(posts.map((p) => [p.id, p]));
  const commentById = new Map(comments.map((c) => [c.id, c]));
  const items: AppNotification[] = [];

  // 1. Comments on user's posts & replies to user's comments
  for (const c of comments) {
    if (c.authorId === currentUserId) continue;
    const post = postById.get(c.postId);
    const parent = c.parentCommentId ? commentById.get(c.parentCommentId) : undefined;

    if (parent && parent.authorId === currentUserId) {
      const id = `notif-reply-${c.id}`;
      items.push({
        id,
        type: 'reply',
        titleEn: `${c.authorName} replied to your comment`,
        titleMm: `${c.authorName} မှ သင့်မှတ်ချက်ကို ပြန်ဖြေခဲ့သည်`,
        bodyEn: c.content.slice(0, 90),
        bodyMm: c.content.slice(0, 90),
        groupId: c.groupId,
        postId: c.postId,
        createdAt: c.createdAt,
        read: readIds.has(id),
      });
      continue;
    }

    if (post && post.authorId === currentUserId) {
      const id = `notif-cmt-${c.id}`;
      items.push({
        id,
        type: 'comment',
        titleEn: `${c.authorName} commented on your post`,
        titleMm: `${c.authorName} မှ သင့်ပို့စ်တွင် မှတ်ချက်ပေးခဲ့သည်`,
        bodyEn: c.content.slice(0, 90),
        bodyMm: c.content.slice(0, 90),
        groupId: c.groupId,
        postId: c.postId,
        createdAt: c.createdAt,
        read: readIds.has(id),
      });
    }
  }

  // 2. Likes on user's posts
  for (const p of posts) {
    if (p.authorId !== currentUserId) continue;
    const otherLikers = p.likedBy.filter((uid) => uid !== currentUserId);
    if (otherLikers.length === 0) continue;
    const actors = formatActors(otherLikers);
    const id = `notif-post-like-${p.id}-${otherLikers.length}`;
    items.push({
      id,
      type: 'like',
      titleEn: `${actors.en} liked your post`,
      titleMm: `${actors.mm} မှ သင့်ပို့စ်ကို နှစ်သက်ခဲ့သည်`,
      bodyEn: p.content.slice(0, 90),
      bodyMm: p.content.slice(0, 90),
      groupId: p.groupId,
      postId: p.id,
      createdAt: p.createdAt,
      read: readIds.has(id),
    });
  }

  // 3. Likes on user's comments & replies
  for (const c of comments) {
    if (c.authorId !== currentUserId) continue;
    const otherLikers = c.likedBy.filter((uid) => uid !== currentUserId);
    if (otherLikers.length === 0) continue;
    const actors = formatActors(otherLikers);
    const id = `notif-cmt-like-${c.id}-${otherLikers.length}`;
    items.push({
      id,
      type: 'like',
      titleEn: `${actors.en} liked your comment`,
      titleMm: `${actors.mm} မှ သင့်မှတ်ချက်ကို နှစ်သက်ခဲ့သည်`,
      bodyEn: c.content.slice(0, 90),
      bodyMm: c.content.slice(0, 90),
      groupId: c.groupId,
      postId: c.postId,
      createdAt: c.createdAt,
      read: readIds.has(id),
    });
  }

  items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return items.slice(0, 15);
}
