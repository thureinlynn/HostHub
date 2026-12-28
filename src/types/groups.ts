export type GroupIconId =
  | 'users'
  | 'utensils'
  | 'briefcase'
  | 'scale'
  | 'heart'
  | 'shopping'
  | 'compass'
  | 'graduation'
  | 'home'
  | 'sparkles';

export type GroupAccentColor =
  | 'emerald'
  | 'amber'
  | 'blue'
  | 'rose'
  | 'violet'
  | 'teal';

export type PostTopicTag = 'discussion' | 'question' | 'recommendation' | 'event' | 'update';

export type GroupPostSort = 'active' | 'latest' | 'most_commented' | 'most_liked';

export interface ForumGroup {
  id: string;
  nameEn: string;
  nameMm: string;
  descriptionEn: string;
  descriptionMm: string;
  icon: GroupIconId;
  color: GroupAccentColor;
  isPreset: boolean;
  memberCount: number;
  createdBy: string;
  createdAt: string;
}

export interface GroupPost {
  id: string;
  groupId: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  authorRole: 'user' | 'moderator' | 'admin' | 'community';
  content: string;
  imageUrl?: string;
  topic: PostTopicTag;
  likedBy: string[];
  commentCount: number;
  createdAt: string;
  isStarter?: boolean;
}

export interface GroupComment {
  id: string;
  postId: string;
  groupId: string;
  parentCommentId: string | null;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  authorRole: 'user' | 'moderator' | 'admin' | 'community';
  content: string;
  likedBy: string[];
  createdAt: string;
  isStarter?: boolean;
}

export interface CommentThreadNode extends GroupComment {
  replies: GroupComment[];
}

export interface AppNotification {
  id: string;
  type: 'reply' | 'comment' | 'post' | 'like' | 'system';
  titleEn: string;
  titleMm: string;
  bodyEn: string;
  bodyMm: string;
  groupId?: string;
  postId?: string;
  createdAt: string;
  read: boolean;
}
