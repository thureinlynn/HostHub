import { initializeApp, deleteApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { buildDiceBearHumanAvatar } from '../storage/authAdapter';
import type { UserAccount, UserRole } from '../types/auth';
import {
  auth,
  db,
  firebaseConfig,
  getConfiguredFirestore,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './client';

export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'lethweifight@gmail.com',
  'thureinlynn.mm@gmail.com',
] as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = BOOTSTRAPPED_ADMIN_EMAILS[0];

export function isBootstrappedAdminEmail(email: string | null | undefined): boolean {
  const normalized = (email || '').trim().toLowerCase();
  return (BOOTSTRAPPED_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return new Date().toISOString();
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const hostname =
    typeof window !== 'undefined' ? window.location.hostname : 'your domain';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing login. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup is already open. Please finish or close it.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups for this site and click again.';
    case 'auth/unauthorized-domain':
      return `Domain "${hostname}" is not authorized in Firebase Auth yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet. Enable it in Firebase Console → Authentication → Sign-in method → Email/Password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
      return `Firebase API key for project "${firebaseConfig.projectId}" is invalid or restricted. Check VITE_FIREBASE_API_KEY (ensure no extra prefix or quotes).`;
    default: {
      if (error instanceof Error && error.message) {
        if (error.message.includes('api-key-not-valid')) {
          return `Firebase API key for project "${firebaseConfig.projectId}" is invalid or restricted. Check VITE_FIREBASE_API_KEY (ensure no extra prefix or quotes).`;
        }
        if (
          error.message.includes('Missing or insufficient permissions') ||
          error.message.includes('permission-denied')
        ) {
          return `Firestore denied access on project "${firebaseConfig.projectId}" (database: "${firebaseConfig.firestoreDatabaseId}"). Publish the latest firestore.rules in Firebase Console → Firestore Database → Rules.`;
        }
        return error.message.replace(/^Firebase:\s*/i, '');
      }
      return 'Authentication failed. Please try again.';
    }
  }
}

function mapDocToUserAccount(
  uid: string,
  data: Record<string, unknown>,
  fallbackEmailVerified = false,
): UserAccount {
  const email = typeof data.email === 'string' ? data.email : '';
  const provider = data.provider === 'google' ? 'google' : 'email';
  const role: UserRole =
    data.role === 'admin' || data.role === 'moderator' ? data.role : 'user';
  const displayName =
    typeof data.displayName === 'string' && data.displayName.trim()
      ? data.displayName.trim()
      : email.split('@')[0] || 'Member';
  const rawPhoto = typeof data.photoURL === 'string' ? data.photoURL : '';
  const photoURL = rawPhoto || buildDiceBearHumanAvatar(email || uid);

  return {
    uid,
    email,
    displayName,
    provider,
    photoURL,
    role,
    isMasterAdmin: Boolean(data.isMasterAdmin),
    emailVerified: fallbackEmailVerified || data.isMasterAdmin === true,
    createdAt: timestampToIso(data.createdAt),
  };
}

function isPermissionDeniedError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const msg = error instanceof Error ? error.message : String(error);
  return (
    code === 'permission-denied' ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('permission-denied')
  );
}

function buildFallbackUserAccount(firebaseUser: FirebaseUser): UserAccount {
  const isGoogle = firebaseUser.providerData.some((p) => p.providerId === 'google.com');
  const provider: 'google' | 'email' = isGoogle ? 'google' : 'email';
  const email = (firebaseUser.email || '').trim().toLowerCase();
  const displayName = (
    firebaseUser.displayName ||
    email.split('@')[0] ||
    'HostHub Member'
  )
    .trim()
    .slice(0, 80);
  const photoURL = (
    firebaseUser.photoURL && /^https?:\/\//i.test(firebaseUser.photoURL)
      ? firebaseUser.photoURL
      : buildDiceBearHumanAvatar(email || firebaseUser.uid)
  ).slice(0, 600);
  const isBootstrapped = firebaseUser.emailVerified && isBootstrappedAdminEmail(email);

  return {
    uid: firebaseUser.uid,
    email: email || `${firebaseUser.uid}@hosthub.app`,
    displayName,
    provider,
    photoURL,
    role: isBootstrapped ? 'admin' : 'user',
    isMasterAdmin: isBootstrapped,
    emailVerified: firebaseUser.emailVerified,
    createdAt: new Date().toISOString(),
  };
}

export async function ensureUserProfile(firebaseUser: FirebaseUser): Promise<{
  user: UserAccount;
  favoriteCategories?: string[];
  warning?: string;
}> {
  const path = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);

  const fallbackUser = buildFallbackUserAccount(firebaseUser);
  const { provider, displayName, photoURL, isMasterAdmin: isBootstrapped } = fallbackUser;

  let currentOp: OperationType = OperationType.GET;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      const favoriteCategories = Array.isArray(data.favoriteCategories)
        ? data.favoriteCategories.filter((c): c is string => typeof c === 'string')
        : undefined;

      // Keep Google profile photo & displayName synced if changed
      if (
        (provider === 'google' && photoURL && data.photoURL !== photoURL) ||
        (isBootstrapped && data.role !== 'admin')
      ) {
        const nextRole: UserRole = isBootstrapped
          ? 'admin'
          : data.role === 'admin' || data.role === 'moderator'
            ? data.role
            : 'user';
        currentOp = OperationType.UPDATE;
        await updateDoc(userRef, {
          displayName,
          photoURL,
          ...(isBootstrapped && data.role !== 'admin' ? { role: 'admin' } : {}),
          updatedAt: serverTimestamp(),
        });
        return {
          user: {
            ...mapDocToUserAccount(firebaseUser.uid, {
              ...data,
              displayName,
              photoURL,
              role: nextRole,
            }),
            emailVerified: firebaseUser.emailVerified,
          },
          favoriteCategories,
        };
      }

      return {
        user: mapDocToUserAccount(firebaseUser.uid, data, firebaseUser.emailVerified),
        favoriteCategories,
      };
    }

    const newProfilePayload = {
      uid: firebaseUser.uid,
      email: fallbackUser.email,
      displayName,
      provider,
      photoURL,
      role: isBootstrapped ? 'admin' : 'user',
      ...(isBootstrapped ? { isMasterAdmin: true } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    currentOp = OperationType.CREATE;
    await setDoc(userRef, newProfilePayload);

    return { user: fallbackUser };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      console.error(
        `Firestore profile ${currentOp} denied for ${path} on project "${firebaseConfig.projectId}" (database: "${firebaseConfig.firestoreDatabaseId}"). Returning verified Auth session.`,
        error,
      );
      return {
        user: fallbackUser,
        warning: `Firestore denied ${currentOp} on "${path}" (project: ${firebaseConfig.projectId}, db: ${firebaseConfig.firestoreDatabaseId}). Publish firestore.rules in Firebase Console.`,
      };
    }
    handleFirestoreError(error, currentOp, path);
  }
}

export async function signInWithGoogleFirebase(): Promise<{
  user: UserAccount | null;
  error?: string;
}> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    const { user } = await ensureUserProfile(credential.user);
    return { user };
  } catch (error) {
    return { user: null, error: formatFirebaseAuthError(error) };
  }
}

export async function signUpWithEmailFirebase(input: {
  displayName: string;
  email: string;
  password: string;
}): Promise<{ user: UserAccount | null; error?: string }> {
  const displayName = input.displayName.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!displayName || displayName.length < 2) {
    return { user: null, error: 'Please enter your display name (at least 2 characters).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { user: null, error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return { user: null, error: 'Password must be at least 6 characters.' };
  }

  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    const avatarUrl = buildDiceBearHumanAvatar(email);
    await updateProfile(credential.user, {
      displayName: displayName.slice(0, 80),
      photoURL: avatarUrl,
    });
    // Send verification email asynchronously (do not block sign-up completion)
    sendEmailVerification(credential.user).catch(() => {});
    const { user } = await ensureUserProfile(credential.user);
    return {
      user: {
        ...user,
        displayName: displayName.slice(0, 80),
        photoURL: avatarUrl,
        emailVerified: credential.user.emailVerified,
      },
    };
  } catch (error) {
    return { user: null, error: formatFirebaseAuthError(error) };
  }
}

export async function signInWithEmailFirebase(input: {
  email: string;
  password: string;
}): Promise<{ user: UserAccount | null; error?: string }> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!email || !password) {
    return { user: null, error: 'Please enter your email and password.' };
  }

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const { user } = await ensureUserProfile(credential.user);
    return { user };
  } catch (error) {
    return { user: null, error: formatFirebaseAuthError(error) };
  }
}

export async function resendVerificationEmail(): Promise<{ ok: boolean; error?: string }> {
  if (!auth.currentUser) {
    return { ok: false, error: 'You are not signed in.' };
  }
  try {
    await sendEmailVerification(auth.currentUser);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatFirebaseAuthError(error) };
  }
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(auth);
}

export async function listUsersFromFirestore(): Promise<UserAccount[]> {
  if (!auth.currentUser) return [];
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    const rank: Record<UserRole, number> = { admin: 0, moderator: 1, user: 2 };
    return snap.docs
      .map((d) => mapDocToUserAccount(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => rank[a.role] - rank[b.role] || b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createStaffAccountInFirebase(input: {
  displayName: string;
  email: string;
  password: string;
  role: 'admin' | 'moderator';
}): Promise<{ user: UserAccount | null; error?: string }> {
  const email = input.email.trim().toLowerCase();
  const displayName = input.displayName.trim();
  const password = input.password;

  if (!displayName || displayName.length < 2) {
    return { user: null, error: 'Display name must be at least 2 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { user: null, error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return { user: null, error: 'Temporary password must be at least 6 characters.' };
  }

  if (!auth.currentUser) {
    return { user: null, error: 'Please sign in as an admin before creating a staff account.' };
  }
  if (!auth.currentUser.emailVerified) {
    return {
      user: null,
      error: 'Please verify your admin email first (or sign in with Google) so Firestore allows creating staff accounts.',
    };
  }

  // Use an isolated secondary Firebase app so creating a staff account does not
  // sign out the currently logged-in admin.
  const secondaryName = `hosthub-staff-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryName);
  let step: 'auth' | 'profile_create' | 'role_promote' = 'auth';
  try {
    const secondaryAuth = getAuth(secondaryApp);
    const secondaryDb = getConfiguredFirestore(secondaryApp);
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    const photoURL = buildDiceBearHumanAvatar(email);
    await updateProfile(cred.user, { displayName: displayName.slice(0, 80), photoURL });
    await cred.user.getIdToken(true);
    const newUid = cred.user.uid;

    // 1. Create the new user's profile as themselves (role: 'user') so isOwner() passes.
    step = 'profile_create';
    await setDoc(doc(secondaryDb, 'users', newUid), {
      uid: newUid,
      email,
      displayName: displayName.slice(0, 80),
      provider: 'email',
      photoURL,
      role: 'user',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    sendEmailVerification(cred.user).catch(() => {});
    await firebaseSignOut(secondaryAuth);

    // 2. Promote role using the currently logged-in primary admin session (isAdmin() passes).
    step = 'role_promote';
    await updateDoc(doc(db, 'users', newUid), {
      role: input.role,
      updatedAt: serverTimestamp(),
    });

    return {
      user: {
        uid: newUid,
        email,
        displayName: displayName.slice(0, 80),
        provider: 'email',
        photoURL,
        role: input.role,
        createdAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      const action =
        step === 'role_promote'
          ? `promote account to "${input.role}"`
          : 'save new user profile';
      return {
        user: null,
        error: `Firestore denied permission to ${action} on project "${firebaseConfig.projectId}" (database: "${firebaseConfig.firestoreDatabaseId}"). Publish the latest firestore.rules in Firebase Console → Firestore Database → Rules.`,
      };
    }
    return { user: null, error: formatFirebaseAuthError(error) };
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

export async function updateUserRoleInFirestore(
  uid: string,
  role: UserRole,
): Promise<{ ok: boolean; error?: string }> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserProfileInFirestore(
  uid: string,
): Promise<{ ok: boolean; error?: string }> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
