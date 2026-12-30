import { PlusCircle, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { UI_COPY } from '../i18n/translations';
import type { CategoryId, CountryOption, UiLanguage, VerifiedListing } from '../types/search';

interface SubmitListingModalProps {
  isOpen: boolean;
  uiLanguage: UiLanguage;
  onClose: () => void;
  onAddListing: (listing: VerifiedListing) => void;
}

const LISTING_COUNTRIES: Array<Exclude<CountryOption, 'Global'>> = [
  'United States',
  'Thailand',
  'Singapore',
  'Japan',
  'United Kingdom',
  'Australia',
  'South Korea',
];

const LISTING_CATEGORIES: Array<Exclude<CategoryId, 'all'>> = [
  'lawyers',
  'doctors',
  'housing',
  'jobs',
  'food',
  'news',
];

export function SubmitListingModal({
  isOpen,
  uiLanguage,
  onClose,
  onAddListing,
}: SubmitListingModalProps) {
  const t = UI_COPY[uiLanguage];
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Exclude<CategoryId, 'all'>>('food');
  const [country, setCountry] = useState<Exclude<CountryOption, 'Global'>>('United States');
  const [city, setCity] = useState('');
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const normalizeUrl = (val: string): string | undefined => {
    const clean = val.trim();
    if (!clean) return undefined;
    if (/^https?:\/\//i.test(clean)) return clean;
    return `https://${clean}`;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !city.trim() || !description.trim()) {
      setErrorMsg(
        uiLanguage === 'mm'
          ? 'လုပ်ငန်းအမည်၊ မြို့နှင့် ဖော်ပြချက်တို့ကို ဖြည့်သွင်းပါ။'
          : 'Please enter the business name, city, and description.',
      );
      return;
    }

    const newListing: VerifiedListing = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      category,
      country,
      city: city.trim(),
      description: description.trim(),
      phone: phone.trim() || undefined,
      websiteUrl: normalizeUrl(websiteUrl),
      facebookUrl: normalizeUrl(facebookUrl),
      isVerified: true,
      userSubmitted: true,
      createdAt: new Date().toISOString(),
    };

    onAddListing(newListing);
    setName('');
    setCity('');
    setDescription('');
    setPhone('');
    setWebsiteUrl('');
    setFacebookUrl('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-listing-title"
      data-testid="submit-listing-modal"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111824] border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <h2
              id="submit-listing-title"
              className="text-lg font-display font-bold text-slate-900 dark:text-white myanmar-text"
            >
              {uiLanguage === 'mm' ? 'မြန်မာဝန်ဆောင်မှု စာရင်းသွင်းရန်' : 'Submit a Listing'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 rounded-xl px-3 py-2 myanmar-text">
              {errorMsg}
            </p>
          )}

          <div>
            <label
              htmlFor="listing-name-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 myanmar-text"
            >
              {uiLanguage === 'mm' ? 'လုပ်ငန်း သို့မဟုတ် ဝန်ဆောင်မှုအမည် *' : 'Business / Service Name *'}
            </label>
            <input
              id="listing-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Yangon Spice Kitchen or Golden Law Office"
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="listing-category-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 myanmar-text"
              >
                {uiLanguage === 'mm' ? 'အမျိုးအစား *' : 'Category *'}
              </label>
              <select
                id="listing-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as Exclude<CategoryId, 'all'>)}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              >
                {LISTING_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="listing-country-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 myanmar-text"
              >
                {uiLanguage === 'mm' ? 'နိုင်ငံ *' : 'Country *'}
              </label>
              <select
                id="listing-country-select"
                value={country}
                onChange={(e) => setCountry(e.target.value as Exclude<CountryOption, 'Global'>)}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              >
                {LISTING_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="listing-city-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 myanmar-text"
              >
                {uiLanguage === 'mm' ? 'မြို့ / နယ်မြေ *' : 'City / Area *'}
              </label>
              <input
                id="listing-city-input"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g., Bangkok, Tokyo, New York"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label
                htmlFor="listing-phone-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 myanmar-text"
              >
                {uiLanguage === 'mm' ? 'ဖုန်းနံပါတ်' : 'Phone'}
              </label>
              <input
                id="listing-phone-input"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 123-4567"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="listing-desc-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 myanmar-text"
            >
              {uiLanguage === 'mm' ? 'ဝန်ဆောင်မှု ဖော်ပြချက် *' : 'Description *'}
            </label>
            <textarea
              id="listing-desc-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the services offered for the Myanmar community..."
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="listing-web-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 myanmar-text"
              >
                {uiLanguage === 'mm' ? 'ဝဘ်ဆိုဒ် လင့်ခ်' : 'Website URL'}
              </label>
              <input
                id="listing-web-input"
                type="text"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label
                htmlFor="listing-fb-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 myanmar-text"
              >
                {uiLanguage === 'mm' ? 'Facebook စာမျက်နှာ' : 'Facebook URL'}
              </label>
              <input
                id="listing-fb-input"
                type="text"
                value={facebookUrl}
                onChange={(e) => setFacebookUrl(e.target.value)}
                placeholder="https://facebook.com/..."
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {uiLanguage === 'mm' ? 'မလုပ်တော့ပါ' : 'Cancel'}
            </button>
            <button
              type="submit"
              data-testid="submit-listing-save-btn"
              className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 shadow-sm shadow-teal-600/25 active:scale-[0.98] transition-all cursor-pointer myanmar-text"
            >
              {uiLanguage === 'mm' ? 'စာရင်းတင်မည်' : 'Publish Listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
