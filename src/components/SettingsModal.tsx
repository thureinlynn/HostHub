import { Eye, EyeOff, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { AppSettings, SearchProviderMode, SummaryLanguage } from '../types/search';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  historyCount: number;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
  onClearHistory: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  historyCount,
  onClose,
  onSave,
  onClearHistory,
}: SettingsModalProps) {
  const [serperApiKey, setSerperApiKey] = useState(settings.serperApiKey);
  const [providerMode, setProviderMode] = useState<SearchProviderMode>(settings.providerMode);
  const [summaryLanguage, setSummaryLanguage] = useState<SummaryLanguage>(settings.summaryLanguage);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSerperApiKey(settings.serperApiKey);
      setProviderMode(settings.providerMode);
      setSummaryLanguage(settings.summaryLanguage);
      setShowKey(false);
    }
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      serperApiKey: serperApiKey.trim(),
      providerMode,
      summaryLanguage,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      data-testid="settings-modal"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 shadow-xl p-6">
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
          <h2
            id="settings-modal-title"
            className="text-lg font-display font-bold text-slate-900 dark:text-slate-100"
          >
            Search Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Provider Mode */}
          <div>
            <label className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
              Search Provider Mode
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
              <button
                type="button"
                data-testid="mode-demo-btn"
                onClick={() => setProviderMode('demo')}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  providerMode === 'demo'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Demo Mode
              </button>
              <button
                type="button"
                data-testid="mode-live-btn"
                onClick={() => setProviderMode('live')}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  providerMode === 'live'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Live Search (Serper)
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Demo Mode uses curated diaspora sample data. Live Mode queries Google Search via Serper.dev.
            </p>
          </div>

          {/* Serper API Key */}
          <div>
            <label
              htmlFor="serper-api-key-input"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Serper.dev API Key
            </label>
            <div className="relative flex items-center">
              <input
                id="serper-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={serperApiKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setSerperApiKey(val);
                  if (val.trim() && providerMode === 'demo') {
                    setProviderMode('live');
                  }
                }}
                placeholder="Enter your Serper API key (stored locally)"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 pr-10 text-sm font-mono-code text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* AI Summary Language */}
          <div>
            <label className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
              Default AI Quick Summary Language
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
              <button
                type="button"
                data-testid="lang-en-btn"
                onClick={() => setSummaryLanguage('en')}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  summaryLanguage === 'en'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                data-testid="lang-mm-btn"
                onClick={() => setSummaryLanguage('mm')}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer myanmar-text ${
                  summaryLanguage === 'mm'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Myanmar (မြန်မာ)
              </button>
            </div>
          </div>

          {/* Recent Search History Control */}
          {historyCount > 0 && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {historyCount} saved recent {historyCount === 1 ? 'search' : 'searches'}
              </span>
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear history
              </button>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="save-settings-btn"
              className="px-4 py-2 rounded-xl text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
