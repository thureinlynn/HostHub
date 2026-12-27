import { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import type { StateDataRequest, StateInfo } from '../types/state';

interface RequestDataModalProps {
  isOpen: boolean;
  initialStateCode?: string;
  states: StateInfo[];
  existingRequests: StateDataRequest[];
  onClose: () => void;
  onSubmit: (input: {
    state_code: string;
    state_name: string;
    city?: string;
    categories: string[];
    note: string;
  }) => void;
}

export function RequestDataModal({
  isOpen,
  initialStateCode,
  states,
  existingRequests,
  onClose,
  onSubmit,
}: RequestDataModalProps) {
  const comingSoonStates = states.filter((s) => s.status !== 'active');
  const [stateCode, setStateCode] = useState(initialStateCode || comingSoonStates[0]?.code || 'AK');
  const [city, setCity] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['food', 'grocery']);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const target =
        initialStateCode && comingSoonStates.some((s) => s.code === initialStateCode)
          ? initialStateCode
          : comingSoonStates[0]?.code || 'AK';
      setStateCode(target);
      setSubmitted(false);
    }
  }, [isOpen, initialStateCode]);

  if (!isOpen) return null;

  const selectedStateObj = states.find((s) => s.code === stateCode);

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      state_code: stateCode,
      state_name: selectedStateObj?.name ?? stateCode,
      city: city.trim() || undefined,
      categories: selectedCategories,
      note: note.trim(),
    });
    setSubmitted(true);
    setCity('');
    setNote('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="request-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-snappy-enter"
    >
      <div className="liquid-glass-strong rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 text-slate-900 dark:text-slate-100">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="request-modal-title" className="font-display text-xl font-bold">
              Request State Directory Data
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Tell us which US state and Burmese services you need next. Requests are saved locally.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close request modal"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="mt-6 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/90 dark:bg-emerald-950/60 p-5 text-emerald-950 dark:text-emerald-100">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <CheckCircle2 className="h-4 w-4 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
              <span>Request saved for {selectedStateObj?.name ?? stateCode}</span>
            </div>
            <p className="mt-1.5 text-xs text-emerald-900 dark:text-emerald-200">
              Your state priority request has been recorded. You can also paste AI-gathered JSON data for this state anytime in the Admin Console.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 px-4 py-2 rounded-xl bg-[#048A4B] text-white text-xs font-semibold btn-snappy cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="req-state-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  State
                </label>
                <select
                  id="req-state-select"
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {comingSoonStates.map((st) => (
                    <option key={st.code} value={st.code}>
                      {st.name} ({st.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="req-city-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  City / Neighborhood (Optional)
                </label>
                <input
                  id="req-city-input"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Anchorage, Providence, Boise"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                Most Needed Categories
              </span>
              <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-white/60 dark:bg-slate-900/50">
                {CATEGORIES.map((cat) => (
                  <label
                    key={cat.id}
                    className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 py-1 px-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(cat.id)}
                      onChange={() => toggleCategory(cat.id)}
                      className="rounded border-slate-300 text-[#048A4B]"
                    />
                    <span className="truncate">{cat.name_en}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="req-note" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Notes or Known Local Hubs (Optional)
              </label>
              <textarea
                id="req-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Any specific neighborhoods, churches, or clinics to prioritize?"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 btn-snappy cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold btn-snappy cursor-pointer"
              >
                Submit State Request
              </button>
            </div>
          </form>
        )}

        {existingRequests.length > 0 && (
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Saved State Requests ({existingRequests.length})
            </h3>
            <ul className="space-y-1.5 max-h-28 overflow-y-auto text-xs text-slate-600 dark:text-slate-300">
              {existingRequests.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2">
                  <span>
                    <strong className="text-slate-900 dark:text-white">{r.state_name}</strong>
                    {r.city ? ` (${r.city})` : ''}
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    {new Date(r.created_at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
