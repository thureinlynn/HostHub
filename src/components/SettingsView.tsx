import { Languages, Moon, ShieldCheck, SlidersHorizontal, Sun, UserCircle } from 'lucide-react';
import { UI_COPY, type LanguageCode, type ThemeMode } from '../data/i18n';
import { isConsoleAuthorized } from '../storage/authAdapter';
import type { UserAccount } from '../types/auth';
import type { UserPointsSummary } from '../types/community';
import { UserAvatar } from './UserAvatar';

interface SettingsViewProps {
  theme: ThemeMode;
  language: LanguageCode;
  currentUser: UserAccount | null;
  pointsSummary: UserPointsSummary;
  onSetTheme: (theme: ThemeMode) => void;
  onSetLanguage: (lang: LanguageCode) => void;
  onOpenAuthModal: () => void;
  onOpenAdminConsole: () => void;
  onBack: () => void;
}

export function SettingsView({
  theme,
  language,
  currentUser,
  pointsSummary,
  onSetTheme,
  onSetLanguage,
  onOpenAuthModal,
  onOpenAdminConsole,
  onBack,
}: SettingsViewProps) {
  const t = UI_COPY[language];
  const isMm = language === 'mm';
  const hasConsoleAccess = isConsoleAuthorized(currentUser);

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
            <div className="text-sm font-bold">မြန်မာ (Burmese)</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">မြန်မာဘာသာစကား</div>
          </button>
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
            onClick={onOpenAuthModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 btn-snappy cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#048A4B]" aria-hidden="true" />
            <span>{currentUser ? 'Manage Profile' : t.signIn}</span>
          </button>
        </div>
      </section>
    </main>
  );
}
