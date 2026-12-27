import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileJson, Plus, Sparkles, Upload, X } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import { isDuplicateListing, normalizeListingInput } from '../data/loader';
import type { CategoryId, Listing } from '../types/listing';
import type { StateInfo } from '../types/state';

type ModalTab = 'form' | 'json' | 'prompt';

interface AddImportModalProps {
  isOpen: boolean;
  initialStateCode: string;
  states: StateInfo[];
  existingListings: Listing[];
  onClose: () => void;
  onImportListings: (candidates: Listing[]) => {
    addedCount: number;
    duplicateCount: number;
    targetState?: string;
  };
  onExportCurrentState: () => void;
  onExportAllCustom: () => void;
}

export function AddImportModal({
  isOpen,
  initialStateCode,
  states,
  existingListings,
  onClose,
  onImportListings,
  onExportCurrentState,
  onExportAllCustom,
}: AddImportModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('form');

  // Single Service Form state
  const [nameEn, setNameEn] = useState('');
  const [nameMm, setNameMm] = useState('');
  const [category, setCategory] = useState<CategoryId>('food');
  const [stateCode, setStateCode] = useState(initialStateCode || 'NY');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [facebook, setFacebook] = useState('');
  const [instagram, setInstagram] = useState('');
  const [telegram, setTelegram] = useState('');
  const [hours, setHours] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [verified, setVerified] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // JSON Import state
  const [jsonText, setJsonText] = useState('');
  const [importFeedback, setImportFeedback] = useState('');

  // AI Prompt Helper state
  const [promptState, setPromptState] = useState(initialStateCode || 'NY');
  const [promptCategory, setPromptCategory] = useState<CategoryId | 'all'>('food');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStateCode(initialStateCode || 'NY');
      setPromptState(initialStateCode || 'NY');
      setFormError('');
      setFormSuccess('');
      setImportFeedback('');
    }
  }, [isOpen, initialStateCode]);

  // Live JSON validation & duplicate preview
  const jsonAnalysis = useMemo(() => {
    if (!jsonText.trim()) {
      return { parsed: false, valid: [] as Listing[], duplicates: [] as Listing[], errors: [] as string[] };
    }
    try {
      const raw = JSON.parse(jsonText) as unknown;
      const items = Array.isArray(raw) ? raw : [raw];
      const valid: Listing[] = [];
      const duplicates: Listing[] = [];
      const errors: string[] = [];

      items.forEach((entry, idx) => {
        if (!entry || typeof entry !== 'object') {
          errors.push(`Row ${idx + 1}: Not a JSON object`);
          return;
        }
        const { listing, error } = normalizeListingInput(
          entry as Record<string, unknown>,
          stateCode || 'NY',
        );
        if (!listing) {
          errors.push(`Row ${idx + 1}: ${error}`);
          return;
        }
        if (isDuplicateListing(listing, [...existingListings, ...valid])) {
          duplicates.push(listing);
        } else {
          valid.push(listing);
        }
      });

      return { parsed: true, valid, duplicates, errors };
    } catch (err) {
      return {
        parsed: false,
        valid: [] as Listing[],
        duplicates: [] as Listing[],
        errors: [`Invalid JSON syntax: ${err instanceof Error ? err.message : 'parse error'}`],
      };
    }
  }, [jsonText, existingListings, stateCode]);

  const aiPromptText = useMemo(() => {
    const stObj = states.find((s) => s.code === promptState);
    const catObj = promptCategory === 'all' ? null : CATEGORIES.find((c) => c.id === promptCategory);
    const catInstruction = catObj
      ? `category "${catObj.id}" (${catObj.name_en})`
      : `any of the 12 HostHub categories (${CATEGORIES.map((c) => c.id).join(', ')})`;

    return `Gather verified Burmese / Myanmar-serving businesses, organizations, or community resources in ${stObj?.name ?? promptState} (${promptState}) for ${catInstruction}.

STRICT ACCURACY RULES:
1. Return ONLY a valid JSON array matching the schema below.
2. NEVER invent phone numbers, addresses, emails, social links, or coordinates. If a field cannot be directly verified from a real source, set it to null.
3. Every record MUST include a real, verifiable "source_url" (official website, Google Maps listing, NYS charity registry, or official Facebook page).
4. Set "verified": true only when confirmed via source_url, and "is_sample": false.

REQUIRED JSON SCHEMA PER OBJECT:
{
  "name_en": "Official English Name",
  "name_mm": "Burmese name in Myanmar Unicode or null",
  "category": "${catObj ? catObj.id : 'food'}",
  "state": "${promptState}",
  "city": "City Name",
  "zip": "5-digit zip or null",
  "address": "Full street address or null",
  "lat": null,
  "lng": null,
  "phone": "Verified phone or null",
  "website": "https://... or null",
  "facebook": "https://... or null",
  "instagram": "https://... or null",
  "telegram": "https://t.me/... or null",
  "languages": ["Burmese", "English"],
  "hours": "Verified hours or null",
  "tags": ["keyword1", "keyword2"],
  "verified": true,
  "source_url": "https://verified-source-url",
  "base_points": 30,
  "review_count": 0,
  "avg_rating": 0
}`;
  }, [promptState, promptCategory, states]);

  if (!isOpen) return null;

  const handleSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!nameEn.trim() || !city.trim()) {
      setFormError('Service Name (English) and City are required.');
      return;
    }

    const { listing, error } = normalizeListingInput(
      {
        name_en: nameEn.trim(),
        name_mm: nameMm.trim() || null,
        category,
        state: stateCode,
        city: city.trim(),
        address: address.trim() || null,
        phone: phone.trim() || null,
        website: website.trim() || null,
        facebook: facebook.trim() || null,
        instagram: instagram.trim() || null,
        telegram: telegram.trim() || null,
        hours: hours.trim() || null,
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        source_url: sourceUrl.trim() || null,
        verified,
        is_sample: false,
      },
      stateCode,
    );

    if (!listing) {
      setFormError(error || 'Invalid listing details.');
      return;
    }

    const res = onImportListings([listing]);
    if (res.addedCount === 0 && res.duplicateCount > 0) {
      setFormError('Duplicate detected: a listing with this name, state, and zip/phone already exists.');
      return;
    }

    setFormSuccess(`Added "${listing.name_en}" to ${listing.state}!`);
    setNameEn('');
    setNameMm('');
    setCity('');
    setAddress('');
    setPhone('');
    setWebsite('');
    setFacebook('');
    setInstagram('');
    setTelegram('');
    setHours('');
    setTagsInput('');
    setSourceUrl('');
    setVerified(false);
  };

  const handleImportJsonCommit = () => {
    if (jsonAnalysis.valid.length === 0) return;
    const res = onImportListings(jsonAnalysis.valid);
    setImportFeedback(
      `Imported ${res.addedCount} new ${res.addedCount === 1 ? 'listing' : 'listings'}${
        res.duplicateCount > 0 ? ` (${res.duplicateCount} duplicates skipped)` : ''
      }.`,
    );
    setJsonText('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setJsonText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(aiPromptText);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-import-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-snappy-enter"
    >
      <div className="liquid-glass-strong rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-4">
          <div>
            <h2 id="add-import-title" className="font-display text-lg font-bold">
              Add, Import &amp; Export Services
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add single records, paste AI-gathered JSON datasets with duplicate detection, or copy prompts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Add or Import modal"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-slate-200/80 dark:border-slate-700/80 flex items-center gap-2 bg-slate-50/70 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={() => setActiveTab('form')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'form'
                ? 'border-[#048A4B] text-[#048A4B] dark:text-emerald-400'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Single Service Form</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('json')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'json'
                ? 'border-[#048A4B] text-[#048A4B]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Paste / Import JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('prompt')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'prompt'
                ? 'border-[#048A4B] text-[#048A4B]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy AI Data Prompt</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {activeTab === 'form' && (
            <form onSubmit={handleSingleSubmit} className="space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
                  {formSuccess}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="add-name-en" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Service Name (English) *
                  </label>
                  <input
                    id="add-name-en"
                    type="text"
                    required
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    placeholder="e.g. Mandalay Tea House"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="add-name-mm" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Burmese Name (မြန်မာအမည်)
                  </label>
                  <input
                    id="add-name-mm"
                    type="text"
                    value={nameMm}
                    onChange={(e) => setNameMm(e.target.value)}
                    placeholder="မန္တလေး လက်ဖက်ရည်ဆိုင်"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label htmlFor="add-category" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Category *
                  </label>
                  <select
                    id="add-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CategoryId)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name_en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="add-state" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    State *
                  </label>
                  <select
                    id="add-state"
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    {states.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="add-city" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    City *
                  </label>
                  <input
                    id="add-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Queens, Buffalo"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="add-address" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Street Address
                  </label>
                  <input
                    id="add-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, City, NY 11373"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="add-phone" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Phone (Leave empty if unverified)
                  </label>
                  <input
                    id="add-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(718) 555-0100"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="add-website" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Website URL
                  </label>
                  <input
                    id="add-website"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://..."
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="add-source" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Verification Source URL
                  </label>
                  <input
                    id="add-source"
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="url"
                  aria-label="Facebook URL"
                  value={facebook}
                  onChange={(e) => setFacebook(e.target.value)}
                  placeholder="Facebook URL"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  type="url"
                  aria-label="Instagram URL"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="Instagram URL"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  type="url"
                  aria-label="Telegram URL"
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                  placeholder="Telegram URL"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="add-hours" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Hours
                  </label>
                  <input
                    id="add-hours"
                    type="text"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="Daily 10 AM – 8 PM"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="add-tags" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Tags (comma-separated)
                  </label>
                  <input
                    id="add-tags"
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="mohinga, tea leaf salad, elmhurst"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={verified}
                  onChange={(e) => setVerified(e.target.checked)}
                  className="rounded border-slate-300 text-[#048A4B]"
                />
                <span>Mark as verified (checked against official source_url)</span>
              </label>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Service
                </button>
              </div>
            </form>
          )}

          {activeTab === 'json' && (
            <div className="space-y-4">
              {importFeedback && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                  {importFeedback}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 text-xs font-semibold dark:text-slate-200 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Load .json File</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onExportCurrentState}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold dark:text-slate-200 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download State JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportAllCustom}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold dark:text-slate-200 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download Imported Only</span>
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="json-paste-box" className="block text-xs font-semibold dark:text-slate-200 mb-1.5">
                  Paste JSON Array or Single Listing Object
                </label>
                <textarea
                  id="json-paste-box"
                  rows={8}
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder='[{"name_en": "Shwe Baho Market", "category": "grocery", "state": "NY", "city": "Queens", "zip": "11373", "verified": true, "source_url": "https://..."}]'
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono text-xs focus:outline-none focus:border-[#048A4B]"
                />
              </div>

              {jsonText.trim() && (
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1.5 tabular-nums">
                  <div className="flex flex-wrap items-center gap-4 font-semibold">
                    <span className="text-[#048A4B]">
                      Ready to import: {jsonAnalysis.valid.length}
                    </span>
                    <span className="text-amber-800">
                      Duplicates skipped: {jsonAnalysis.duplicates.length}
                    </span>
                    <span className="text-[#DC2626]">
                      Errors: {jsonAnalysis.errors.length}
                    </span>
                  </div>
                  {jsonAnalysis.errors.length > 0 && (
                    <ul className="text-red-700 list-disc pl-4 space-y-0.5">
                      {jsonAnalysis.errors.slice(0, 4).map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={jsonAnalysis.valid.length === 0}
                  onClick={handleImportJsonCommit}
                  className="px-5 py-2.5 rounded-lg bg-[#048A4B] hover:bg-[#036E3C] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Import {jsonAnalysis.valid.length > 0 ? `${jsonAnalysis.valid.length} Valid Services` : 'JSON'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'prompt' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prompt-state-select" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Target State
                  </label>
                  <select
                    id="prompt-state-select"
                    value={promptState}
                    onChange={(e) => setPromptState(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    {states.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="prompt-cat-select" className="block text-xs font-semibold dark:text-slate-200 mb-1">
                    Target Category
                  </label>
                  <select
                    id="prompt-cat-select"
                    value={promptCategory}
                    onChange={(e) => setPromptCategory(e.target.value as CategoryId | 'all')}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="all">All 12 Categories</option>
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name_en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold dark:text-slate-200">
                    AI Research Prompt (Enforces source_url &amp; null for unknown fields)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold cursor-pointer"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copied Prompt</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy AI Data Prompt</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={12}
                  value={aiPromptText}
                  aria-label="Generated AI data collection prompt"
                  className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs dark:text-slate-200"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
