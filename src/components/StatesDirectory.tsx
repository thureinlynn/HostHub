import { ArrowRight, CheckCircle2, MapPin, PlusCircle } from 'lucide-react';
import type { LanguageCode } from '../data/i18n';
import type { StateDataRequest, StateInfo } from '../types/state';

interface StatesDirectoryProps {
  states: StateInfo[];
  stateRequests: StateDataRequest[];
  language: LanguageCode;
  onSelectState: (code: string) => void;
  onOpenRequestModal: (code: string) => void;
  onOpenImportForState: (code: string) => void;
}

export function StatesDirectory({
  states,
  stateRequests,
  language,
  onSelectState,
  onOpenRequestModal,
  onOpenImportForState,
}: StatesDirectoryProps) {
  const activeStates = states.filter((s) => s.status === 'active');
  const comingSoonStates = states.filter((s) => s.status !== 'active');
  const isMm = language === 'mm';

  const requestCountByState = stateRequests.reduce<Record<string, number>>((acc, req) => {
    acc[req.state_code] = (acc[req.state_code] || 0) + 1;
    return acc;
  }, {});

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10 animate-snappy-enter">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {isMm ? 'အမေရိကန် ဒေသများ နှင့် မြန်မာဝန်ဆောင်မှုများ' : 'US Regions Directory'}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
          {isMm
            ? `HostHub သည် ဒေသအလိုက် မြန်မာဝန်ဆောင်မှုများကို စနစ်တကျ စုစည်းပေးထားသည်။ လက်ရှိ ဒေသ ${activeStates.length} ခု ဖွင့်လှစ်ထားပြီး ကျန်ဒေသများအတွက် ဒေတာတောင်းဆိုနိုင်ပါသည်။`
            : `HostHub organizes local Burmese directories by US region so every listing stays easy to browse and verify. ${activeStates.length} regions are active today—request priority data or contribute verified JSON for any region below.`}
        </p>
      </div>

      {/* Active Regions */}
      <section aria-labelledby="active-regions-heading">
        <h2 id="active-regions-heading" className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
          {isMm ? `ဖွင့်လှစ်ပြီး ဒေသများ (${activeStates.length})` : `Active Regions (${activeStates.length})`}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeStates.map((st) => (
            <div
              key={st.code}
              className="liquid-glass border border-emerald-300/80 dark:border-emerald-700/60 rounded-2xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">{st.code}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#048A4B] dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {isMm ? 'ဖွင့်လှစ်ပြီး' : 'Active'}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {isMm ? st.name_mm : st.name}
                </h3>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {isMm ? 'အဓိကမြို့များ:' : 'Key hubs:'} {st.major_cities.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectState(st.code)}
                className="mt-4 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold btn-snappy cursor-pointer"
              >
                <span>{isMm ? `${st.name_mm} ကြည့်ရန်` : `Browse ${st.name}`}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Coming Soon Regions */}
      <section aria-labelledby="coming-soon-regions-heading">
        <h2 id="coming-soon-regions-heading" className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
          {isMm ? `မကြာမီ လာမည့် ဒေသများ (${comingSoonStates.length})` : `Coming Soon Regions (${comingSoonStates.length})`}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {comingSoonStates.map((st) => {
            const reqCount = requestCountByState[st.code] || 0;
            return (
              <div
                key={st.code}
                className="liquid-glass rounded-2xl p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold">{st.code}</span>
                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                      {isMm ? 'မကြာမီ' : 'Coming Soon'}
                      {reqCount > 0 ? ` · ${reqCount} requested` : ''}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-base font-bold text-slate-900 dark:text-white">
                    {isMm ? st.name_mm : st.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {st.major_cities.join(' · ')}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenRequestModal(st.code)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 btn-snappy cursor-pointer"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                    <span>{isMm ? 'ဒေတာတောင်းဆို' : 'Request Data'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenImportForState(st.code)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 btn-snappy cursor-pointer"
                  >
                    <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isMm ? 'ထည့်သွင်း' : 'Import'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
