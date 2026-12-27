import { useState } from 'react';
import { LogOut, Mail, ShieldCheck, SlidersHorizontal, UserCheck, X } from 'lucide-react';
import type { LanguageCode } from '../data/i18n';
import {
  buildDiceBearHumanAvatar,
  buildGoogleDefaultAvatar,
  isConsoleAuthorized,
} from '../storage/authAdapter';
import type { UserAccount } from '../types/auth';
import type { UserPointsSummary } from '../types/community';
import { UserAvatar } from './UserAvatar';

interface AuthModalProps {
  isOpen: boolean;
  currentUser: UserAccount | null;
  pointsSummary: UserPointsSummary;
  savedCount: number;
  language: LanguageCode;
  onClose: () => void;
  onOpenAdminConsole: () => void;
  onEmailSignUp: (input: { displayName: string; email: string; password: string }) => {
    user: UserAccount | null;
    error?: string;
  };
  onEmailSignIn: (input: { email: string; password: string }) => {
    user: UserAccount | null;
    error?: string;
  };
  onGoogleSignIn: (input: { displayName: string; email: string; googlePhotoUrl?: string }) => {
    user: UserAccount | null;
    error?: string;
  };
  onSignOut: () => void;
}

export function AuthModal({
  isOpen,
  currentUser,
  pointsSummary,
  savedCount,
  language,
  onClose,
  onOpenAdminConsole,
  onEmailSignUp,
  onEmailSignIn,
  onGoogleSignIn,
  onSignOut,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'google'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');
  const [googlePhotoUrl, setGooglePhotoUrl] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const isMm = language === 'mm';
  const hasConsoleAccess = isConsoleAuthorized(currentUser);
  const liveDiceBearPreview = buildDiceBearHumanAvatar(email || displayName || 'hosthub-member');
  const liveGooglePreview =
    googlePhotoUrl.trim() && /^https?:\/\//i.test(googlePhotoUrl.trim())
      ? googlePhotoUrl.trim()
      : buildGoogleDefaultAvatar(googleEmail || 'member@gmail.com', googleName || 'Google User');

  const handleSubmitEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const result =
      mode === 'signup'
        ? onEmailSignUp({ displayName, email, password })
        : onEmailSignIn({ email, password });

    if (result.error) {
      setError(result.error);
      return;
    }
    setPassword('');
    onClose();
  };

  const handleSubmitGoogle = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const result = onGoogleSignIn({
      displayName: googleName,
      email: googleEmail,
      googlePhotoUrl: googlePhotoUrl.trim() || undefined,
    });
    if (result.error) {
      setError(result.error);
      return;
    }
    onClose();
  };

  const roleLabel =
    currentUser?.isMasterAdmin
      ? 'Master Admin'
      : currentUser?.role === 'admin'
        ? 'Admin'
        : currentUser?.role === 'moderator'
          ? 'Moderator'
          : 'Community Member';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs animate-snappy-enter"
    >
      <div className="liquid-glass-strong rounded-2xl max-w-md w-full p-6 text-slate-900 dark:text-slate-100">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-700/80">
          <div>
            <h2 id="auth-modal-title" className="font-display text-xl font-extrabold">
              {currentUser
                ? isMm
                  ? 'အသုံးပြုသူ ပရိုဖိုင်'
                  : 'Your Profile & Account'
                : isMm
                  ? 'အကောင့်ဝင်ရန် / ဖွင့်ရန်'
                  : 'Sign In or Create Account'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isMm
                ? 'Firebase Auth ချိတ်ဆက်ရန် အသင့်ပြင်ဆင်ထားသော အကောင့်စနစ်'
                : 'Ready for Firebase Auth · Sync favorites, reviews & permissions'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 btn-snappy cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {currentUser ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <UserAvatar
                name={currentUser.displayName}
                photoURL={currentUser.photoURL}
                sizeClass="h-14 w-14"
              />
              <div className="min-w-0">
                <p className="font-display text-base font-bold truncate">
                  {currentUser.displayName}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {currentUser.email}
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#048A4B] dark:text-emerald-400">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{roleLabel}</span>
                </p>
              </div>
            </div>

            {hasConsoleAccess && (
              <button
                type="button"
                data-testid="profile-admin-console-btn"
                onClick={() => {
                  onClose();
                  onOpenAdminConsole();
                }}
                className="w-full h-11 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-[#048A4B] dark:hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 btn-snappy cursor-pointer shadow-xs"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Open Admin Console</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
                <div className="text-lg font-extrabold font-display tabular-nums text-[#048A4B] dark:text-emerald-400">
                  {pointsSummary.totalPoints} pts
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Lvl {pointsSummary.levelNumber} {pointsSummary.levelTitle_en}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
                <div className="text-lg font-extrabold font-display tabular-nums text-amber-600 dark:text-amber-400">
                  {savedCount}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Saved Businesses
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck className="h-4 w-4 text-[#048A4B]" aria-hidden="true" />
                {currentUser.provider === 'google' ? 'Google Profile Pic' : 'DiceBear Portrait'}
              </span>
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold btn-snappy cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isMm ? 'အကောင့်ထွက်ရန်' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                }}
                className={`py-2 rounded-lg btn-snappy cursor-pointer whitespace-nowrap ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {isMm ? 'ဝင်မည်' : 'Email Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError('');
                }}
                className={`py-2 rounded-lg btn-snappy cursor-pointer whitespace-nowrap ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {isMm ? 'အသစ်ဖွင့်' : 'Email Sign Up'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('google');
                  setError('');
                }}
                className={`py-2 rounded-lg btn-snappy cursor-pointer whitespace-nowrap ${
                  mode === 'google'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Google
              </button>
            </div>

            {mode === 'google' ? (
              <form onSubmit={handleSubmitGoogle} className="mt-5 space-y-4">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80">
                  <UserAvatar
                    name={googleName || 'Google Member'}
                    photoURL={liveGooglePreview}
                    sizeClass="h-11 w-11"
                  />
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Google Profile Sign-In
                    </p>
                    <p>Uses your Google profile image (auto-connects with Firebase Auth later).</p>
                  </div>
                </div>

                <div>
                  <label htmlFor="google-name" className="block text-xs font-semibold mb-1">
                    Full Name
                  </label>
                  <input
                    id="google-name"
                    type="text"
                    required
                    value={googleName}
                    onChange={(e) => setGoogleName(e.target.value)}
                    placeholder="e.g. Kyaw Min"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>

                <div>
                  <label htmlFor="google-email" className="block text-xs font-semibold mb-1">
                    Google Email
                  </label>
                  <input
                    id="google-email"
                    type="email"
                    required
                    value={googleEmail}
                    onChange={(e) => setGoogleEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>

                <div>
                  <label htmlFor="google-photo" className="block text-xs font-semibold mb-1">
                    Google Profile Picture URL (Optional)
                  </label>
                  <input
                    id="google-photo"
                    type="url"
                    value={googlePhotoUrl}
                    onChange={(e) => setGooglePhotoUrl(e.target.value)}
                    placeholder="https://lh3.googleusercontent.com/..."
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-[#048A4B]"
                  />
                </div>

                {error && <p className="text-xs font-semibold text-[#DC2626]">{error}</p>}

                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold flex items-center justify-center gap-2 btn-snappy cursor-pointer shadow-xs"
                >
                  <span>Continue with Google</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleSubmitEmail} className="mt-5 space-y-4">
                {mode === 'signup' && (
                  <>
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80">
                      <UserAvatar
                        name={displayName || 'New User'}
                        photoURL={liveDiceBearPreview}
                        sizeClass="h-11 w-11"
                      />
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          DiceBear Human Portrait
                        </p>
                        <p>Generated automatically from your email address.</p>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="auth-name" className="block text-xs font-semibold mb-1">
                        Display Name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g. Su Su"
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-semibold mb-1">
                    Email Address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="block text-xs font-semibold mb-1">
                    Password (min 6 chars)
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>

                {error && <p className="text-xs font-semibold text-[#DC2626]">{error}</p>}

                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-sm font-semibold flex items-center justify-center gap-2 btn-snappy cursor-pointer shadow-xs"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {mode === 'signup' ? 'Create Account with Email' : 'Sign In with Email'}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
