import { useEffect, useState } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import type { LanguageCode } from '../data/i18n';
import type { GroupAccentColor, GroupIconId } from '../types/groups';
import { GROUP_COLOR_CLASSES, GroupIcon } from './GroupIcon';

interface CreateGroupModalProps {
  open: boolean;
  language: LanguageCode;
  onClose: () => void;
  onCreate: (input: {
    nameEn: string;
    nameMm: string;
    descriptionEn: string;
    descriptionMm: string;
    icon: GroupIconId;
    color: GroupAccentColor;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const ICON_OPTIONS: GroupIconId[] = [
  'users',
  'utensils',
  'briefcase',
  'scale',
  'heart',
  'shopping',
  'compass',
  'graduation',
  'home',
  'sparkles',
];

const COLOR_OPTIONS: GroupAccentColor[] = [
  'emerald',
  'amber',
  'blue',
  'rose',
  'violet',
  'teal',
];

export function CreateGroupModal({
  open,
  language,
  onClose,
  onCreate,
}: CreateGroupModalProps) {
  const isMm = language === 'mm';
  const [nameEn, setNameEn] = useState('');
  const [nameMm, setNameMm] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionMm, setDescriptionMm] = useState('');
  const [icon, setIcon] = useState<GroupIconId>('compass');
  const [color, setColor] = useState<GroupAccentColor>('emerald');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (nameEn.trim().length < 2) {
      setError(isMm ? 'အဖွဲ့အမည် (အင်္ဂလိပ်) ထည့်ပါ။' : 'Enter a group name (at least 2 characters).');
      return;
    }
    if (descriptionEn.trim().length < 4) {
      setError(isMm ? 'ဖော်ပြချက် အတိုချုပ် ထည့်ပါ။' : 'Enter a short description.');
      return;
    }

    setSaving(true);
    try {
      const res = await onCreate({
        nameEn: nameEn.trim(),
        nameMm: (nameMm.trim() || nameEn.trim()).slice(0, 120),
        descriptionEn: descriptionEn.trim(),
        descriptionMm: descriptionMm.trim().slice(0, 400),
        icon,
        color,
      });
      if (!res.ok) {
        setError(res.error || 'Could not create group.');
        return;
      }
      setNameEn('');
      setNameMm('');
      setDescriptionEn('');
      setDescriptionMm('');
      setIcon('compass');
      setColor('emerald');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-group-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#121C18] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between">
          <h2 id="create-group-title" className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            {isMm ? 'အဖွဲ့အသစ် ဖန်တီးရန်' : 'Create Custom Group'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div role="alert" className="px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isMm ? 'အဖွဲ့အမည် (English) *' : 'Group Name (English) *'}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="e.g. Texas Community"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#048A4B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isMm ? 'အဖွဲ့အမည် (မြန်မာ)' : 'Group Name (Burmese)'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={nameMm}
                onChange={(e) => setNameMm(e.target.value)}
                placeholder="ဥပမာ - တက္ကဆက် မြန်မာအဖွဲ့"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#048A4B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {isMm ? 'ဖော်ပြချက် (English) *' : 'Description (English) *'}
            </label>
            <textarea
              required
              rows={2}
              maxLength={300}
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
              placeholder="What should members share or discuss in this group?"
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#048A4B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {isMm ? 'ဖော်ပြချက် (မြန်မာ)' : 'Description (Burmese)'}
            </label>
            <input
              type="text"
              maxLength={400}
              value={descriptionMm}
              onChange={(e) => setDescriptionMm(e.target.value)}
              placeholder="ရွေးချယ်ရန် (Optional)"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#048A4B]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              {isMm ? 'အိုင်ကွန် ရွေးပါ' : 'Icon'}
            </span>
            <div className="flex flex-wrap gap-2">
              {ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  aria-label={ic}
                  className={`h-9 w-9 rounded-xl border inline-flex items-center justify-center cursor-pointer transition-colors ${
                    icon === ic
                      ? 'bg-[#048A4B] border-[#048A4B] text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-[#048A4B]'
                  }`}
                >
                  <GroupIcon icon={ic} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              {isMm ? 'အရောင် ရွေးပါ' : 'Accent Color'}
            </span>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={c}
                  className={`h-8 w-8 rounded-full flex items-center justify-center border-2 cursor-pointer transition-transform ${
                    color === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                  }`}
                >
                  <span className={`h-6 w-6 rounded-full ${GROUP_COLOR_CLASSES[c].dot}`} />
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {isMm ? 'မလုပ်တော့ပါ' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isMm ? 'ဖန်တီးမည်' : 'Create Group'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
