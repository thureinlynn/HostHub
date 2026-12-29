import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Languages,
  Loader2,
  Moon,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  UserCircle,
} from 'lucide-react';
import { APP_BUILD_DATE, APP_VERSION, type VersionManifest } from '../config/appMeta';
import { UI_COPY, type LanguageCode, type ThemeMode } from '../data/i18n';
import { isConsoleAuthorized } from '../storage/authAdapter';
import type { UserAccount } from '../types/auth';
import type { UserPointsSummary } from '../types/community';
import { compareSemver } from '../utils/appMaintenance';
import { safeFetchJson } from '../utils/safeJson';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';

interface SettingsViewProps {
  theme: ThemeMode;
  language: LanguageCode;
  currentUser: UserAccount | null;
  pointsSummary: UserPointsSummary;
  onSetTheme: (theme: ThemeMode) => void;
  onSetLanguage: (lang: LanguageCode) => void;
  onOpenAuthModal: () => void;
  onOpenProfile: () => void;
  onOpenAdminConsole: () => void;
  onOpenIntroGuide: () => void;
  onBack: () => void;
}

type VersionStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'up_to_date'; version: string; checkedAt: string; swUpdateFound: boolean }
  | { state: 'update_available'; version: string; releaseNotes?: string }
  | { state: 'error'; message: string };

type CacheStatus =
  | { state: 'idle' }
  | { state: 'confirming' }
  | { state: 'clearing' }
  | { state: 'done'; clearedCaches: number }
  | { state: 'error'; message: string };

export function SettingsView({
  theme,
  language,
  currentUser,
  pointsSummary,
  onSetTheme,
  onSetLanguage,
  onOpenAuthModal,
  onOpenProfile,
  onOpenAdminConsole,
  onOpenIntroGuide,
  onBack,
}: SettingsViewProps) {
  const t = UI_COPY[language];
  const isMm = language === 'mm';
  const hasConsoleAccess = isConsoleAuthorized(currentUser);

  const [versionStatus, setVersionStatus] = useState<VersionStatus>({ state: 'idle' });
  const [cacheStatus, setCacheStatus] = useState<CacheStatus>({ state: 'idle' });

  const handleCheckVersion = async () => {
    setVersionStatus({ state: 'checking' });
    try {
      let swUpdateFound = false;
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          registrations.map(async (reg) => {
            try {
              await reg.update();
              if (reg.waiting || reg.installing) {
                swUpdateFound = true;
              }
            } catch {
              // Ignore transient SW update errors
            }
          }),
        );
      }

      const result = await safeFetchJson<VersionManifest>(`/version.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });

      if (!result.ok) {
        throw new Error(result.isNonJson ? 'Version manifest unavailable' : result.error);
      }

      const manifest = result.data;
      const latestVersion = manifest.version || APP_VERSION;
      const cmp = compareSemver(APP_VERSION, latestVersion);

      if (cmp === 'update_available' || swUpdateFound) {
        setVersionStatus({
          state: 'update_available',
          version: latestVersion,
          releaseNotes: manifest.releaseNotes,
        });
      } else {
        setVersionStatus({
          state: 'up_to_date',
          version: latestVersion,
          checkedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          swUpdateFound: false,
        });
      }
    } catch {
      setVersionStatus({
        state: 'error',
        message: isMm
          ? 'အင်တာနက်ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ပြန်လည်ကြိုးစားပါ။'
          : 'Could not reach version server. Check your connection and try again.',
      });
    }
  };

  const handleClearCache = async () => {
    setCacheStatus({ state: 'clearing' });
    try {
      let clearedCount = 0;
      if (typeof window !== 'undefined' && 'caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((key) => window.caches.delete(key)));
        clearedCount = keys.length;
      }

      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((reg) => reg.unregister()));
      }

      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.clear();
      }

      setCacheStatus({ state: 'done', clearedCaches: clearedCount });
    } catch {
      setCacheStatus({
        state: 'error',
        message: isMm
          ? 'Cache ရှင်းလင်းရာတွင် အမှားဖြစ်ပွားပါသည်။'
          : 'Unable to clear browser cache on this device.',
      });
    }
  };

  const handleReloadApp = () => {
    window.location.reload();
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-snappy-enter">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t.settingsTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {t.settingsSubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 btn-snappy cursor-pointer"
        >
          {t.backToSearch}
        </button>
      </div>

      {/* Direct PWA Install Card (hidden automatically when already installed) */}
      <PWAInstallButton language={language} variant="card" />

      {/* Theme Mode Setting */}
      <section className="liquid-glass rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {isMm ? 'အပြင်အဆင် (Light / Dark)' : 'Appearance'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isMm
              ? 'အလင်း သို့မဟုတ် အမှောင် အရောင်ပြောင်းလဲနိုင်ပါသည်။'
              : 'Choose between a bright white surface or dark obsidian theme.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="settings-theme-light"
            aria-pressed={theme === 'light'}
            onClick={() => onSetTheme('light')}
            className={`p-4 rounded-xl border text-left flex items-center gap-3 btn-snappy cursor-pointer ${
              theme === 'light'
                ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-[#048A4B] text-slate-900 dark:text-white ring-1 ring-[#048A4B]'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Sun className="h-5 w-5 text-amber-500 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-sm font-bold">{isMm ? 'အလင်း (Light)' : 'Light Mode'}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isMm ? 'ကြည်လင်တောက်ပသော' : 'Crisp white cards'}
              </div>
            </div>
          </button>

          <button
            type="button"
            data-testid="settings-theme-dark"
            aria-pressed={theme === 'dark'}
            onClick={() => onSetTheme('dark')}
            className={`p-4 rounded-xl border text-left flex items-center gap-3 btn-snappy cursor-pointer ${
              theme === 'dark'
                ? 'bg-emerald-950/50 border-emerald-500 text-white ring-1 ring-emerald-500'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Moon className="h-5 w-5 text-emerald-400 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-sm font-bold">{isMm ? 'အမှောင် (Dark)' : 'Dark Mode'}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isMm ? 'ညအချိန်သုံးရန်' : 'Low-glare dark canvas'}
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Display Language Setting */}
      <section className="liquid-glass rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Languages className="h-4 w-4 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
            <span>{isMm ? 'ဘာသာစကား' : 'Language'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isMm
              ? 'အင်္ဂလိပ် သို့မဟုတ် မြန်မာဘာသာ ရွေးချယ်ပါ။'
              : 'Switch interface text between English and Burmese (မြန်မာ).'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="settings-lang-en"
            aria-pressed={language === 'en'}
            onClick={() => onSetLanguage('en')}
            className={`p-4 rounded-xl border text-left btn-snappy cursor-pointer ${
              language === 'en'
                ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-[#048A4B] text-slate-900 dark:text-white ring-1 ring-[#048A4B]'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="text-sm font-bold">English</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">US English interface</div>
          </button>

          <button
            type="button"
            data-testid="settings-lang-mm"
            aria-pressed={language === 'mm'}
            onClick={() => onSetLanguage('mm')}
            className={`p-4 rounded-xl border text-left btn-snappy cursor-pointer ${
              language === 'mm'
                ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-[#048A4B] text-slate-900 dark:text-white ring-1 ring-[#048A4B]'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="text-sm font-bold leading-relaxed">မြန်မာ (Burmese)</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">မြန်မာဘာသာစကား</div>
          </button>
        </div>
      </section>

      {/* Version Check, Clear Cache & Intro Guide */}
      <section className="liquid-glass rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {isMm ? 'App စစ်ဆေးခြင်း နှင့် လမ်းညွှန်' : 'App Info & Maintenance'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isMm
              ? 'ဗားရှင်းအသစ်စစ်ဆေးရန်၊ Cache ရှင်းရန်နှင့် အသုံးပြုပုံလမ်းညွှန်ကို ပြန်ဖွင့်ရန်။'
              : 'Check for new releases, clear offline cache, or replay the quick-start guide.'}
          </p>
        </div>

        <div className="divide-y divide-slate-200/80 dark:divide-white/10">
          {/* Version Check Row */}
          <div className="pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {isMm ? 'ဗားရှင်း စစ်ဆေးရန်' : 'Version Check'}
                </span>
                <span
                  data-testid="settings-current-version"
                  className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md tabular-nums"
                >
                  v{APP_VERSION}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {versionStatus.state === 'idle' &&
                  (isMm ? `နောက်ဆုံးထုတ်ရက်: ${APP_BUILD_DATE}` : `Build date: ${APP_BUILD_DATE}`)}
                {versionStatus.state === 'checking' &&
                  (isMm ? 'ဗားရှင်းအသစ် စစ်ဆေးနေပါသည်...' : 'Checking for updates...')}
                {versionStatus.state === 'up_to_date' && (
                  <span
                    data-testid="version-check-status"
                    className="inline-flex items-center gap-1 text-[#048A4B] dark:text-emerald-400 font-medium"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {isMm
                      ? `နောက်ဆုံးဗားရှင်း v${versionStatus.version} ဖြစ်ပါသည် (${versionStatus.checkedAt})`
                      : `Up to date on v${versionStatus.version} (checked ${versionStatus.checkedAt})`}
                  </span>
                )}
                {versionStatus.state === 'update_available' && (
                  <span
                    data-testid="version-check-status"
                    className="text-amber-700 dark:text-amber-400 font-medium"
                  >
                    {isMm
                      ? `ဗားရှင်းအသစ် v${versionStatus.version} ရရှိနိုင်ပါသည်။ Reload နှိပ်၍ အပ်ဒိတ်လုပ်ပါ။`
                      : `Update available (v${versionStatus.version}). Reload to apply the latest version.`}
                  </span>
                )}
                {versionStatus.state === 'error' && (
                  <span
                    data-testid="version-check-status"
                    className="text-[#DC2626] dark:text-red-400 font-medium"
                  >
                    {versionStatus.message}
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
              {versionStatus.state === 'update_available' && (
                <button
                  type="button"
                  onClick={handleReloadApp}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold btn-snappy cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isMm ? 'အပ်ဒိတ်လုပ်မည်' : 'Reload & Update'}</span>
                </button>
              )}
              <button
                type="button"
                data-testid="settings-version-check-btn"
                disabled={versionStatus.state === 'checking'}
                onClick={handleCheckVersion}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#048A4B] disabled:opacity-60 text-xs font-semibold text-slate-800 dark:text-slate-100 btn-snappy cursor-pointer"
              >
                {versionStatus.state === 'checking' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
                )}
                <span>{isMm ? 'စစ်ဆေးမည်' : 'Check Version'}</span>
              </button>
            </div>
          </div>

          {/* Clear Cache Row */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {isMm ? 'Cache ရှင်းလင်းရန်' : 'Clear Cache'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {cacheStatus.state === 'idle' &&
                  (isMm
                    ? 'အော့ဖ်လိုင်းသိမ်းထားသော ဖိုင်ဟောင်းများကို ရှင်းလင်းမည်။ သင့်အကောင့်နှင့် Saved စာရင်းများ မပျောက်ပါ။'
                    : 'Clears cached assets & service worker files. Your account and saved places stay intact.')}
                {cacheStatus.state === 'confirming' &&
                  (isMm
                    ? 'Cache ဖိုင်များကို ရှင်းလင်းရန် သေချာပါသလား?'
                    : 'Clear offline cached files and refresh service worker?')}
                {cacheStatus.state === 'clearing' &&
                  (isMm ? 'Cache ရှင်းလင်းနေပါသည်...' : 'Clearing cached files...')}
                {cacheStatus.state === 'done' && (
                  <span
                    data-testid="clear-cache-status"
                    className="inline-flex items-center gap-1 text-[#048A4B] dark:text-emerald-400 font-medium"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {isMm
                      ? `Cache ရှင်းလင်းပြီးပါပြီ (${cacheStatus.clearedCaches} ခု)။ Reload လုပ်၍ ပြန်ဖွင့်နိုင်ပါသည်။`
                      : `Cache cleared (${cacheStatus.clearedCaches} ${cacheStatus.clearedCaches === 1 ? 'bucket' : 'buckets'}). Reload for a fresh start.`}
                  </span>
                )}
                {cacheStatus.state === 'error' && (
                  <span
                    data-testid="clear-cache-status"
                    className="text-[#DC2626] dark:text-red-400 font-medium"
                  >
                    {cacheStatus.message}
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
              {cacheStatus.state === 'confirming' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setCacheStatus({ state: 'idle' })}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    {isMm ? 'မလုပ်တော့ပါ' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    data-testid="settings-confirm-clear-cache-btn"
                    onClick={handleClearCache}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold btn-snappy cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isMm ? 'ရှင်းမည်' : 'Yes, Clear'}</span>
                  </button>
                </>
              ) : cacheStatus.state === 'done' ? (
                <button
                  type="button"
                  onClick={handleReloadApp}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold btn-snappy cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isMm ? 'Reload' : 'Reload App'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="settings-clear-cache-btn"
                  disabled={cacheStatus.state === 'clearing'}
                  onClick={() => setCacheStatus({ state: 'confirming' })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 disabled:opacity-60 text-xs font-semibold text-[#DC2626] dark:text-red-300 btn-snappy cursor-pointer"
                >
                  {cacheStatus.state === 'clearing' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isMm ? 'Cache ရှင်းမည်' : 'Clear Cache'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Intro Guide Row */}
          <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {isMm ? 'အသုံးပြုပုံ လမ်းညွှန်' : 'Intro Guide'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isMm
                  ? 'HostHub ရှာဖွေမှု၊ သိမ်းဆည်းမှုနှင့် App ထည့်သွင်းပုံ အဆင့် ၄ ဆင့်ကို ပြန်လည်ကြည့်ရှုပါ။'
                  : 'Replay the 4-step welcome walkthrough anytime.'}
              </p>
            </div>

            <button
              type="button"
              data-testid="settings-guide-btn"
              onClick={onOpenIntroGuide}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#048A4B] text-xs font-semibold text-slate-800 dark:text-slate-100 btn-snappy cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
              <span>{isMm ? 'လမ်းညွှန်ဖွင့်ရန်' : 'Open Guide'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Account Summary */}
      <section className="liquid-glass rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {currentUser ? (
            <UserAvatar
              name={currentUser.displayName}
              photoURL={currentUser.photoURL}
              sizeClass="h-12 w-12"
            />
          ) : (
            <div className="h-12 w-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              <UserCircle className="h-7 w-7 text-slate-400" aria-hidden="true" />
            </div>
          )}
          <div>
            <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {currentUser ? currentUser.displayName : isMm ? 'ဧည့်သည်အဖြစ် အသုံးပြုနေသည်' : 'Not signed in'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {currentUser
                ? `${currentUser.email} · ${currentUser.role}`
                : `${pointsSummary.totalPoints} community pts on this device`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasConsoleAccess && (
            <button
              type="button"
              onClick={onOpenAdminConsole}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold btn-snappy cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin Console</span>
            </button>
          )}
          <button
            type="button"
            onClick={currentUser ? onOpenProfile : onOpenAuthModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 btn-snappy cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#048A4B]" aria-hidden="true" />
            <span>{currentUser ? (isMm ? 'ပရိုဖိုင် ကြည့်ရန်' : 'View Profile') : t.signIn}</span>
          </button>
        </div>
      </section>
    </main>
  );
}
