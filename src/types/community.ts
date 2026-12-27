export interface Review {
  id: string;
  listing_id: string;
  user_id?: string;
  author_name: string;
  author_avatar?: string;
  rating: number;
  comment: string;
  helpful_count: number;
  created_at: string;
}

export interface SuggestedEdit {
  id: string;
  listing_id: string;
  listing_name: string;
  field: string;
  suggested_value: string;
  reason: string;
  source_url: string | null;
  created_at: string;
  status: 'pending' | 'applied';
}

export type PointActionType = 'review' | 'suggest_edit' | 'helpful_vote';

export interface PointEvent {
  id: string;
  action: PointActionType;
  points: number;
  target_id: string;
  created_at: string;
}

export interface UserPointsSummary {
  totalPoints: number;
  levelNumber: number;
  levelTitle_en: string;
  levelTitle_mm: string;
  nextLevelPoints: number;
  events: PointEvent[];
}
