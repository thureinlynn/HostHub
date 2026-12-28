export type AuthProviderType = 'email' | 'google';
export type UserRole = 'user' | 'moderator' | 'admin';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  provider: AuthProviderType;
  photoURL: string;
  role: UserRole;
  isMasterAdmin?: boolean;
  emailVerified?: boolean;
  createdAt: string;
}

export interface SavedFavorite {
  listingId: string;
  categoryLabel: string;
  note?: string;
  savedAt: string;
}

export const DEFAULT_FAVORITE_CATEGORIES = [
  'Favorites',
  'Must Try Food',
  'Trusted Services',
  'Health & Family',
  'Weekend Visit',
] as const;
