import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import type { LanguageCode } from '../data/i18n';
import { resendVerificationEmail } from '../firebase/authService';
import { buildDiceBearHumanAvatar, isConsoleAuthorized } from '../storage/authAdapter';
import type { UserAccount } from '../types/auth';
import type { UserPointsSummary } from '../types/community';
import { UserAvatar } from './UserAvatar';

interface AuthResult {
  user: UserAccount | null;
  error?: string;
}

interface AuthModalProps {
  isOpen: boolean;
  currentUser: UserAccount | null;
  pointsSummary: UserPointsSummary;
  savedCount: number;
  language: LanguageCode;
  onClose: () => void;
  onOpenAdminConsole: () => void;
  onEmailSignUp: (input: { displayName: string; email: string; password: string }) => Promise<AuthResult>;
  onEmailSignIn: (input: { email: string; password: string }) => Promise<AuthResult>;
  onGoogleSignIn: () => Promise<AuthResult>;
  onSignOut: () => Promise<void>;
}

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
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
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loadingAction, setLoadingAction] = useState<'google' | 'email' | 'signout' | null>(null);
  const [error, setError] = useState('');
  const [verifyMessage, setVerifyMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setVerifyMessage('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isMm = language === 'mm';
  const hasConsoleAccess = isConsoleAuthorized(currentUser);
  const liveAvatarPreview = buildDiceBearHumanAvatar(email || displayName || 'hosthub-member');
  const isBusy = loadingAction !== null;

  const handleInstantGoogle = async () => {
    if (isBusy) return;
    setError('');
    setLoadingAction('google');
    try {
      const result = await onGoogleSignIn();
      if (result.error) {
        setError(result.error);
        return;
      }
      onClose();
    } finally {
      setLoadingAction(null);
    }
  };

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError('');
    setLoadingAction('email');
    try {
      const result =
        mode === 'signup'
          ? await onEmailSignUp({ displayName, email, password })
          : await onEmailSignIn({ email, password });

      if (result.error) {
        setError(result.error);
        return;
      }
      setPassword('');
      onClose();
    } finally {
      setLoadingAction(null);
    }
  };

  const handleSignOut = async () => {
    if (isBusy) return;
    setLoadingAction('signout');
    try {
      await onSignOut();
      onClose();
    } finally {
      setLoadingAction(null);
    }
  };

  const handleResendVerification = async () => {
    setVerifyMessage('');
    const res = await resendVerificationEmail();
    if (res.ok) {
      setVerifyMessage(
        isMm
          ? 'အတည်ပြုအီးမေးလ် ပြန်လည်ပေးပို့ပြီးပါပြီ။ Inbox ကို စစ်ဆေးပါ။'
          : 'Verification email sent! Check your inbox.',
      );
    } else if (res.error) {
      setVerifyMessage(res.error);
    }
  };

  const roleLabel = currentUser?.isMasterAdmin
    ? 'Master Admin'
    : currentUser?.role === 'admin'
      ? 'Admin'
      : currentUser?.role === 'moderator'
        ? 'Moderator'
        : isMm
          ? 'အသုံးပြုသူ'
          : 'Community Member';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      data-testid="auth-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm animate-snappy-enter"
    >
      <div className="relative w-full max-w-[400px] rounded-3xl bg-white/95 dark:bg-[#111b17]/95 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.28)] dark:shadow-[0_24px_64px_-16px_rgba(0,0,0,0.75)] p-6 sm:p-7 text-slate-900 dark:text-slate-100">
        {/* Close Button */}
        <button
          type="button"
          disabled={isBusy}
          onClick={onClose}
          aria-label="Close account modal"
          className="absolute right-4 top-4 h-9 w-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 btn-snappy cursor-pointer disabled:opacity-40"
        >
          <X className="h-4.5 w-4.5" aria-hidden="true" />
        </button>

        {currentUser ? (
          <div className="pt-2 space-y-5 text-center">
            <div className="flex flex-col items-center">
              <div className="p-1 rounded-full bg-gradient-to-tr from-[#048A4B] via-[#F5A623] to-[#DC2626]">
                <UserAvatar
                  name={currentUser.displayName}
                  photoURL={currentUser.photoURL}
                  sizeClass="h-18 w-18"
                />
              </div>
              <h2 id="auth-modal-title" className="mt-3 font-display text-xl font-extrabold tracking-tight">
                {currentUser.displayName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-full">
                {currentUser.email}
              </p>
              <span className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[11px] font-semibold text-[#048A4B] dark:text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {roleLabel}
              </span>
            </div>

            {currentUser.provider === 'email' && currentUser.emailVerified === false && (
              <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
                <p>
                  {isMm
                    ? 'သင့်အီးမေးလ်ကို အတည်ပြုရန် Inbox ကို စစ်ဆေးပါ။'
                    : 'Please verify your email address via the link sent to your inbox.'}
                </p>
                <button
                  type="button"
                  onClick={handleResendVerification}
                  className="font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {isMm ? 'အတည်ပြုအီးမေးလ် ပြန်ပို့ရန်' : 'Resend verification email'}
                </button>
                {verifyMessage && <p className="text-[11px] font-medium">{verifyMessage}</p>}
              </div>
            )}

            {hasConsoleAccess && (
              <button
                type="button"
                data-testid="profile-admin-console-btn"
                onClick={() => {
                  onClose();
                  onOpenAdminConsole();
                }}
                className="w-full h-11 rounded-2xl bg-slate-900 dark:bg-emerald-600 hover:bg-[#048A4B] dark:hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 btn-snappy cursor-pointer"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Open Admin Console</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60">
                <div className="text-lg font-extrabold font-display tabular-nums text-[#048A4B] dark:text-emerald-400">
                  {pointsSummary.totalPoints}
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isMm ? 'အမှတ်' : `Pts · Lvl ${pointsSummary.levelNumber}`}
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60">
                <div className="text-lg font-extrabold font-display tabular-nums text-amber-600 dark:text-amber-400">
                  {savedCount}
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isMm ? 'သိမ်းဆည်းထားမှု' : 'Saved'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-white/10">
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                {currentUser.provider === 'google' ? 'Google photo' : 'Avatar portrait'}
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold btn-snappy cursor-pointer disabled:opacity-50"
              >
                {loadingAction === 'signout' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isMm ? 'အကောင့်ထွက်ရန်' : 'Sign out'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div>
            {/* Compact Centered Header */}
            <div className="flex flex-col items-center text-center pt-1">
              <img
                src="/assets/aistudio/1798407812507_94463cb0.png"
                alt="HostHub"
                className="h-10 w-10 object-contain mb-3"
                referrerPolicy="no-referrer"
              />
              <h2 id="auth-modal-title" className="font-display text-2xl font-extrabold tracking-tight">
                {mode === 'signin'
                  ? isMm
                    ? 'ပြန်လည်ကြိုဆိုပါသည်'
                    : 'Welcome back'
                  : isMm
                    ? 'အကောင့်အသစ် ဖွင့်ရန်'
                    : 'Create your account'}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {isMm
                  ? 'အမြန်ဝင်ရောက်ပြီး သင့်စိတ်ကြိုက်နေရာများကို သိမ်းဆည်းပါ'
                  : 'Save favorites, rate services, and sync across HostHub'}
              </p>
            </div>

            {/* 1-Click Real Firebase Google Sign-In */}
            <button
              type="button"
              data-testid="auth-google-instant-btn"
              disabled={isBusy}
              onClick={handleInstantGoogle}
              className="mt-6 w-full h-12 px-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/90 text-slate-800 dark:text-white text-sm font-semibold flex items-center justify-center gap-3 shadow-2xs btn-snappy cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              {loadingAction === 'google' ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#048A4B]" aria-hidden="true" />
              ) : (
                <GoogleIcon />
              )}
              <span>
                {loadingAction === 'google'
                  ? isMm
                    ? 'Google ဖြင့် ဝင်နေသည်...'
                    : 'Signing in with Google...'
                  : isMm
                    ? 'Google ဖြင့် ဆက်လက်လုပ်ဆောင်ရန်'
                    : 'Continue with Google'}
              </span>
            </button>

            {/* Minimal Divider */}
            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {isMm ? 'သို့မဟုတ်' : 'or'}
              </span>
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            {/* Streamlined Email Form */}
            <form onSubmit={handleSubmitEmail} className="space-y-3">
              {mode === 'signup' && (
                <div className="relative flex items-center">
                  <User
                    className="h-4 w-4 text-slate-400 absolute left-3.5 pointer-events-none"
                    aria-hidden="true"
                  />
                  <label htmlFor="auth-name" className="sr-only">
                    Display Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    disabled={isBusy}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={isMm ? 'သင့်အမည်' : 'Your name'}
                    className="w-full h-12 pl-10 pr-12 rounded-2xl bg-slate-100/85 dark:bg-slate-800/75 border border-transparent focus:border-[#048A4B] focus:bg-white dark:focus:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                  />
                  <div className="absolute right-2.5" title="Auto-generated avatar">
                    <UserAvatar
                      name={displayName || 'New Member'}
                      photoURL={liveAvatarPreview}
                      sizeClass="h-7 w-7"
                    />
                  </div>
                </div>
              )}

              <div className="relative flex items-center">
                <Mail
                  className="h-4 w-4 text-slate-400 absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="auth-email" className="sr-only">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  disabled={isBusy}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isMm ? 'အီးမေးလ်လိပ်စာ' : 'Email address'}
                  className="w-full h-12 pl-10 pr-4 rounded-2xl bg-slate-100/85 dark:bg-slate-800/75 border border-transparent focus:border-[#048A4B] focus:bg-white dark:focus:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                />
              </div>

              <div className="relative flex items-center">
                <Lock
                  className="h-4 w-4 text-slate-400 absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="auth-password" className="sr-only">
                  Password
                </label>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  disabled={isBusy}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isMm ? 'စကားဝှက် (အနည်းဆုံး ၆ လုံး)' : 'Password (min 6 chars)'}
                  className="w-full h-12 pl-10 pr-11 rounded-2xl bg-slate-100/85 dark:bg-slate-800/75 border border-transparent focus:border-[#048A4B] focus:bg-white dark:focus:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              {error && (
                <p
                  role="alert"
                  data-testid="auth-error-message"
                  className="text-xs font-semibold text-[#DC2626] dark:text-red-400 px-1 leading-relaxed"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isBusy}
                className="mt-1 w-full h-12 rounded-2xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_8px_20px_-6px_rgba(4,138,75,0.45)] btn-snappy cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                {loadingAction === 'email' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>
                  {mode === 'signup'
                    ? isMm
                      ? 'အကောင့်အသစ် ဖွင့်မည်'
                      : 'Create Account with Email'
                    : isMm
                      ? 'အီးမေးလ်ဖြင့် ဝင်မည်'
                      : 'Sign In with Email'}
                </span>
                {loadingAction !== 'email' && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>

            {/* Clean Footer Mode Toggle */}
            <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
              {mode === 'signin' ? (
                <>
                  {isMm ? 'အကောင့်မရှိသေးဘူးလား?' : 'New to HostHub?'}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError('');
                    }}
                    className="font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    {isMm ? 'အကောင့်ဖွင့်ရန်' : 'Create account'}
                  </button>
                </>
              ) : (
                <>
                  {isMm ? 'အကောင့်ရှိပြီးသားလား?' : 'Already have an account?'}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setError('');
                    }}
                    className="font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    {isMm ? 'အကောင့်ဝင်ရန်' : 'Sign in'}
                  </button>
                </>
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
