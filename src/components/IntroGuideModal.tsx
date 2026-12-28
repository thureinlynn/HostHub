import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Download,
  Globe,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { LanguageCode } from '../data/i18n';
import { getGuideSteps, type GuideStep } from '../utils/appMaintenance';
import { PWAInstallButton } from './PWAInstallButton';

interface IntroGuideModalProps {
  isOpen: boolean;
  language: LanguageCode;
  onClose: () => void;
  onComplete: () => void;
}

function StepIcon({ icon }: { icon: GuideStep['icon'] }) {
  switch (icon) {
    case 'search':
      return <Search className="h-7 w-7 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />;
    case 'regions':
      return <Globe className="h-7 w-7 text-amber-600 dark:text-amber-400" aria-hidden="true" />;
    case 'saved':
      return <Bookmark className="h-7 w-7 text-[#DC2626] dark:text-red-400" aria-hidden="true" />;
    case 'install':
      return <Download className="h-7 w-7 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />;
  }
}

export function IntroGuideModal({
  isOpen,
  language,
  onClose,
  onComplete,
}: IntroGuideModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const steps = getGuideSteps(language);
  const currentStep = steps[stepIndex] ?? steps[0];
  const isLastStep = stepIndex === steps.length - 1;
  const isMm = language === 'mm';

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onComplete();
        onClose();
      } else if (e.key === 'ArrowRight' && stepIndex < steps.length - 1) {
        setStepIndex((prev) => prev + 1);
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        setStepIndex((prev) => prev - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, stepIndex, steps.length, onClose, onComplete]);

  if (!isOpen) return null;

  const handleFinish = () => {
    onComplete();
    onClose();
  };

  const iconBgClass =
    currentStep.icon === 'regions'
      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/60'
      : currentStep.icon === 'saved'
        ? 'bg-red-50 dark:bg-red-950/50 border-red-200/80 dark:border-red-800/60'
        : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/60';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-guide-title"
      data-testid="intro-guide-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleFinish();
      }}
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131d19] border border-slate-200/90 dark:border-white/10 shadow-2xl overflow-hidden animate-snappy-enter">
        {/* Progress Accent Strip */}
        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-[#048A4B] via-amber-400 to-[#048A4B] transition-all duration-300"
            style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }}
          />
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <img
                src="/pwa-192x192.png"
                alt="HostHub"
                className="h-7 w-7 rounded-lg border border-slate-200 dark:border-white/10"
              />
              <span className="font-display text-sm font-extrabold tracking-tight">
                <span className="text-[#DC2626]">Host</span>
                <span className="text-[#D97706]">Hub</span>
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {currentStep.eyebrow}
              </span>
            </div>

            <button
              type="button"
              onClick={handleFinish}
              aria-label={isMm ? 'လမ်းညွှန်ပိတ်ရန်' : 'Close guide'}
              className="h-8 w-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Step Content */}
          <div className="text-center space-y-3 py-2">
            <div
              className={`mx-auto h-16 w-16 rounded-2xl border flex items-center justify-center shadow-xs ${iconBgClass}`}
            >
              <StepIcon icon={currentStep.icon} />
            </div>

            <h2
              id="intro-guide-title"
              className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance"
            >
              {currentStep.title}
            </h2>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {currentStep.description}
            </p>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-white/5 px-4 py-3 text-left flex items-start gap-2.5">
              <Sparkles className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {currentStep.tip}
              </p>
            </div>

            {isLastStep && (
              <div className="pt-1 flex justify-center">
                <PWAInstallButton
                  language={language}
                  variant="inline"
                  onInstalled={handleFinish}
                />
              </div>
            )}
          </div>

          {/* Dots */}
          <div className="flex items-center justify-center gap-1.5" role="tablist" aria-label="Guide steps">
            {steps.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={idx === stepIndex}
                aria-label={`${isMm ? 'အဆင့်' : 'Step'} ${idx + 1}: ${step.title}`}
                onClick={() => setStepIndex(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === stepIndex
                    ? 'w-6 bg-[#048A4B]'
                    : 'w-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600'
                }`}
              />
            ))}
          </div>

          {/* Footer Navigation */}
          <div className="flex items-center justify-between gap-3 pt-1">
            {stepIndex === 0 ? (
              <button
                type="button"
                data-testid="intro-guide-skip-btn"
                onClick={handleFinish}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                {isMm ? 'ကျော်သွားရန်' : 'Skip'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 btn-snappy cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isMm ? 'နောက်သို့' : 'Back'}</span>
              </button>
            )}

            {isLastStep ? (
              <button
                type="button"
                data-testid="intro-guide-finish-btn"
                onClick={handleFinish}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs sm:text-sm font-semibold shadow-xs btn-snappy cursor-pointer"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{isMm ? 'စတင်အသုံးပြုမည်' : 'Get Started'}</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="intro-guide-next-btn"
                onClick={() => setStepIndex((prev) => Math.min(steps.length - 1, prev + 1))}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs sm:text-sm font-semibold shadow-xs btn-snappy cursor-pointer"
              >
                <span>{isMm ? 'ရှေ့သို့' : 'Next'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
