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

test('buildGroupNotifications prioritizes comments on current user posts and marks read state', () => {
  const posts: GroupPost[] = [
    {
      id: 'p1',
      groupId: 'general',
      authorId: 'u-me',
      authorName: 'Me',
      authorAvatar: '',
      authorRole: 'user',
      content: 'My post',
      topic: 'question',
      likedBy: [],
      commentCount: 1,
      createdAt: '2026-12-27T10:00:00.000Z',
    },
    {
      id: 'p2',
      groupId: 'food-spots',
      authorId: 'u-other',
      authorName: 'Other',
      authorAvatar: '',
      authorRole: 'user',
      content: 'Great mohinga spot',
      topic: 'recommendation',
      likedBy: [],
      commentCount: 0,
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
      content: 'Here is the address!',
      likedBy: [],
      createdAt: '2026-12-27T12:00:00.000Z',
    },
  ];

  const list = buildGroupNotifications({
    posts,
    comments,
    currentUserId: 'u-me',
    readIds: new Set(['notif-cmt-c1']),
    savedCount: 2,
  });

  assert.equal(list[0].type, 'comment');
  assert.equal(list[0].read, true);
  assert.ok(list.some((n) => n.type === 'post'));
  assert.ok(list.some((n) => n.type === 'system'));
});
