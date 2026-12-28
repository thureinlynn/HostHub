import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, X } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import type { LanguageCode } from '../data/i18n';
import { createSlug } from '../data/loader';
import type { CategoryId, Listing } from '../types/listing';
import type { StateInfo } from '../types/state';

interface BusinessPageModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialListing?: Listing | null;
  defaultStateCode: string;
  states: StateInfo[];
  language: LanguageCode;
  canMarkVerified: boolean;
  onClose: () => void;
  onSubmitCreate: (listing: Listing) => Promise<{ ok: boolean; error?: string }>;
  onSubmitEdit: (listing: Listing) => Promise<{ ok: boolean; error?: string }>;
}

export function BusinessPageModal({
  isOpen,
  mode,
  initialListing,
  defaultStateCode,
  states,
  language,
  canMarkVerified,
  onClose,
  onSubmitCreate,
  onSubmitEdit,
}: BusinessPageModalProps) {
  const isMm = language === 'mm';
  const isEdit = mode === 'edit' && Boolean(initialListing);

  const [nameEn, setNameEn] = useState('');
  const [nameMm, setNameMm] = useState('');
  const [category, setCategory] = useState<CategoryId>('food');
  const [stateCode, setStateCode] = useState(
    defaultStateCode && defaultStateCode !== 'ALL' ? defaultStateCode : 'NY',
  );
  const [city, setCity] = useState('');
  const [zip, setZip] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [hours, setHours] = useState('');
  const [website, setWebsite] = useState('');
  const [facebook, setFacebook] = useState('');
  const [instagram, setInstagram] = useState('');
  const [telegram, setTelegram] = useState('');
  const [languagesText, setLanguagesText] = useState('Burmese, English');
  const [tagsText, setTagsText] = useState('');
  const [verified, setVerified] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSaving(false);
    if (mode === 'edit' && initialListing) {
      setNameEn(initialListing.name_en || '');
      setNameMm(initialListing.name_mm || '');
      setCategory(initialListing.category || 'food');
      setStateCode(initialListing.state || 'NY');
      setCity(initialListing.city || '');
      setZip(initialListing.zip || '');
      setAddress(initialListing.address || '');
      setPhone(initialListing.phone || '');
      setHours(initialListing.hours || '');
      setWebsite(initialListing.website || '');
      setFacebook(initialListing.facebook || '');
      setInstagram(initialListing.instagram || '');
      setTelegram(initialListing.telegram || '');
      setLanguagesText(
        initialListing.languages?.length ? initialListing.languages.join(', ') : 'Burmese, English',
      );
      setTagsText(initialListing.tags?.length ? initialListing.tags.join(', ') : '');
      setVerified(Boolean(initialListing.verified));
    } else {
      setNameEn('');
      setNameMm('');
      setCategory('food');
      setStateCode(defaultStateCode && defaultStateCode !== 'ALL' ? defaultStateCode : 'NY');
      setCity('');
      setZip('');
      setAddress('');
      setPhone('');
      setHours('');
      setWebsite('');
      setFacebook('');
      setInstagram('');
      setTelegram('');
      setLanguagesText('Burmese, English');
      setTagsText('');
      setVerified(false);
    }
  }, [isOpen, mode, initialListing, defaultStateCode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNameEn = nameEn.trim();
    const cleanCity = city.trim();
    if (!cleanNameEn) {
      setError(isMm ? 'လုပ်ငန်းအမည် (English) ထည့်ပါ။' : 'Please enter a business name in English.');
      return;
    }
    if (!cleanCity) {
      setError(isMm ? 'မြို့အမည် ထည့်ပါ။' : 'Please enter the city.');
      return;
    }

    const parsedLanguages = languagesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedTags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    setError('');

    if (isEdit && initialListing) {
      const updatedListing: Listing = {
        ...initialListing,
        name_en: cleanNameEn,
        name_mm: nameMm.trim() || null,
        category,
        state: stateCode.toUpperCase(),
        city: cleanCity,
        zip: zip.trim() || null,
        address: address.trim() || null,
        phone: phone.trim() || null,
        hours: hours.trim() || null,
        website: website.trim() || null,
        facebook: facebook.trim() || null,
        instagram: instagram.trim() || null,
        telegram: telegram.trim() || null,
        languages: parsedLanguages.length > 0 ? parsedLanguages : ['Burmese', 'English'],
        tags: parsedTags,
        verified: canMarkVerified ? verified : Boolean(initialListing.verified),
        is_sample: false,
        updated_at: new Date().toISOString(),
      };
      const res = await onSubmitEdit(updatedListing);
      setSaving(false);
      if (res.ok) {
        onClose();
      } else {
        setError(res.error || 'Could not update page.');
      }
      return;
    }

    const slug = createSlug(cleanNameEn, cleanCity);
    const uniqueSuffix = Date.now().toString(36).slice(-5);
    const newListing: Listing = {
      id: `biz-${stateCode.toLowerCase()}-${slug.slice(0, 18)}-${uniqueSuffix}`,
      slug: `${slug}-${uniqueSuffix}`,
      name_en: cleanNameEn,
      name_mm: nameMm.trim() || null,
      category,
      state: stateCode.toUpperCase(),
      city: cleanCity,
      zip: zip.trim() || null,
      address: address.trim() || null,
      lat: null,
      lng: null,
      phone: phone.trim() || null,
      website: website.trim() || null,
      facebook: facebook.trim() || null,
      instagram: instagram.trim() || null,
      telegram: telegram.trim() || null,
      languages: parsedLanguages.length > 0 ? parsedLanguages : ['Burmese', 'English'],
      hours: hours.trim() || null,
      tags: parsedTags,
      verified: canMarkVerified ? verified : false,
      source_url: website.trim() || facebook.trim() || null,
      base_points: 25,
      review_count: 0,
      avg_rating: 0,
      is_sample: false,
      updated_at: new Date().toISOString(),
    };

    const res = await onSubmitCreate(newListing);
    setSaving(false);
    if (res.ok) {
      onClose();
    } else {
      setError(res.error || 'Could not create page.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="business-page-modal-title"
      data-testid="business-page-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="liquid-glass-strong rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl animate-snappy-enter">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-6 py-4 bg-white/95 dark:bg-[#111b17]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800 flex items-center justify-center text-[#048A4B] dark:text-emerald-400">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="business-page-modal-title"
                className="font-display text-lg font-extrabold text-slate-900 dark:text-white"
              >
                {isEdit
                  ? isMm
                    ? 'လုပ်ငန်းစာမျက်နှာ ပြင်ဆင်ရန်'
                    : 'Edit Business Page'
                  : isMm
                    ? 'လုပ်ငန်းစာမျက်နှာ အသစ်ဖန်တီးရန်'
                    : 'Create Business Page'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEdit
                  ? isMm
                    ? 'သင့်လုပ်ငန်း အချက်အလက်များကို အချိန်မရွေး ပြင်ဆင်သိမ်းဆည်းနိုင်ပါသည်။'
                    : 'Update your business details and save changes to HostHub.'
                  : isMm
                    ? 'သင့်မြန်မာလုပ်ငန်း သို့မဟုတ် ဝန်ဆောင်မှုကို HostHub တွင် ထည့်သွင်းပါ။'
                    : 'Add your Burmese business or community service so neighbors can find you.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close business form"
            className="h-8 w-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="biz-name-en"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                {isMm ? 'လုပ်ငန်းအမည် (English) *' : 'Business Name (English) *'}
              </label>
              <input
                id="biz-name-en"
                data-testid="biz-input-name-en"
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="e.g. Shwe Myanmar Kitchen"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>

            <div>
              <label
                htmlFor="biz-name-mm"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                {isMm ? 'မြန်မာအမည် (Optional)' : 'Burmese Name (Optional)'}
              </label>
              <input
                id="biz-name-mm"
                data-testid="biz-input-name-mm"
                type="text"
                value={nameMm}
                onChange={(e) => setNameMm(e.target.value)}
                placeholder="e.g. ရွှေမြန်မာ စားသောက်ဆိုင်"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="biz-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                {isMm ? 'ကဏ္ဍ *' : 'Category *'}
              </label>
              <select
                id="biz-category"
                data-testid="biz-input-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryId)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isMm ? cat.name_mm : cat.name_en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="biz-state"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                {isMm ? 'ပြည်နယ် / ဒေသ *' : 'State *'}
              </label>
              <select
                id="biz-state"
                data-testid="biz-input-state"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              >
                {states.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.code} — {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="biz-city"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                {isMm ? 'မြို့ *' : 'City *'}
              </label>
              <input
                id="biz-city"
                data-testid="biz-input-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Queens, Daly City"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="biz-address"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                {isMm ? 'လိပ်စာ' : 'Street Address'}
              </label>
              <input
                id="biz-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. 81-15 Broadway, Elmhurst, NY"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>

            <div>
              <label
                htmlFor="biz-zip"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                ZIP Code
              </label>
              <input
                id="biz-zip"
                type="text"
                value={zip}
                onChange={(e) => setZip(e.target.value)}
                placeholder="e.g. 11373"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="biz-phone"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                {isMm ? 'ဖုန်းနံပါတ်' : 'Phone Number'}
              </label>
              <input
                id="biz-phone"
                data-testid="biz-input-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(718) 555-0144"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>

            <div>
              <label
                htmlFor="biz-hours"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                {isMm ? 'ဖွင့်ချိန်' : 'Business Hours'}
              </label>
              <input
                id="biz-hours"
                type="text"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="Tue–Sun 11:00 AM – 9:30 PM"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="biz-website"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Website URL
              </label>
              <input
                id="biz-website"
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>

            <div>
              <label
                htmlFor="biz-facebook"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Facebook Page URL
              </label>
              <input
                id="biz-facebook"
                type="url"
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
                placeholder="https://facebook.com/yourpage"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="biz-instagram"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Instagram URL
              </label>
              <input
                id="biz-instagram"
                type="url"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="https://instagram.com/handle"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>

            <div>
              <label
                htmlFor="biz-telegram"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Telegram Link
              </label>
              <input
                id="biz-telegram"
                type="url"
                value={telegram}
                onChange={(e) => setTelegram(e.target.value)}
                placeholder="https://t.me/channel"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="biz-languages"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                {isMm ? 'အသုံးပြုနိုင်သော ဘာသာစကားများ' : 'Languages Spoken'}
              </label>
              <input
                id="biz-languages"
                type="text"
                value={languagesText}
                onChange={(e) => setLanguagesText(e.target.value)}
                placeholder="Burmese, English, Karen"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>

            <div>
              <label
                htmlFor="biz-tags"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                {isMm ? 'ဝန်ဆောင်မှု စကားလုံးများ (Tags)' : 'Service Keywords / Tags'}
              </label>
              <input
                id="biz-tags"
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="mohinga, laphet, catering, takeout"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />
            </div>
          </div>

          {canMarkVerified && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={verified}
                onChange={(e) => setVerified(e.target.checked)}
                className="rounded border-slate-300 text-[#048A4B] focus:ring-[#048A4B]"
              />
              <CheckCircle2 className="h-3.5 w-3.5 text-[#048A4B]" aria-hidden="true" />
              <span>{isMm ? 'Verified အဖြစ် အတည်ပြုမည်' : 'Mark listing as Verified (Staff)'}</span>
            </label>
          )}

          {error && <p className="text-xs font-semibold text-[#DC2626]">{error}</p>}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 btn-snappy cursor-pointer"
            >
              {isMm ? 'မလုပ်တော့ပါ' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              data-testid="biz-submit-btn"
              className="px-5 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold btn-snappy cursor-pointer shadow-sm"
            >
              {saving
                ? isMm
                  ? 'သိမ်းဆည်းနေသည်...'
                  : 'Saving...'
                : isEdit
                  ? isMm
                    ? 'ပြင်ဆင်မှု သိမ်းမည်'
                    : 'Save Changes'
                  : isMm
                    ? 'စာမျက်နှာ ဖန်တီးမည်'
                    : 'Create Business Page'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
