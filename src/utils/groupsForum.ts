import type {
  AppNotification,
  CommentThreadNode,
  GroupComment,
  GroupPost,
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

export function paginatePosts<T extends { createdAt: string }>(
  posts: T[],
  visibleCount: number,
): { items: T[]; hasMore: boolean; remaining: number } {
  const sorted = [...posts].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const safeCount = Math.max(1, visibleCount);
  const items = sorted.slice(0, safeCount);
  const remaining = Math.max(0, sorted.length - items.length);
  return {
    items,
    hasMore: remaining > 0,
    remaining,
  };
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
  savedCount: number;
}): AppNotification[] {
  const items: AppNotification[] = [];
  const { posts, comments, currentUserId, readIds, savedCount } = params;

  const userPostIds = new Set(
    currentUserId
      ? posts.filter((p) => p.authorId === currentUserId).map((p) => p.id)
      : [],
  );

  // Recent replies & comments on user's posts first
  const sortedComments = [...comments].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  for (const c of sortedComments) {
    if (currentUserId && c.authorId !== currentUserId && userPostIds.has(c.postId)) {
      const id = `notif-cmt-${c.id}`;
      items.push({
        id,
        type: c.parentCommentId ? 'reply' : 'comment',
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
    if (items.length >= 4) break;
  }

  // Recent community posts
  const sortedPosts = [...posts].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  for (const p of sortedPosts) {
    if (currentUserId && p.authorId === currentUserId) continue;
    const id = `notif-post-${p.id}`;
    items.push({
      id,
      type: 'post',
      titleEn: `New post from ${p.authorName}`,
      titleMm: `${p.authorName} ထံမှ ပို့စ်အသစ်`,
      bodyEn: p.content.slice(0, 90),
      bodyMm: p.content.slice(0, 90),
      groupId: p.groupId,
      postId: p.id,
      createdAt: p.createdAt,
      read: readIds.has(id),
    });
    if (items.length >= 7) break;
  }

  if (savedCount > 0) {
    const id = 'notif-system-saved';
    items.push({
      id,
      type: 'system',
      titleEn: `${savedCount} saved ${savedCount === 1 ? 'business' : 'businesses'} ready`,
      titleMm: `သိမ်းဆည်းထားသော လုပ်ငန်း ${savedCount} ခု ရှိသည်`,
      bodyEn: 'Tap the bookmark icon anytime to organize your saved folders.',
      bodyMm: 'သိမ်းထားသော လုပ်ငန်းများကို ဖိုင်တွဲများခွဲ၍ စီမံနိုင်ပါသည်။',
      createdAt: new Date('2026-12-27T12:00:00.000Z').toISOString(),
      read: readIds.has(id),
    });
  }

  return items.slice(0, 8);
}
