import type { LanguageCode } from '../data/i18n';
import type { StateInfo } from '../types/state';

interface FooterProps {
  activeState: StateInfo | undefined;
  totalListingsCount: number;
  language: LanguageCode;
  isConsoleAuthorized: boolean;
  onNavigate: (hash: string) => void;
  onOpenAddModal: () => void;
  onOpenRequestModal: (stateCode?: string) => void;
}

export function Footer({
  activeState,
  totalListingsCount,
  language,
  isConsoleAuthorized,
  onNavigate,
  onOpenAddModal,
  onOpenRequestModal,
}: FooterProps) {
  const isMm = language === 'mm';

  return (
    <footer className="border-t border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0D1613]/85 mt-12 pb-24 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-lg font-extrabold tracking-tight">
              <span className="text-[#DC2626]">Host</span>
              <span className="text-[#D97706]">Hub</span>
            </span>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
            <span className="text-sm text-slate-600 dark:text-slate-300">
              {isMm ? 'အမေရိကန် မြန်မာဝန်ဆောင်မှုလမ်းညွှန်' : 'US Burmese Services Directory'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xl">
            {isMm
              ? `လက်ရှိ ဝန်ဆောင်မှုပေါင်း ${totalListingsCount} ခုကို ${activeState ? `${activeState.name_mm} တွင်` : 'အမေရိကန် ဒေသများတစ်ဝှမ်း'} ရှာဖွေနိုင်ပါသည်။`
              : `Currently indexing ${totalListingsCount} listings ${activeState ? `in ${activeState.name}` : 'across all active US regions'}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={() => onNavigate('#/pages')}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            {isMm ? 'စာမျက်နှာများ' : 'Pages'}
          </button>
          <button
            type="button"
            onClick={() => onOpenRequestModal()}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            {isMm ? 'ဒေသဒေတာတောင်းဆိုရန်' : 'Request Region Data'}
          </button>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            {isMm ? 'လုပ်ငန်းစာမျက်နှာ ဖန်တီးမည်' : 'Create Business Page'}
          </button>
          {isConsoleAuthorized && (
            <button
              type="button"
              onClick={() => onNavigate('#/admin')}
              className="text-[#048A4B] dark:text-emerald-400 font-semibold hover:underline transition-colors cursor-pointer"
            >
              Admin Console
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
