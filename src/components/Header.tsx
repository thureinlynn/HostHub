import { Bookmark, Search, Settings, SlidersHorizontal, Store, UserCircle, Users } from 'lucide-react';
import { UI_COPY, type LanguageCode } from '../data/i18n';
import type { AppRoute } from '../routing/hashRouter';
import { isConsoleAuthorized } from '../storage/authAdapter';
import type { UserAccount } from '../types/auth';
import type { UserPointsSummary } from '../types/community';
import type { AppNotification } from '../types/groups';
import { NotificationsMenu } from './NotificationsMenu';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';

interface HeaderProps {
  route: AppRoute;
  savedCount: number;
  pointsSummary: UserPointsSummary;
  currentUser: UserAccount | null;
  language: LanguageCode;
  notifications: AppNotification[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onNavigate: (hash: string) => void;
  onOpenAuthModal: () => void;
}

export function Header({
  route,
  savedCount,
  pointsSummary,
  currentUser,
  language,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNavigate,
  onOpenAuthModal,
}: HeaderProps) {
  const isSearchActive = route.view === 'directory' || route.view === 'detail';
  const t = UI_COPY[language];
  const isMm = language === 'mm';
  const hasConsoleAccess = isConsoleAuthorized(currentUser);

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#0D1613]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3 md:gap-8">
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

          {/* Zone 2: Single-line Desktop Nav Links (4 Tabs: Search, Pages, Groups, Settings) */}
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
              href="#/pages"
              data-testid="nav-pages-link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/pages');
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                route.view === 'pages'
                  ? 'text-slate-900 dark:text-white border-[#048A4B]'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.navPages}
            </a>
            <a
              href="#/groups"
              data-testid="nav-groups-link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/groups');
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                route.view === 'groups'
                  ? 'text-slate-900 dark:text-white border-[#048A4B]'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.navGroups}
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

          {/* Zone 3: PWA Install + Saved Icon + Notification Bell + Profile Pic */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton language={language} variant="header" />

            <a
              href="#/saved"
              data-testid="header-saved-btn"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/saved');
              }}
              aria-label={`${t.navSaved} (${savedCount})`}
              title={`${t.navSaved} (${savedCount})`}
              className={`relative h-9 w-9 inline-flex items-center justify-center rounded-full border btn-snappy shrink-0 transition-colors ${
                route.view === 'saved'
                  ? 'bg-[#048A4B]/12 border-[#048A4B] text-[#048A4B] dark:text-emerald-400'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#048A4B] hover:text-[#048A4B] dark:hover:text-emerald-400'
              }`}
            >
              <Bookmark className="h-[18px] w-[18px]" aria-hidden="true" />
              {savedCount > 0 && (
                <span
                  data-testid="header-saved-badge"
                  className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#048A4B] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums shadow-xs"
                >
                  {savedCount > 99 ? '99+' : savedCount}
                </span>
              )}
            </a>

            <NotificationsMenu
              notifications={notifications}
              language={language}
              onMarkRead={onMarkNotificationRead}
              onMarkAllRead={onMarkAllNotificationsRead}
              onNavigate={onNavigate}
            />

            {hasConsoleAccess && (
              <a
                href="#/admin"
                data-testid="header-admin-link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#/admin');
                }}
                aria-label={isMm ? 'စီမံခန့်ခွဲမှု စင်တာ' : 'Open Admin Console'}
                title={isMm ? 'စီမံခန့်ခွဲမှု စင်တာ' : 'Open Admin Console'}
                className={`h-9 inline-flex items-center justify-center gap-1.5 rounded-full border text-xs font-semibold btn-snappy shrink-0 whitespace-nowrap transition-colors ${
                  route.view === 'admin'
                    ? 'px-2.5 sm:px-3 bg-[#048A4B] border-[#048A4B] text-white shadow-xs'
                    : 'px-2.5 sm:px-3 border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/90 dark:bg-emerald-950/60 text-[#048A4B] dark:text-emerald-400 hover:bg-[#048A4B] hover:text-white hover:border-[#048A4B]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Admin Console</span>
              </a>
            )}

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
                  ? route.view === 'profile'
                    ? 'pl-1 pr-1 sm:pr-2.5 bg-[#048A4B]/12 border-[#048A4B] text-[#048A4B] dark:text-emerald-300'
                    : 'pl-1 pr-1 sm:pr-2.5 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:border-[#048A4B]'
                  : 'px-2 sm:px-2.5 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#048A4B]'
              }`}
            >
              {currentUser ? (
                <>
                  <UserAvatar
                    name={currentUser.displayName}
                    photoURL={currentUser.photoURL}
                    sizeClass="h-7 w-7"
                  />
                  <span className="hidden sm:inline max-w-[100px] truncate text-xs font-semibold">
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

      {/* Lightweight Mobile Bottom Navigation Dock (4 Tabs: Search, Pages, Groups, Settings) */}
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
            href="#/pages"
            data-testid="mobile-nav-pages-link"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/pages');
            }}
            className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold btn-snappy whitespace-nowrap ${
              route.view === 'pages'
                ? 'bg-[#048A4B]/12 text-[#048A4B] dark:text-emerald-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Store className="h-4 w-4" aria-hidden="true" />
            <span>{t.navPages}</span>
          </a>

          <a
            href="#/groups"
            data-testid="mobile-nav-groups-link"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/groups');
            }}
            className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold btn-snappy whitespace-nowrap ${
              route.view === 'groups'
                ? 'bg-[#048A4B]/12 text-[#048A4B] dark:text-emerald-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>{t.navGroups}</span>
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
