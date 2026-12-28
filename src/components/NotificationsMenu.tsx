import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, Bookmark, CheckCheck, MessageCircle, MessageSquarePlus, Sparkles, ThumbsUp, X } from 'lucide-react';
import type { LanguageCode } from '../data/i18n';
import type { AppNotification } from '../types/groups';
import { formatPostDateTime, formatRelativeTime } from '../utils/groupsForum';

interface NotificationsMenuProps {
  notifications: AppNotification[];
  language: LanguageCode;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigate: (hash: string) => void;
}

export function NotificationsMenu({
  notifications,
  language,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
}: NotificationsMenuProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false,
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const isMm = language === 'mm';

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = (e: MediaQueryListEvent | MediaQueryList) => setIsMobile(e.matches);
    sync(mq);
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!dialogRef.current || !dialogRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleSelect = (notif: AppNotification) => {
    onMarkRead(notif.id);
    setOpen(false);
    if (notif.groupId) {
      onNavigate(`#/groups/${encodeURIComponent(notif.groupId)}`);
    } else if (notif.type === 'system') {
      onNavigate('#/saved');
    }
  };

  const panelContent = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal={isMobile ? 'true' : undefined}
      aria-label={isMm ? 'အသိပေးချက်များ' : 'Notifications'}
      data-testid="notifications-dropdown"
      className={
        isMobile
          ? 'w-full max-w-[360px] max-h-[80vh] flex flex-col rounded-2xl bg-white dark:bg-[#121C18] border border-slate-200/90 dark:border-white/10 shadow-2xl overflow-hidden animate-snappy-enter'
          : 'absolute right-0 mt-2 w-[360px] max-w-[calc(100vw-24px)] rounded-2xl bg-white dark:bg-[#121C18] border border-slate-200/90 dark:border-white/10 shadow-2xl overflow-hidden z-50'
      }
    >
      <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {isMm ? 'အသိပေးချက်များ' : 'Notifications'}
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {unreadCount > 0
              ? isMm
                ? `မဖတ်ရသေးသော အသိပေးချက် ${unreadCount} ခု`
                : `${unreadCount} unread`
              : isMm
                ? 'အားလုံး ဖတ်ပြီးပါပြီ'
                : 'All caught up'}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#048A4B] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isMm ? 'အားလုံးဖတ်ပြီး' : 'Mark all read'}</span>
            </button>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={isMm ? 'ပိတ်ရန်' : 'Close notifications'}
              className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div
        className={`${
          isMobile ? 'max-h-[calc(80vh-64px)]' : 'max-h-[380px]'
        } overflow-y-auto divide-y divide-slate-100 dark:divide-white/5`}
      >
        {notifications.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <Bell className="h-7 w-7 mx-auto text-slate-300 dark:text-slate-600" aria-hidden="true" />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {isMm ? 'အသိပေးချက် အသစ် မရှိသေးပါ။' : 'No notifications yet.'}
            </p>
          </div>
        ) : (
          notifications.map((notif) => {
            const Icon =
              notif.type === 'reply' || notif.type === 'comment'
                ? MessageCircle
                : notif.type === 'like'
                  ? ThumbsUp
                  : notif.type === 'post'
                    ? MessageSquarePlus
                    : notif.type === 'system'
                      ? Bookmark
                      : Sparkles;
            return (
              <button
                key={notif.id}
                type="button"
                onClick={() => handleSelect(notif)}
                className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                  notif.read
                    ? 'hover:bg-slate-50 dark:hover:bg-white/5'
                    : 'bg-emerald-50/55 dark:bg-emerald-950/25 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                }`}
              >
                <div
                  className={`mt-0.5 h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                    notif.read
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      : 'bg-[#048A4B]/12 text-[#048A4B] dark:text-emerald-400'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={`text-xs leading-snug ${
                        notif.read
                          ? 'font-medium text-slate-700 dark:text-slate-200'
                          : 'font-bold text-slate-900 dark:text-white'
                      }`}
                    >
                      {isMm ? notif.titleMm : notif.titleEn}
                    </p>
                    {!notif.read && (
                      <span className="mt-1 h-2 w-2 rounded-full bg-[#048A4B] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                    {isMm ? notif.bodyMm : notif.bodyEn}
                  </p>
                  <p
                    className="mt-1 text-[10px] text-slate-400 dark:text-slate-500"
                    title={formatPostDateTime(notif.createdAt)}
                  >
                    {formatRelativeTime(notif.createdAt)} · {formatPostDateTime(notif.createdAt)}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        data-testid="header-notifications-btn"
        aria-label={
          isMm
            ? `အသိပေးချက်များ (${unreadCount} ခု မဖတ်ရသေး)`
            : `Notifications (${unreadCount} unread)`
        }
        aria-expanded={open}
        title={isMm ? 'အသိပေးချက်များ' : 'Notifications'}
        className="relative h-9 w-9 inline-flex items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#048A4B] hover:text-[#048A4B] dark:hover:text-emerald-400 btn-snappy cursor-pointer shrink-0"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            data-testid="header-notifications-badge"
            className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums shadow-xs"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open &&
        (isMobile && typeof document !== 'undefined'
          ? createPortal(
              <div
                data-testid="notifications-mobile-backdrop"
                className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-[2px]"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setOpen(false);
                }}
              >
                {panelContent}
              </div>,
              document.body,
            )
          : panelContent)}
    </div>
  );
}
