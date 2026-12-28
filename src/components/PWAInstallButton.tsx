import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import type { LanguageCode } from '../data/i18n';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  language: LanguageCode;
  variant?: 'header' | 'card' | 'inline';
  onInstalled?: () => void;
}

export function PWAInstallButton({
  language,
  variant = 'header',
  onInstalled,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstructions, setShowInstructions] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const isMm = language === 'mm';

  useEffect(() => {
    if (!showInstructions) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowInstructions(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showInstructions]);

  const handleInstallClick = async () => {
    setStatusMessage(null);
    if (isInstallable) {
      const result = await install();
      if (result === 'accepted') {
        setStatusMessage(isMm ? 'HostHub ကို ထည့်သွင်းပြီးပါပြီ!' : 'HostHub installed successfully.');
        onInstalled?.();
      } else if (result === 'dismissed') {
        setStatusMessage(
          isMm
            ? 'Install ပယ်ဖျက်ခဲ့ပါသည်။ အချိန်မရွေး ပြန်နှိပ်နိုင်ပါသည်။'
            : 'Install canceled. You can install anytime from here.',
        );
      } else {
        setShowInstructions(true);
      }
      return;
    }

    setShowInstructions(true);
  };

  // In the top header, hide once already installed as a standalone app
  if (variant === 'header' && isInstalled) {
    return null;
  }

  const instructionsModal = showInstructions ? (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-modal-title"
      data-testid="pwa-install-instructions-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) setShowInstructions(false);
      }}
    >
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#131d19] border border-slate-200 dark:border-white/10 shadow-2xl p-6 space-y-5 animate-snappy-enter">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="HostHub"
              className="h-12 w-12 rounded-2xl border border-slate-200 dark:border-white/10 shadow-xs shrink-0"
            />
            <div>
              <h3
                id="pwa-install-modal-title"
                className="font-display text-base font-extrabold text-slate-900 dark:text-white"
              >
                {isIOS
                  ? isMm
                    ? 'iPhone / iPad တွင် ထည့်သွင်းရန်'
                    : 'Install on iPhone / iPad'
                  : isMm
                    ? 'HostHub App ထည့်သွင်းရန်'
                    : 'Install HostHub App'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isMm ? 'အော့ဖ်လိုင်းနှင့် အမြန်ဖွင့်ရန်' : 'Fast launch & offline support'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowInstructions(false)}
            aria-label={isMm ? 'ပိတ်ရန်' : 'Close'}
            className="h-8 w-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
            <li className="flex items-start gap-2.5">
              <span className="h-5 w-5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-[#048A4B] dark:text-emerald-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                {isMm ? (
                  <>
                    Safari အောက်ခြေရှိ <strong>Share</strong>{' '}
                    <Share className="inline h-3.5 w-3.5 mx-0.5" aria-hidden="true" /> ခလုတ်ကို နှိပ်ပါ။
                  </>
                ) : (
                  <>
                    Tap the <strong>Share</strong>{' '}
                    <Share className="inline h-3.5 w-3.5 mx-0.5" aria-hidden="true" /> button in Safari’s toolbar.
                  </>
                )}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="h-5 w-5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-[#048A4B] dark:text-emerald-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                {isMm ? (
                  <>
                    အောက်သို့ ဆွဲချပြီး <strong>Add to Home Screen</strong> ကို ရွေးပါ။
                  </>
                ) : (
                  <>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </>
                )}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="h-5 w-5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-[#048A4B] dark:text-emerald-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                {isMm ? (
                  <>
                    ညာဘက်အပေါ်ရှိ <strong>Add</strong> ကို နှိပ်ပါ။
                  </>
                ) : (
                  <>
                    Tap <strong>Add</strong> in the top corner to finish.
                  </>
                )}
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
            <li className="flex items-start gap-2.5">
              <span className="h-5 w-5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-[#048A4B] dark:text-emerald-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                {isMm ? (
                  <>
                    Chrome/Edge Address Bar ညာဘက်ရှိ <strong>Install</strong> အိုင်ကွန် သို့မဟုတ် Browser Menu (⋮) ကို နှိပ်ပါ။
                  </>
                ) : (
                  <>
                    Click the <strong>Install</strong> icon in the address bar or open your browser menu (⋮).
                  </>
                )}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="h-5 w-5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-[#048A4B] dark:text-emerald-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                {isMm ? (
                  <>
                    <strong>Install HostHub</strong> သို့မဟုတ် <strong>Add to Home screen</strong> ကို ရွေးပါ။
                  </>
                ) : (
                  <>
                    Choose <strong>Install HostHub</strong> or <strong>Add to Home screen</strong>.
                  </>
                )}
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={() => setShowInstructions(false)}
          className="w-full py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-sm font-semibold btn-snappy cursor-pointer"
        >
          {isMm ? 'နားလည်ပါပြီ' : 'Got it'}
        </button>
      </div>
    </div>
  ) : null;

  if (variant === 'card') {
    return (
      <>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-center shrink-0">
              {isInstalled ? (
                <CheckCircle2 className="h-6 w-6 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Smartphone className="h-6 w-6 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {isMm ? 'HostHub App ထည့်သွင်းရန်' : 'Install HostHub App'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isInstalled
                  ? isMm
                    ? 'HostHub ကို App အဖြစ် ထည့်သွင်းအသုံးပြုနေပါပြီ။'
                    : 'Running as an installed app on this device.'
                  : isInstallable
                    ? isMm
                      ? 'တစ်ချက်နှိပ်ရုံဖြင့် Home Screen ပေါ်သို့ တိုက်ရိုက်ထည့်သွင်းနိုင်ပါသည်။'
                      : 'Ready for one-tap install directly to your home screen.'
                    : isMm
                      ? 'ဖုန်း/ကွန်ပျူတာတွင် App အဖြစ် အမြန်ဖွင့်ရန်နှင့် အော့ဖ်လိုင်းသုံးရန် ထည့်သွင်းပါ။'
                      : 'Add HostHub to your home screen for quick launch and offline access.'}
              </p>
              {statusMessage && (
                <p className="mt-1 text-xs font-medium text-[#048A4B] dark:text-emerald-400">
                  {statusMessage}
                </p>
              )}
            </div>
          </div>

          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[#048A4B] dark:text-emerald-300 text-xs font-semibold whitespace-nowrap self-start sm:self-auto">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{isMm ? 'ထည့်သွင်းပြီး' : 'Installed'}</span>
            </span>
          ) : (
            <button
              type="button"
              data-testid="settings-pwa-install-btn"
              onClick={handleInstallClick}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs sm:text-sm font-semibold shadow-xs btn-snappy whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{isMm ? 'App ထည့်သွင်းရန်' : 'Install App'}</span>
            </button>
          )}
        </div>
        {instructionsModal}
      </>
    );
  }

  if (variant === 'inline') {
    if (isInstalled) return null;
    return (
      <>
        <button
          type="button"
          data-testid="inline-pwa-install-btn"
          onClick={handleInstallClick}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#048A4B]/30 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-[#048A4B] dark:text-emerald-300 text-xs sm:text-sm font-semibold btn-snappy whitespace-nowrap cursor-pointer"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>{isMm ? 'App ထည့်သွင်းရန်' : 'Install App'}</span>
        </button>
        {instructionsModal}
      </>
    );
  }

  // Header compact direct install button
  return (
    <>
      <button
        type="button"
        data-testid="header-pwa-install-btn"
        onClick={handleInstallClick}
        aria-label={isMm ? 'HostHub App ထည့်သွင်းရန်' : 'Install HostHub App'}
        title={isMm ? 'HostHub ကို App အဖြစ် ထည့်သွင်းရန်' : 'Install HostHub App'}
        className="h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-full bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold shadow-xs btn-snappy whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">{isMm ? 'Install' : 'Install App'}</span>
      </button>
      {instructionsModal}
    </>
  );
}
