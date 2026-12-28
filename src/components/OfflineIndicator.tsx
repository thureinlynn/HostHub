import type { LanguageCode } from '../data/i18n';
import { useOnlineStatus } from '../hooks/usePWAInstall';

interface OfflineIndicatorProps {
  language: LanguageCode;
}

export function OfflineIndicator({ language }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-indicator"
      className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 text-white px-3.5 py-2 text-xs font-semibold shadow-lg"
    >
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
      <span>
        {language === 'mm'
          ? 'အော့ဖ်လိုင်းဖြစ်နေသည် — သိမ်းထားသော ဒေတာကို ပြသထားပါသည်။'
          : 'Offline mode — showing cached listings.'}
      </span>
    </div>
  );
}
