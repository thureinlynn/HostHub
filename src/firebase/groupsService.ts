import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { ForumGroup, GroupComment, GroupPost } from '../types/groups';
import { auth, db, handleFirestoreError, OperationType } from './client';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value.trim()) return value;
  return new Date().toISOString();
}

export async function fetchCustomGroupsFromFirestore(): Promise<ForumGroup[]> {
  try {
    const q = query(collection(db, 'groups'), orderBy('createdAt', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        nameEn: String(data.nameEn || ''),
        nameMm: String(data.nameMm || data.nameEn || ''),
        descriptionEn: String(data.descriptionEn || ''),
        descriptionMm: String(data.descriptionMm || ''),
        icon: data.icon || 'users',
        color: data.color || 'emerald',
        isPreset: Boolean(data.isPreset),
        memberCount: Number(data.memberCount || 1),
        createdBy: String(data.createdBy || ''),
        createdAt: toIso(data.createdAt),
      } as ForumGroup;
    });
  } catch {
    return [];
  }
}

export async function createGroupInFirestore(
  group: Omit<ForumGroup, 'createdAt' | 'createdBy'>,
): Promise<ForumGroup> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Must be signed in as admin to create a group.');
  const path = `groups/${group.id}`;
  try {
    await setDoc(doc(db, 'groups', group.id), {
      ...group,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    return {
      ...group,
      createdBy: uid,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGroupInFirestore(groupId: string): Promise<void> {
  const path = `groups/${groupId}`;
  try {
    await deleteDoc(doc(db, 'groups', groupId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchGroupPostsFromFirestore(
  groupId?: string,
  maxItems = 100,
): Promise<GroupPost[]> {
  try {
    const q = groupId
      ? query(
          collection(db, 'group_posts'),
          where('groupId', '==', groupId),
          orderBy('createdAt', 'desc'),
          limit(maxItems),
        )
      : query(collection(db, 'group_posts'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        groupId: String(data.groupId || ''),
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'Member'),
        authorAvatar: String(data.authorAvatar || ''),
        authorRole: data.authorRole || 'user',
        content: String(data.content || ''),
        ...(typeof data.imageUrl === 'string' && data.imageUrl ? { imageUrl: data.imageUrl } : {}),
        topic: data.topic || 'discussion',
        likedBy: Array.isArray(data.likedBy) ? data.likedBy.map(String) : [],
        commentCount: Number(data.commentCount || 0),
        createdAt: toIso(data.createdAt),
      } as GroupPost;
    });
  } catch {
    return [];
  }
}

export async function createGroupPostInFirestore(post: GroupPost): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Must be signed in to post.');
  const path = `group_posts/${post.id}`;
  const payload: Record<string, unknown> = {
    id: post.id,
    groupId: post.groupId,
    authorId: uid,
    authorName: post.authorName.slice(0, 80),
    authorAvatar: post.authorAvatar.slice(0, 600),
    authorRole: post.authorRole === 'community' ? 'user' : post.authorRole,
    content: post.content.slice(0, 3000),
    topic: post.topic,
    likedBy: [],
    commentCount: 0,
    createdAt: serverTimestamp(),
  };
  if (post.imageUrl) {
    payload.imageUrl = post.imageUrl.slice(0, 600);
  }
  try {
    await setDoc(doc(db, 'group_posts', post.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function togglePostLikeInFirestore(
  postId: string,
  userId: string,
  willLike: boolean,
): Promise<void> {
  const path = `group_posts/${postId}`;
  try {
    await updateDoc(doc(db, 'group_posts', postId), {
      likedBy: willLike ? arrayUnion(userId) : arrayRemove(userId),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGroupPostInFirestore(postId: string): Promise<void> {
  const path = `group_posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'group_posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchGroupCommentsFromFirestore(
  maxItems = 250,
): Promise<GroupComment[]> {
  try {
    const q = query(
      collection(db, 'group_comments'),
      orderBy('createdAt', 'asc'),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        postId: String(data.postId || ''),
        groupId: String(data.groupId || ''),
        parentCommentId:
          typeof data.parentCommentId === 'string' && data.parentCommentId
            ? data.parentCommentId
            : null,
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'Member'),
        authorAvatar: String(data.authorAvatar || ''),
        authorRole: data.authorRole || 'user',
        content: String(data.content || ''),
        likedBy: Array.isArray(data.likedBy) ? data.likedBy.map(String) : [],
        createdAt: toIso(data.createdAt),
      } as GroupComment;
    });
  } catch {
    return [];
  }
}

export async function createGroupCommentInFirestore(
  comment: GroupComment,
  isStarterPost = false,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Must be signed in to comment.');
  const path = `group_comments/${comment.id}`;
  try {
    await setDoc(doc(db, 'group_comments', comment.id), {
      id: comment.id,
      postId: comment.postId,
      groupId: comment.groupId,
      parentCommentId: comment.parentCommentId,
      authorId: uid,
      authorName: comment.authorName.slice(0, 80),
      authorAvatar: comment.authorAvatar.slice(0, 600),
      authorRole: comment.authorRole === 'community' ? 'user' : comment.authorRole,
      content: comment.content.slice(0, 1500),
      likedBy: [],
      createdAt: serverTimestamp(),
    });
    if (!isStarterPost) {
      await updateDoc(doc(db, 'group_posts', comment.postId), {
        commentCount: increment(1),
      }).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleCommentLikeInFirestore(
  commentId: string,
  userId: string,
  willLike: boolean,
): Promise<void> {
  const path = `group_comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'group_comments', commentId), {
      likedBy: willLike ? arrayUnion(userId) : arrayRemove(userId),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGroupCommentInFirestore(commentId: string): Promise<void> {
  const path = `group_comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'group_comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
