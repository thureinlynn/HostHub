import { useState } from 'react';
import { X } from 'lucide-react';
import type { Listing } from '../types/listing';

interface SuggestEditModalProps {
  isOpen: boolean;
  listing: Listing;
  onClose: () => void;
  onSubmit: (input: {
    listing_id: string;
    listing_name: string;
    field: string;
    suggested_value: string;
    reason: string;
    source_url: string | null;
  }) => void;
}

export function SuggestEditModal({
  isOpen,
  listing,
  onClose,
  onSubmit,
}: SuggestEditModalProps) {
  const [field, setField] = useState('phone');
  const [suggestedValue, setSuggestedValue] = useState('');
  const [reason, setReason] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!suggestedValue.trim()) {
      setError('Please enter the corrected value.');
      return;
    }
    setError('');
    onSubmit({
      listing_id: listing.id,
      listing_name: listing.name_en,
      field,
      suggested_value: suggestedValue.trim(),
      reason: reason.trim(),
      source_url: sourceUrl.trim() || null,
    });
    setSuggestedValue('');
    setReason('');
    setSourceUrl('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="suggest-edit-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-snappy-enter"
    >
      <div className="liquid-glass-strong rounded-2xl w-full max-w-md p-6 text-slate-900 dark:text-slate-100">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="suggest-edit-title" className="font-display text-lg font-bold">
              Suggest Edit or Correction
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              For {listing.name_en} · Earn +15 pts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close suggest edit modal"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="edit-field" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Field to Update
            </label>
            <select
              id="edit-field"
              value={field}
              onChange={(e) => setField(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              <option value="phone">Phone Number</option>
              <option value="address">Street Address</option>
              <option value="hours">Business Hours</option>
              <option value="website">Website URL</option>
              <option value="facebook">Facebook Page</option>
              <option value="name_mm">Burmese Name (မြန်မာအမည်)</option>
              <option value="other">Other Correction</option>
            </select>
          </div>

          <div>
            <label htmlFor="edit-value" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Corrected Value
            </label>
            <input
              id="edit-value"
              type="text"
              value={suggestedValue}
              onChange={(e) => setSuggestedValue(e.target.value)}
              placeholder="Enter verified new information"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
            {error && <p className="mt-1 text-xs text-[#DC2626] font-medium">{error}</p>}
          </div>

          <div>
            <label htmlFor="edit-source" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Source URL (Optional)
            </label>
            <input
              id="edit-source"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>

          <div>
            <label htmlFor="edit-reason" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Notes (Optional)
            </label>
            <textarea
              id="edit-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Visited in person / updated on official page"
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
              Submit Edit (+15 pts)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
