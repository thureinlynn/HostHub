import assert from 'node:assert/strict';
import test from 'node:test';
import type { GroupComment, GroupPost } from '../types/groups';
import {
  buildCommentTree,
  buildGroupNotifications,
  formatPostDateTime,
  formatRelativeTime,
  makeGroupSlugId,
  paginatePosts,
  sanitizeGroupImageUrl,
  sortAndFilterGroupPosts,
} from './groupsForum';

test('formatPostDateTime returns readable date and time', () => {
  const out = formatPostDateTime('2026-12-27T17:15:00.000Z');
  assert.match(out, /2026/);
  assert.match(out, /:/);
});

test('formatRelativeTime handles just now, minutes, hours, and days', () => {
  const now = Date.parse('2026-12-27T18:00:00.000Z');
  assert.equal(formatRelativeTime('2026-12-27T17:59:30.000Z', now), 'Just now');
  assert.equal(formatRelativeTime('2026-12-27T17:45:00.000Z', now), '15m ago');
  assert.equal(formatRelativeTime('2026-12-27T15:00:00.000Z', now), '3h ago');
  assert.equal(formatRelativeTime('2026-12-25T18:00:00.000Z', now), '2d ago');
});

test('buildCommentTree nests replies under parent comment in chronological order', () => {
  const comments: GroupComment[] = [
    {
      id: 'r2',
      postId: 'p1',
      groupId: 'general',
      parentCommentId: 'c1',
      authorId: 'u3',
      authorName: 'C',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Second reply',
      likedBy: [],
      createdAt: '2026-12-27T12:03:00.000Z',
    },
    {
      id: 'c1',
      postId: 'p1',
      groupId: 'general',
      parentCommentId: null,
      authorId: 'u1',
      authorName: 'A',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Root comment',
      likedBy: [],
      createdAt: '2026-12-27T12:00:00.000Z',
    },
    {
      id: 'r1',
      postId: 'p1',
      groupId: 'general',
      parentCommentId: 'c1',
      authorId: 'u2',
      authorName: 'B',
      authorAvatar: '',
      authorRole: 'user',
      content: 'First reply',
      likedBy: [],
      createdAt: '2026-12-27T12:01:00.000Z',
    },
    {
      id: 'orphan',
      postId: 'p1',
      groupId: 'general',
      parentCommentId: 'missing-parent',
      authorId: 'u4',
      authorName: 'D',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Orphan promoted',
      likedBy: [],
      createdAt: '2026-12-27T12:05:00.000Z',
    },
  ];

  const tree = buildCommentTree(comments);
  assert.equal(tree.length, 2);
  assert.equal(tree[0].id, 'c1');
  assert.deepEqual(
    tree[0].replies.map((r) => r.id),
    ['r1', 'r2'],
  );
  assert.equal(tree[1].id, 'orphan');
});

test('paginatePosts returns newest posts first and tracks remaining older posts', () => {
  const posts = [
    { id: 'old', createdAt: '2026-12-01T00:00:00.000Z' },
    { id: 'new', createdAt: '2026-12-27T00:00:00.000Z' },
    { id: 'mid', createdAt: '2026-12-15T00:00:00.000Z' },
  ];
  const page1 = paginatePosts(posts, 2);
  assert.deepEqual(
    page1.items.map((p) => p.id),
    ['new', 'mid'],
  );
  assert.equal(page1.hasMore, true);
  assert.equal(page1.remaining, 1);

  const page2 = paginatePosts(posts, 5);
  assert.equal(page2.items.length, 3);
  assert.equal(page2.hasMore, false);
  assert.equal(page2.remaining, 0);
});

test('sortAndFilterGroupPosts bumps commented posts to top by default and supports sort/topic/my-posts filters', () => {
  const posts: GroupPost[] = [
    {
      id: 'p-oldest-bumped',
      groupId: 'general',
      authorId: 'u-me',
      authorName: 'Me',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Old post bumped by reply',
      topic: 'question',
      likedBy: ['u2'],
      commentCount: 1,
      createdAt: '2026-12-20T10:00:00.000Z',
    },
    {
      id: 'p-mid-engaged',
      groupId: 'general',
      authorId: 'u-2',
      authorName: 'Alex',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Most discussed & liked post',
      topic: 'recommendation',
      likedBy: ['u-me', 'u-3', 'u-4'],
      commentCount: 3,
      createdAt: '2026-12-25T10:00:00.000Z',
    },
    {
      id: 'p-newest',
      groupId: 'general',
      authorId: 'u-me',
      authorName: 'Me',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Brand new post without comments',
      topic: 'discussion',
      likedBy: [],
      commentCount: 0,
      createdAt: '2026-12-27T10:00:00.000Z',
    },
  ];
  const comments: GroupComment[] = [
    {
      id: 'c-late',
      postId: 'p-oldest-bumped',
      groupId: 'general',
      parentCommentId: null,
      authorId: 'u-2',
      authorName: 'Alex',
      authorAvatar: '',
      authorRole: 'user',
      content: 'New reply bumps old post!',
      likedBy: [],
      createdAt: '2026-12-28T09:00:00.000Z',
    },
    {
      id: 'c-early-1',
      postId: 'p-mid-engaged',
      groupId: 'general',
      parentCommentId: null,
      authorId: 'u-me',
      authorName: 'Me',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Nice!',
      likedBy: [],
      createdAt: '2026-12-25T11:00:00.000Z',
    },
  ];

  // Default ('active') puts p-oldest-bumped first because of c-late comment
  assert.deepEqual(
    sortAndFilterGroupPosts({ posts, comments }).map((p) => p.id),
    ['p-oldest-bumped', 'p-newest', 'p-mid-engaged'],
  );

  // 'latest' ignores comments and uses post.createdAt
  assert.deepEqual(
    sortAndFilterGroupPosts({ posts, comments, sortBy: 'latest' }).map((p) => p.id),
    ['p-newest', 'p-mid-engaged', 'p-oldest-bumped'],
  );

  // 'most_commented' orders by comment count descending
  assert.deepEqual(
    sortAndFilterGroupPosts({ posts, comments, sortBy: 'most_commented' }).map((p) => p.id),
    ['p-mid-engaged', 'p-oldest-bumped', 'p-newest'],
  );

  // 'most_liked' orders by likes descending
  assert.deepEqual(
    sortAndFilterGroupPosts({ posts, comments, sortBy: 'most_liked' }).map((p) => p.id),
    ['p-mid-engaged', 'p-oldest-bumped', 'p-newest'],
  );

  // Author filter ('My Posts') + topic filter
  assert.deepEqual(
    sortAndFilterGroupPosts({ posts, comments, authorIdFilter: 'u-me' }).map((p) => p.id),
    ['p-oldest-bumped', 'p-newest'],
  );
  assert.deepEqual(
    sortAndFilterGroupPosts({
      posts,
      comments,
      authorIdFilter: 'u-me',
      topicFilter: 'question',
    }).map((p) => p.id),
    ['p-oldest-bumped'],
  );
});

test('sanitizeGroupImageUrl permits only https URLs', () => {
  assert.equal(
    sanitizeGroupImageUrl('https://example.com/photo.jpg'),
    'https://example.com/photo.jpg',
  );
  assert.equal(sanitizeGroupImageUrl('http://example.com/photo.jpg'), undefined);
  assert.equal(sanitizeGroupImageUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeGroupImageUrl('   '), undefined);
});

test('makeGroupSlugId creates Firestore-safe alphanumeric IDs', () => {
  const id = makeGroupSlugId('NYC Moms & Parents!');
  assert.match(id, /^[a-z0-9-]+$/);
  assert.ok(id.startsWith('nyc-moms-parents-'));
});

test('buildGroupNotifications notifies only likes/comments on your posts and likes/replies on your comments', () => {
  const posts: GroupPost[] = [
    {
      id: 'p1',
      groupId: 'general',
      authorId: 'u-me',
      authorName: 'Me',
      authorAvatar: '',
      authorRole: 'user',
      content: 'My question post',
      topic: 'question',
      likedBy: ['u-me', 'u-other', 'u-third'],
      commentCount: 2,
      createdAt: '2026-12-27T10:00:00.000Z',
    },
    {
      id: 'p2',
      groupId: 'food-spots',
      authorId: 'u-other',
      authorName: 'Helper',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Unrelated post by another member',
      topic: 'recommendation',
      likedBy: ['u-third'],
      commentCount: 1,
      createdAt: '2026-12-27T11:00:00.000Z',
    },
  ];
  const comments: GroupComment[] = [
    {
      id: 'c1',
      postId: 'p1',
      groupId: 'general',
      parentCommentId: null,
      authorId: 'u-other',
      authorName: 'Helper',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Comment on your post',
      likedBy: [],
      createdAt: '2026-12-27T12:00:00.000Z',
    },
    {
      id: 'c-my-cmt',
      postId: 'p2',
      groupId: 'food-spots',
      parentCommentId: null,
      authorId: 'u-me',
      authorName: 'Me',
      authorAvatar: '',
      authorRole: 'user',
      content: 'My comment on another post',
      likedBy: ['u-other'],
      createdAt: '2026-12-27T12:15:00.000Z',
    },
    {
      id: 'c-reply-to-me',
      postId: 'p2',
      groupId: 'food-spots',
      parentCommentId: 'c-my-cmt',
      authorId: 'u-third',
      authorName: 'Su',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Reply to your comment!',
      likedBy: [],
      createdAt: '2026-12-27T12:30:00.000Z',
    },
    {
      id: 'c-self',
      postId: 'p1',
      groupId: 'general',
      parentCommentId: null,
      authorId: 'u-me',
      authorName: 'Me',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Self comment should never notify',
      likedBy: [],
      createdAt: '2026-12-27T12:45:00.000Z',
    },
  ];

  // Signed-out user receives no personal notifications
  assert.equal(
    buildGroupNotifications({
      posts,
      comments,
      currentUserId: null,
      readIds: new Set(),
    }).length,
    0,
  );

  const list = buildGroupNotifications({
    posts,
    comments,
    currentUserId: 'u-me',
    readIds: new Set(['notif-cmt-c1']),
    nameByUid: { 'u-other': 'Helper', 'u-third': 'Su' },
  });

  // Never emits broadcast 'post' or 'system' notifications, or self comments
  assert.equal(list.some((n) => n.type === 'post' || n.type === 'system'), false);
  assert.equal(list.some((n) => n.id.includes('c-self')), false);

  // Includes: reply to my comment, like on my comment, comment on my post, like on my post
  assert.equal(list.length, 4);
  assert.equal(list[0].type, 'reply');
  assert.match(list[0].titleEn, /Su replied to your comment/);
  assert.equal(list.find((n) => n.id === 'notif-cmt-c1')?.read, true);
  assert.ok(list.some((n) => n.type === 'like' && n.titleEn.includes('liked your comment')));
  assert.ok(
    list.some((n) => n.type === 'like' && n.titleEn === 'Helper and 1 other liked your post'),
  );
});
