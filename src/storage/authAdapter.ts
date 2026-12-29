import type { UserAccount, UserRole } from '../types/auth';
import type { StorageLike } from './localStorageRepository';

const AUTH_KEYS = {
  currentUser: 'hosthub_auth_user_v1',
  usersRegistry: 'hosthub_auth_registry_v1',
} as const;

const MASTER_ADMIN_EMAIL = 'admin@hosthub.com';
const MASTER_ADMIN_PASSWORD_HASH = 'h_10d109e8';

interface StoredAccountRecord {
  user: UserAccount;
  passwordHash: string;
}

export function buildDiceBearHumanAvatar(seed: string): string {
  const cleanSeed = encodeURIComponent(seed.trim().toLowerCase() || 'hosthub-user');
  return `https://api.dicebear.com/9.x/personas/svg?seed=${cleanSeed}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;
}

export function buildGoogleDefaultAvatar(email: string, displayName: string): string {
  return buildDiceBearHumanAvatar(`google-${email || displayName}`);
}

export function isConsoleAuthorized(user: UserAccount | null): boolean {
  return Boolean(user && (user.role === 'admin' || user.role === 'moderator'));
}

function simpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `h_${(hash >>> 0).toString(16)}`;
}

function getStorage(custom?: StorageLike): StorageLike {
  if (custom) return custom;
  if (typeof window !== 'undefined') {
    try {
      if (window.localStorage) {
        const probeKey = '__hosthub_auth_probe__';
        window.localStorage.setItem(probeKey, '1');
        window.localStorage.removeItem(probeKey);
        return window.localStorage;
      }
    } catch {
      // fall through to in-memory storage when storage is restricted
    }
  }
  const mem = new Map<string, string>();
  return {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
  };
}

function buildMasterAdminRecord(): StoredAccountRecord {
  return {
    user: {
      uid: 'master-admin-001',
      email: MASTER_ADMIN_EMAIL,
      displayName: 'HostHub Master Admin',
      provider: 'email',
      photoURL: buildDiceBearHumanAvatar(MASTER_ADMIN_EMAIL),
      role: 'admin',
      isMasterAdmin: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    passwordHash: MASTER_ADMIN_PASSWORD_HASH,
  };
}

/**
 * Firebase-ready Auth Adapter interface.
 * Swap this implementation for Firebase Auth (signInWithEmailAndPassword / signInWithPopup GoogleAuthProvider)
 * when connecting a Firebase project.
 */
export interface AuthAdapter {
  getCurrentUser(): UserAccount | null;
  listUsers(): UserAccount[];
  signUpWithEmail(input: {
    displayName: string;
    email: string;
    password: string;
  }): { user: UserAccount | null; error?: string };
  signInWithEmail(input: {
    email: string;
    password: string;
  }): { user: UserAccount | null; error?: string };
  signInWithGoogle(input: {
    displayName: string;
    email: string;
    googlePhotoUrl?: string;
  }): { user: UserAccount | null; error?: string };
  createStaffAccount(input: {
    displayName: string;
    email: string;
    password: string;
    role: 'admin' | 'moderator';
  }): { user: UserAccount | null; error?: string };
  updateUserRole(uid: string, role: UserRole): { users: UserAccount[]; error?: string };
  deleteUserAccount(uid: string): { users: UserAccount[]; error?: string };
  signOut(): void;
}

export class LocalAuthAdapter implements AuthAdapter {
  private storage: StorageLike;

  constructor(storage?: StorageLike) {
    this.storage = getStorage(storage);
  }

  private ensureMasterSeed(records: StoredAccountRecord[]): StoredAccountRecord[] {
    const existingMaster = records.find((r) => r.user.email === MASTER_ADMIN_EMAIL);
    if (existingMaster) {
      if (existingMaster.user.role !== 'admin' || !existingMaster.user.isMasterAdmin) {
        return records.map((r) =>
          r.user.email === MASTER_ADMIN_EMAIL
            ? {
                ...r,
                user: { ...r.user, role: 'admin', isMasterAdmin: true },
                passwordHash: MASTER_ADMIN_PASSWORD_HASH,
              }
            : r,
        );
      }
      return records;
    }
    const seeded = [buildMasterAdminRecord(), ...records];
    this.storage.setItem(AUTH_KEYS.usersRegistry, JSON.stringify(seeded));
    return seeded;
  }

  private readRegistry(): StoredAccountRecord[] {
    try {
      const raw = this.storage.getItem(AUTH_KEYS.usersRegistry);
      const parsed = raw ? (JSON.parse(raw) as StoredAccountRecord[]) : [];
      return this.ensureMasterSeed(Array.isArray(parsed) ? parsed : []);
    } catch {
      return this.ensureMasterSeed([]);
    }
  }

  private writeRegistry(records: StoredAccountRecord[]): void {
    this.storage.setItem(AUTH_KEYS.usersRegistry, JSON.stringify(this.ensureMasterSeed(records)));
  }

  getCurrentUser(): UserAccount | null {
    try {
      const raw = this.storage.getItem(AUTH_KEYS.currentUser);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as UserAccount;
      // Keep role synchronized with registry
      const match = this.readRegistry().find((r) => r.user.uid === parsed.uid);
      return match ? match.user : parsed;
    } catch {
      return null;
    }
  }

  listUsers(): UserAccount[] {
    const rank: Record<UserRole, number> = { admin: 0, moderator: 1, user: 2 };
    return this.readRegistry()
      .map((r) => r.user)
      .sort((a, b) => rank[a.role] - rank[b.role] || b.createdAt.localeCompare(a.createdAt));
  }

  signUpWithEmail(input: {
    displayName: string;
    email: string;
    password: string;
  }): { user: UserAccount | null; error?: string } {
    const email = input.email.trim().toLowerCase();
    const displayName = input.displayName.trim();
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

    const registry = this.readRegistry();
    if (registry.some((r) => r.user.email === email)) {
      return { user: null, error: 'An account with this email already exists. Please sign in.' };
    }

    const user: UserAccount = {
      uid: `email_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      email,
      displayName,
      provider: 'email',
      photoURL: buildDiceBearHumanAvatar(email),
      role: 'user',
      createdAt: new Date().toISOString(),
    };

    this.writeRegistry([{ user, passwordHash: simpleHash(password) }, ...registry]);
    this.storage.setItem(AUTH_KEYS.currentUser, JSON.stringify(user));
    return { user };
  }

  signInWithEmail(input: {
    email: string;
    password: string;
  }): { user: UserAccount | null; error?: string } {
    const email = input.email.trim().toLowerCase();
    const password = input.password;
    const registry = this.readRegistry();
    const match = registry.find((r) => r.user.email === email && r.user.provider === 'email');

    if (!match || match.passwordHash !== simpleHash(password)) {
      return { user: null, error: 'Invalid email or password.' };
    }

    this.storage.setItem(AUTH_KEYS.currentUser, JSON.stringify(match.user));
    return { user: match.user };
  }

  signInWithGoogle(input: {
    displayName: string;
    email: string;
    googlePhotoUrl?: string;
  }): { user: UserAccount | null; error?: string } {
    const email = input.email.trim().toLowerCase();
    const displayName = input.displayName.trim() || email.split('@')[0] || 'Google User';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { user: null, error: 'Please enter a valid Google email address.' };
    }

    const registry = this.readRegistry();
    const existing = registry.find((r) => r.user.email === email);
    const cleanPhoto = input.googlePhotoUrl?.trim();
    const photoURL =
      cleanPhoto && /^https?:\/\//i.test(cleanPhoto)
        ? cleanPhoto
        : existing?.user.photoURL || buildGoogleDefaultAvatar(email, displayName);

    const user: UserAccount = existing
      ? {
          ...existing.user,
          displayName,
          photoURL,
        }
      : {
          uid: `google_${simpleHash(email)}`,
          email,
          displayName,
          provider: 'google',
          photoURL,
          role: 'user',
          createdAt: new Date().toISOString(),
        };

    const nextRegistry = existing
      ? registry.map((r) => (r.user.email === email ? { ...r, user } : r))
      : [{ user, passwordHash: '' }, ...registry];
    this.writeRegistry(nextRegistry);
    this.storage.setItem(AUTH_KEYS.currentUser, JSON.stringify(user));
    return { user };
  }

  createStaffAccount(input: {
    displayName: string;
    email: string;
    password: string;
    role: 'admin' | 'moderator';
  }): { user: UserAccount | null; error?: string } {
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

    const registry = this.readRegistry();
    if (registry.some((r) => r.user.email === email)) {
      return { user: null, error: 'An account with this email already exists.' };
    }

    const user: UserAccount = {
      uid: `${input.role}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      email,
      displayName,
      provider: 'email',
      photoURL: buildDiceBearHumanAvatar(email),
      role: input.role,
      createdAt: new Date().toISOString(),
    };

    this.writeRegistry([{ user, passwordHash: simpleHash(password) }, ...registry]);
    return { user };
  }

  updateUserRole(uid: string, role: UserRole): { users: UserAccount[]; error?: string } {
    const registry = this.readRegistry();
    const target = registry.find((r) => r.user.uid === uid);
    if (!target) {
      return { users: this.listUsers(), error: 'Account not found.' };
    }
    if (target.user.isMasterAdmin || target.user.email === MASTER_ADMIN_EMAIL) {
      return { users: this.listUsers(), error: 'Master Admin role cannot be modified.' };
    }

    const updated = registry.map((r) =>
      r.user.uid === uid ? { ...r, user: { ...r.user, role } } : r,
    );
    this.writeRegistry(updated);

    const active = this.getCurrentUser();
    if (active && active.uid === uid) {
      this.storage.setItem(AUTH_KEYS.currentUser, JSON.stringify({ ...active, role }));
    }

    return { users: this.listUsers() };
  }

  deleteUserAccount(uid: string): { users: UserAccount[]; error?: string } {
    const registry = this.readRegistry();
    const target = registry.find((r) => r.user.uid === uid);
    if (!target) {
      return { users: this.listUsers(), error: 'Account not found.' };
    }
    if (target.user.isMasterAdmin || target.user.email === MASTER_ADMIN_EMAIL) {
      return { users: this.listUsers(), error: 'Master Admin account cannot be deleted.' };
    }

    const current = this.getCurrentUser();
    if (current && current.uid === uid) {
      return { users: this.listUsers(), error: 'You cannot delete the currently signed-in account.' };
    }

    this.writeRegistry(registry.filter((r) => r.user.uid !== uid));
    return { users: this.listUsers() };
  }

  signOut(): void {
    this.storage.setItem(AUTH_KEYS.currentUser, '');
  }
}

export const defaultAuthAdapter = new LocalAuthAdapter();
