import type { CategoryId } from './listing';

export interface RagListingContext {
  id: string;
  slug: string;
  name_en: string;
  name_mm: string | null;
  category: CategoryId;
  state: string;
  city: string;
  address: string | null;
  phone: string | null;
  website: string | null;
  hours: string | null;
  languages: string[];
  tags: string[];
  verified: boolean;
  avg_rating: number;
  review_count: number;
  reviews_excerpt?: string[];
}

export interface RagGroupContext {
  id: string;
  nameEn: string;
  nameMm: string;
  descriptionEn: string;
  recentTopics: string[];
}

export interface RagMatchedPostContext {
  id: string;
  groupId: string;
  groupName: string;
  authorName: string;
  excerpt: string;
  tags: string[];
  likesCount: number;
}

export interface RagTurnMessage {
  role: 'user' | 'assistant';
  content: string;
  recommendedSlugs?: string[];
  followUpQuestions?: string[];
  suggestedRoute?: 'pages' | 'groups' | 'saved' | 'settings' | 'profile' | null;
  sources?: string[];
  model?: string;
  queryText?: string;
  feedback?: 'up' | 'down' | null;
}

export interface RagSearchResponse {
  answer: string;
  recommendedSlugs: string[];
  followUpQuestions: string[];
  suggestedRoute: 'pages' | 'groups' | 'saved' | 'settings' | 'profile' | null;
  retrievedCount: number;
  model: string;
  sources?: string[];
}

