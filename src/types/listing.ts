export type CategoryId =
  | 'food'
  | 'grocery'
  | 'legal-immigration'
  | 'health-dental'
  | 'tax-accounting'
  | 'real-estate'
  | 'monastery-faith'
  | 'remittance-finance'
  | 'auto-repair'
  | 'beauty-wellness'
  | 'education-youth'
  | 'community-ngo';

export interface CategoryMeta {
  id: CategoryId;
  name_en: string;
  name_mm: string;
  short_en: string;
  keywords: string[];
}

export interface Listing {
  id: string;
  slug: string;
  name_en: string;
  name_mm: string | null;
  category: CategoryId;
  state: string;
  city: string;
  zip?: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  website: string | null;
  facebook: string | null;
  instagram: string | null;
  telegram: string | null;
  languages: string[];
  hours: string | null;
  tags: string[];
  verified: boolean;
  source_url: string | null;
  base_points: number;
  review_count: number;
  avg_rating: number;
  is_sample?: boolean;
  createdBy?: string | null;
  updated_at?: string;
}

export type SortOption = 'relevance' | 'highest-points' | 'most-reviewed' | 'highest-rated';

export interface SearchFilters {
  query: string;
  state: string;
  category: CategoryId | 'all';
  verifiedOnly: boolean;
  savedOnly: boolean;
  sort: SortOption;
}
