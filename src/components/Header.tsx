import { Bookmark, Globe, Search, Settings, UserCircle } from 'lucide-react';
import { UI_COPY, type LanguageCode } from '../data/i18n';
import type { AppRoute } from '../routing/hashRouter';
import type { UserAccount } from '../types/auth';
import type { UserPointsSummary } from '../types/community';
import { UserAvatar } from './UserAvatar';

interface HeaderProps {
  route: AppRoute;
  savedCount: number;
  pointsSummary: UserPointsSummary;
  currentUser: UserAccount | null;
  language: LanguageCode;
  onNavigate: (hash: string) => void;
  onOpenAuthModal: () => void;
}

export function Header({
  route,
  savedCount,
  pointsSummary,
  currentUser,
  language,
  onNavigate,
  onOpenAuthModal,
}: HeaderProps) {
  const isSearchActive = route.view === 'directory' || route.view === 'detail';
  const t = UI_COPY[language];

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#0D1613]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Top-Left Logo Symbol Only */}
          <a
            href="#/"
            aria-label="HostHub Home"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/');
            }}
            className="flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 rounded-md"
          >
            <img
              src="/assets/aistudio/1798407812507_94463cb0.png"
              alt="HostHub"
              className="h-8 w-8 md:h-9 md:w-9 object-contain"
              referrerPolicy="no-referrer"
            />
          </a>

          {/* Zone 2: Single-line Desktop Nav Links (4 Tabs: Search, Regions, Saved, Settings) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/');
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isSearchActive
                  ? 'text-slate-900 dark:text-white border-[#048A4B]'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.navSearch}
            </a>
            <a
              href="#/states"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/states');
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                route.view === 'states'
                  ? 'text-slate-900 dark:text-white border-[#048A4B]'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.navStates}
            </a>
            <a
              href="#/saved"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/saved');
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors tabular-nums ${
                route.view === 'saved'
                  ? 'text-slate-900 dark:text-white border-[#048A4B]'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.navSaved} ({savedCount})
            </a>
            <a
              href="#/settings"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/settings');
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                route.view === 'settings'
                  ? 'text-slate-900 dark:text-white border-[#048A4B]'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.navSettings}
            </a>
          </nav>

          {/* Zone 3: Top-Right User Profile Pic Icon */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenAuthModal}
              data-testid="header-account-btn"
              aria-label={currentUser ? `${currentUser.displayName} profile` : 'Open account sign in'}
              title={
                currentUser
                  ? `${currentUser.displayName} (${currentUser.role}) · ${pointsSummary.totalPoints} pts`
                  : t.signIn
              }
              className={`h-9 inline-flex items-center gap-2 rounded-full border btn-snappy whitespace-nowrap shrink-0 cursor-pointer ${
                currentUser
                  ? 'pl-1 pr-2.5 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:border-[#048A4B]'
                  : 'px-2.5 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#048A4B]'
              }`}
            >
              {currentUser ? (
                <>
                  <UserAvatar
                    name={currentUser.displayName}
                    photoURL={currentUser.photoURL}
                    sizeClass="h-7 w-7"
                  />
                  <span className="hidden sm:inline max-w-[110px] truncate text-xs font-semibold">
                    {currentUser.displayName}
                  </span>
                </>
              ) : (
                <>
                  <UserCircle className="h-6 w-6 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
                  <span className="hidden sm:inline text-xs font-semibold">{t.signIn}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Lightweight Mobile Bottom Navigation Dock (4 Tabs: Search, Regions, Saved, Settings) */}
      <nav
        aria-label="Mobile Navigation"
        data-testid="mobile-bottom-nav"
        className="md:hidden fixed bottom-2.5 inset-x-3 z-50 bg-white/95 dark:bg-[#121C18]/95 backdrop-blur-md border border-slate-200/90 dark:border-white/10 shadow-lg rounded-2xl px-1.5 py-1.5"
      >
        <div className="grid grid-cols-4 gap-1">
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/');
            }}
            className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold btn-snappy whitespace-nowrap ${
              isSearchActive
                ? 'bg-[#048A4B]/12 text-[#048A4B] dark:text-emerald-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>{t.navSearch}</span>
          </a>

          <a
            href="#/states"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/states');
            }}
            className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold btn-snappy whitespace-nowrap ${
              route.view === 'states'
                ? 'bg-[#048A4B]/12 text-[#048A4B] dark:text-emerald-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span>{t.navStates}</span>
          </a>

          <a
            href="#/saved"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/saved');
            }}
            className={`min-h-[46px] relative flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold btn-snappy whitespace-nowrap tabular-nums ${
              route.view === 'saved'
                ? 'bg-[#048A4B]/12 text-[#048A4B] dark:text-emerald-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <div className="relative">
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              {savedCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {savedCount}
                </span>
              )}
            </div>
            <span>{t.navSaved}</span>
          </a>

          <a
            href="#/settings"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/settings');
            }}
            className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold btn-snappy whitespace-nowrap ${
              route.view === 'settings'
                ? 'bg-[#048A4B]/12 text-[#048A4B] dark:text-emerald-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>{t.navSettings}</span>
          </a>
        </div>
      </nav>
    </>
  );
}
