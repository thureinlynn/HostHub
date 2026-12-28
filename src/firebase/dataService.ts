import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
import type { AiTrainingConfig } from '../types/aiTraining';
import type { SavedFavorite } from '../types/auth';
import type { PointEvent, Review, SuggestedEdit } from '../types/community';
import type { Listing } from '../types/listing';
import type { StateDataRequest } from '../types/state';
import { auth, db, firebaseConfig, handleFirestoreError, OperationType } from './client';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value.trim()) return value;
  return new Date().toISOString();
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function isPermissionDenied(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied');
}

// -----------------------------------------------------------------------------
// User Favorites (Private subcollection under /users/{uid}/favorites)
// -----------------------------------------------------------------------------
export async function fetchUserFavorites(uid: string): Promise<SavedFavorite[]> {
  const path = `users/${uid}/favorites`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'favorites'), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        listingId: String(data.listingId || d.id),
        categoryLabel: String(data.categoryLabel || 'Favorites'),
        note: typeof data.note === 'string' ? data.note : undefined,
        savedAt: toIso(data.savedAt),
      };
    });
  } catch (error) {
    if (isPermissionDenied(error)) {
      console.warn(
        `Favorites sync skipped on "${firebaseConfig.projectId}" (publish firestore.rules in Firebase Console).`,
      );
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserFavoriteDoc(
  uid: string,
  fav: SavedFavorite,
): Promise<void> {
  const safeId = sanitizeId(fav.listingId);
  const path = `users/${uid}/favorites/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'favorites', safeId);
    const payload: Record<string, unknown> = {
      listingId: safeId,
      categoryLabel: (fav.categoryLabel || 'Favorites').trim().slice(0, 60),
      savedAt: serverTimestamp(),
    };
    if (fav.note !== undefined) {
      payload.note = fav.note.slice(0, 500);
    }
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserFavoriteDoc(uid: string, listingId: string): Promise<void> {
  const safeId = sanitizeId(listingId);
  const path = `users/${uid}/favorites/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'favorites', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveUserFavoriteCategoriesDoc(
  uid: string,
  categories: string[],
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      favoriteCategories: categories.slice(0, 20).map((c) => c.slice(0, 60)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// User Point Events
// -----------------------------------------------------------------------------
export async function fetchUserPointEvents(uid: string): Promise<PointEvent[]> {
  const path = `users/${uid}/pointEvents`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'pointEvents'), orderBy('createdAt', 'desc'), limit(100)),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        action:
          data.action === 'review' || data.action === 'suggest_edit' || data.action === 'helpful_vote'
            ? data.action
            : 'review',
        points: typeof data.points === 'number' ? data.points : 0,
        target_id: String(data.target_id || ''),
        created_at: toIso(data.createdAt),
      };
    });
  } catch (error) {
    if (isPermissionDenied(error)) {
      console.warn(
        `Points sync skipped on "${firebaseConfig.projectId}" (publish firestore.rules in Firebase Console).`,
      );
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addUserPointEventDoc(uid: string, event: PointEvent): Promise<void> {
  const safeId = sanitizeId(event.id);
  const path = `users/${uid}/pointEvents/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'pointEvents', safeId), {
      id: safeId,
      userId: uid,
      action: event.action,
      points: Math.min(50, Math.max(1, event.points)),
      target_id: event.target_id.slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// -----------------------------------------------------------------------------
// Public Reviews (/reviews)
// -----------------------------------------------------------------------------
export async function fetchPublicReviews(): Promise<Review[]> {
  const path = 'reviews';
  try {
    const snap = await getDocs(
      query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(100)),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        listing_id: String(data.listing_id || ''),
        user_id: typeof data.user_id === 'string' ? data.user_id : undefined,
        author_name: String(data.author_name || 'Community Member'),
        author_avatar: typeof data.author_avatar === 'string' ? data.author_avatar : undefined,
        rating: typeof data.rating === 'number' ? data.rating : 5,
        comment: String(data.comment || ''),
        helpful_count: typeof data.helpful_count === 'number' ? data.helpful_count : 0,
        created_at: toIso(data.createdAt),
      };
    });
  } catch (error) {
    if (isPermissionDenied(error)) {
      console.warn(
        `Public reviews sync skipped on "${firebaseConfig.projectId}" (publish firestore.rules in Firebase Console).`,
      );
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addPublicReviewDoc(review: Review): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeId(review.id);
  const path = `reviews/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      id: safeId,
      listing_id: review.listing_id.slice(0, 128),
      user_id: uid,
      author_name: (review.author_name || 'Community Member').trim().slice(0, 80),
      rating: Math.min(5, Math.max(1, review.rating)),
      comment: review.comment.trim().slice(0, 1000),
      helpful_count: 0,
      createdAt: serverTimestamp(),
    };
    if (review.author_avatar) {
      payload.author_avatar = review.author_avatar.slice(0, 600);
    }
    await setDoc(doc(db, 'reviews', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function incrementReviewHelpfulDoc(reviewId: string): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = sanitizeId(reviewId);
  const path = `reviews/${safeId}`;
  try {
    await updateDoc(doc(db, 'reviews', safeId), {
      helpful_count: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Custom Listings (/custom_listings)
// -----------------------------------------------------------------------------
export async function fetchPublicCustomListings(): Promise<Listing[]> {
  const path = 'custom_listings';
  try {
    const snap = await getDocs(query(collection(db, 'custom_listings'), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data() as Listing & { updatedAt?: unknown };
      return {
        ...data,
        id: String(data.id || d.id),
        createdBy: typeof data.createdBy === 'string' ? data.createdBy : null,
        updated_at: data.updatedAt ? toIso(data.updatedAt) : data.updated_at,
      };
    });
  } catch (error) {
    if (isPermissionDenied(error)) {
      console.warn(
        `Public listings sync skipped on "${firebaseConfig.projectId}" (publish firestore.rules in Firebase Console).`,
      );
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCustomListingDoc(
  listing: Listing,
  options?: { isStaff?: boolean },
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeId(listing.id);
  const path = `custom_listings/${safeId}`;
  const isStaff = Boolean(options?.isStaff);

  const rawPayload: Record<string, unknown> = {
    id: safeId,
    slug: listing.slug.slice(0, 160),
    name_en: listing.name_en.slice(0, 160),
    name_mm: listing.name_mm ?? null,
    category: listing.category.slice(0, 50),
    state: listing.state.toUpperCase().slice(0, 2),
    city: listing.city.slice(0, 80),
    zip: listing.zip ?? null,
    address: listing.address ?? null,
    lat: listing.lat ?? null,
    lng: listing.lng ?? null,
    phone: listing.phone ?? null,
    website: listing.website ?? null,
    facebook: listing.facebook ?? null,
    instagram: listing.instagram ?? null,
    telegram: listing.telegram ?? null,
    languages: (listing.languages || ['Burmese', 'English']).slice(0, 15),
    hours: listing.hours ?? null,
    tags: (listing.tags || []).slice(0, 30),
    verified: isStaff ? Boolean(listing.verified) : Boolean(listing.verified && listing.createdBy === uid),
    source_url: listing.source_url ?? null,
    base_points: typeof listing.base_points === 'number' ? listing.base_points : 20,
    review_count: typeof listing.review_count === 'number' ? listing.review_count : 0,
    avg_rating: typeof listing.avg_rating === 'number' ? listing.avg_rating : 0,
    is_sample: Boolean(listing.is_sample),
    createdBy: listing.createdBy || uid,
    updated_at: listing.updated_at || new Date().toISOString(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'custom_listings', safeId), rawPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomListingDoc(listingId: string): Promise<void> {
  const safeId = sanitizeId(listingId);
  const path = `custom_listings/${safeId}`;
  try {
    await deleteDoc(doc(db, 'custom_listings', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// App Settings (/settings/activated_states, /settings/ai_training)
// -----------------------------------------------------------------------------
export async function fetchActivatedStatesSetting(): Promise<string[] | null> {
  const path = 'settings/activated_states';
  try {
    const snap = await getDoc(doc(db, 'settings', 'activated_states'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return Array.isArray(data.codes)
      ? data.codes.filter((c): c is string => typeof c === 'string')
      : null;
  } catch {
    return null;
  }
}

export async function saveActivatedStatesSetting(codes: string[]): Promise<void> {
  const path = 'settings/activated_states';
  try {
    await setDoc(doc(db, 'settings', 'activated_states'), {
      codes: codes.slice(0, 60),
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser?.uid || '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAiTrainingSetting(): Promise<AiTrainingConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'ai_training'));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!Array.isArray(data.synonyms) || !data.weights) return null;
    return {
      synonyms: data.synonyms,
      weights: data.weights,
      notes: typeof data.notes === 'string' ? data.notes : '',
      updatedAt: toIso(data.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function saveAiTrainingSetting(config: AiTrainingConfig): Promise<void> {
  const path = 'settings/ai_training';
  try {
    await setDoc(doc(db, 'settings', 'ai_training'), {
      synonyms: config.synonyms.slice(0, 200),
      weights: config.weights,
      notes: typeof config.notes === 'string' ? config.notes.slice(0, 2000) : '',
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser?.uid || '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// Suggested Edits & State Requests
// -----------------------------------------------------------------------------
export async function fetchSuggestedEdits(isStaffUser: boolean): Promise<SuggestedEdit[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'suggested_edits';
  try {
    const q = isStaffUser
      ? query(collection(db, 'suggested_edits'), orderBy('createdAt', 'desc'), limit(100))
      : query(
          collection(db, 'suggested_edits'),
          where('user_id', '==', uid),
          limit(50),
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        listing_id: String(data.listing_id || ''),
        listing_name: String(data.listing_name || ''),
        field: String(data.field || ''),
        suggested_value: String(data.suggested_value || ''),
        reason: String(data.reason || ''),
        source_url: typeof data.source_url === 'string' ? data.source_url : null,
        status: data.status === 'applied' ? 'applied' : 'pending',
        created_at: toIso(data.createdAt),
      };
    });
  } catch (error) {
    if (isPermissionDenied(error)) {
      console.warn(
        `Suggested edits sync skipped on "${firebaseConfig.projectId}" (publish firestore.rules in Firebase Console).`,
      );
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addSuggestedEditDoc(edit: SuggestedEdit): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeId(edit.id);
  const path = `suggested_edits/${safeId}`;
  try {
    await setDoc(doc(db, 'suggested_edits', safeId), {
      id: safeId,
      user_id: uid,
      listing_id: edit.listing_id.slice(0, 128),
      listing_name: edit.listing_name.slice(0, 160),
      field: edit.field.slice(0, 60),
      suggested_value: edit.suggested_value.slice(0, 500),
      reason: (edit.reason || '').slice(0, 500),
      source_url: edit.source_url ? edit.source_url.slice(0, 400) : null,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSuggestedEditStatusDoc(
  editId: string,
  status: 'pending' | 'applied',
): Promise<void> {
  const safeId = sanitizeId(editId);
  const path = `suggested_edits/${safeId}`;
  try {
    await updateDoc(doc(db, 'suggested_edits', safeId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchStateRequests(isStaffUser: boolean): Promise<StateDataRequest[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'state_requests';
  try {
    const q = isStaffUser
      ? query(collection(db, 'state_requests'), orderBy('createdAt', 'desc'), limit(100))
      : query(
          collection(db, 'state_requests'),
          where('user_id', '==', uid),
          limit(50),
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        state_code: String(data.state_code || ''),
        state_name: String(data.state_name || ''),
        city: typeof data.city === 'string' ? data.city : undefined,
        categories: Array.isArray(data.categories) ? data.categories : [],
        note: String(data.note || ''),
        created_at: toIso(data.createdAt),
      };
    });
  } catch (error) {
    if (isPermissionDenied(error)) {
      console.warn(
        `State requests sync skipped on "${firebaseConfig.projectId}" (publish firestore.rules in Firebase Console).`,
      );
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addStateRequestDoc(request: StateDataRequest): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeId(request.id);
  const path = `state_requests/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      id: safeId,
      user_id: uid,
      state_code: request.state_code.toUpperCase().slice(0, 2),
      state_name: request.state_name.slice(0, 60),
      categories: (request.categories || []).slice(0, 15),
      note: (request.note || '').slice(0, 500),
      createdAt: serverTimestamp(),
    };
    if (request.city) {
      payload.city = request.city.slice(0, 80);
    }
    await setDoc(doc(db, 'state_requests', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
