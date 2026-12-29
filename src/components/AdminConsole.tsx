import { useMemo, useState } from 'react';
import {
  Activity,
  Brain,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileJson,
  Globe,
  Link2,
  ListChecks,
  Lock,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { safeFetchJson } from '../utils/safeJson';
import { CATEGORIES } from '../data/categories';
import type { LanguageCode } from '../data/i18n';
import { normalizeListingInput } from '../data/loader';
import { searchListings } from '../search/engine';
import { DEFAULT_RANKING_WEIGHTS, type AiTrainingConfig } from '../types/aiTraining';
import type { UserAccount, UserRole } from '../types/auth';
import type { SuggestedEdit } from '../types/community';
import type { CategoryId, Listing } from '../types/listing';
import type { StateDataRequest, StateInfo } from '../types/state';
import { UserAvatar } from './UserAvatar';

type AdminTab = 'dashboard' | 'add' | 'import' | 'ai-train' | 'users' | 'moderation';

interface AdminConsoleProps {
  states: StateInfo[];
  selectedState: string;
  allListings: Listing[];
  customListings: Listing[];
  suggestedEdits: SuggestedEdit[];
  stateRequests: StateDataRequest[];
  aiTraining: AiTrainingConfig;
  currentUser: UserAccount;
  usersList: UserAccount[];
  activatedStateCodes: string[];
  language: LanguageCode;
  onBack: () => void;
  onImportListings: (candidates: Listing[]) => {
    addedCount: number;
    duplicateCount: number;
    targetState?: string;
  };
  onDeleteCustomListing: (id: string) => void;
  onExportCurrentState: () => void;
  onExportAllCustom: () => void;
  onAddSynonymRule: (input: {
    trigger: string;
    canonical: string;
    expandedTerms: string[];
  }) => void;
  onToggleSynonymRule: (ruleId: string) => void;
  onDeleteSynonymRule: (ruleId: string) => void;
  onSaveAiTraining: (config: AiTrainingConfig) => void;
  onUpdateEditStatus: (editId: string, status: 'pending' | 'applied') => void;
  onToggleStateActivation: (stateCode: string) => void;
  onCreateStaffAccount: (input: {
    displayName: string;
    email: string;
    password: string;
    role: 'admin' | 'moderator';
  }) => Promise<{ user: UserAccount | null; error?: string }> | { user: UserAccount | null; error?: string };
  onUpdateUserRole: (uid: string, role: UserRole) => { users: UserAccount[]; error?: string };
  onDeleteUserAccount: (uid: string) => { users: UserAccount[]; error?: string };
}

interface ExtractedResult {
  listing: Record<string, unknown>;
  suggested_synonym: {
    trigger: string;
    canonical: string;
    expandedTerms: string[];
  };
}

export function AdminConsole({
  states,
  selectedState,
  allListings,
  customListings,
  suggestedEdits,
  stateRequests,
  aiTraining,
  currentUser,
  usersList,
  activatedStateCodes,
  language,
  onBack,
  onImportListings,
  onDeleteCustomListing,
  onExportCurrentState,
  onExportAllCustom,
  onAddSynonymRule,
  onToggleSynonymRule,
  onDeleteSynonymRule,
  onSaveAiTraining,
  onUpdateEditStatus,
  onToggleStateActivation,
  onCreateStaffAccount,
  onUpdateUserRole,
  onDeleteUserAccount,
}: AdminConsoleProps) {
  const isMm = language === 'mm';
  const isAdmin = currentUser.role === 'admin';
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  // Add Data Form state
  const [nameEn, setNameEn] = useState('');
  const [nameMm, setNameMm] = useState('');
  const [category, setCategory] = useState<CategoryId>('food');
  const [stateCode, setStateCode] = useState(selectedState === 'ALL' ? 'NY' : selectedState);
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [hours, setHours] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [verified, setVerified] = useState(true);
  const [sourceUrl, setSourceUrl] = useState('');
  const [addFeedback, setAddFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Import JSON state
  const [jsonInput, setJsonInput] = useState('');
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // AI Training state
  const [rawExtractText, setRawExtractText] = useState('');
  const [extractLoading, setExtractLoading] = useState(false);
  const [extractError, setExtractError] = useState('');
  const [extractedResult, setExtractedResult] = useState<ExtractedResult | null>(null);

  const [synTrigger, setSynTrigger] = useState('');
  const [synCanonical, setSynCanonical] = useState('');
  const [synTerms, setSynTerms] = useState('');
  const [synAiLoading, setSynAiLoading] = useState(false);
  const [synAiError, setSynAiError] = useState('');

  const [sandboxQuery, setSandboxQuery] = useState('laphet');

  // Staff Account & User Table state
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'moderator' | 'admin'>('moderator');
  const [staffFeedback, setStaffFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedLinkUid, setCopiedLinkUid] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('');

  const promptState = stateCode || 'NY';
  const aiDataPrompt = `Gather verified Burmese-owned or Burmese-speaking services in ${promptState} across food, grocery, legal-immigration, health-dental, tax-accounting, real-estate, monastery-faith, remittance-finance, auto-repair, beauty-wellness, education-youth, and community-ngo. Return a JSON array where each item has: name_en, name_mm, category, state ("${promptState}"), city, zip, address, lat, lng, phone (or null), website (or null), facebook (or null), instagram (or null), telegram (or null), languages, hours, tags, verified (true only if confirmed via official source), source_url. Never invent phone numbers or URLs.`;

  const sandboxResults = useMemo(
    () =>
      searchListings(
        allListings,
        {
          query: sandboxQuery,
          state: 'ALL',
          category: 'all',
          verifiedOnly: false,
          savedOnly: false,
          sort: 'relevance',
        },
        new Set(),
        Date.now(),
        aiTraining,
      ),
    [allListings, sandboxQuery, aiTraining],
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddFeedback(null);

    const { listing, error } = normalizeListingInput(
      {
        name_en: nameEn,
        name_mm: nameMm || null,
        category,
        state: stateCode,
        city: city || 'New York',
        address: address || null,
        phone: phone || null,
        website: website || null,
        hours: hours || null,
        languages: ['Burmese', 'English'],
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        verified,
        source_url: sourceUrl || null,
        is_sample: !verified && !sourceUrl.trim(),
      },
      stateCode,
    );

    if (!listing || error) {
      setAddFeedback({ ok: false, msg: error || 'Invalid listing inputs.' });
      return;
    }

    const res = onImportListings([listing]);
    if (res.addedCount === 0) {
      setAddFeedback({
        ok: false,
        msg: 'Duplicate detected (same normalized name + state + zip/phone already exists).',
      });
      return;
    }

    setAddFeedback({
      ok: true,
      msg: `Added "${listing.name_en}" (${listing.state}) to live directory.`,
    });
    setNameEn('');
    setNameMm('');
    setCity('');
    setAddress('');
    setPhone('');
    setWebsite('');
    setHours('');
    setTagsText('');
    setSourceUrl('');
  };

  const handleImportJson = (e: React.FormEvent) => {
    e.preventDefault();
    setImportFeedback(null);

    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonInput);
    } catch {
      setImportFeedback({
        ok: false,
        msg: 'Invalid JSON syntax. Paste a JSON array `[ ... ]` or single object `{ ... }`.',
      });
      return;
    }

    const rows = Array.isArray(parsed) ? parsed : [parsed];
    const valid: Listing[] = [];
    const errors: string[] = [];

    rows.forEach((row, i) => {
      if (!row || typeof row !== 'object') {
        errors.push(`Row ${i + 1}: Not an object`);
        return;
      }
      const { listing, error } = normalizeListingInput(
        row as Record<string, unknown>,
        stateCode,
      );
      if (listing) valid.push(listing);
      else errors.push(`Row ${i + 1}: ${error}`);
    });

    if (valid.length === 0) {
      setImportFeedback({
        ok: false,
        msg: errors.join(' · ') || 'No valid listings found.',
      });
      return;
    }

    const res = onImportListings(valid);
    setImportFeedback({
      ok: true,
      msg: `Imported ${res.addedCount} new ${res.addedCount === 1 ? 'listing' : 'listings'}. Skipped ${res.duplicateCount} ${res.duplicateCount === 1 ? 'duplicate' : 'duplicates'}.`,
    });
    if (res.addedCount > 0) setJsonInput('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setJsonInput(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(aiDataPrompt);
    } catch {
      // Clipboard fallback ignored
    }
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleGeminiExtract = async () => {
    setExtractError('');
    setExtractedResult(null);
    if (rawExtractText.trim().length < 10) {
      setExtractError('Paste a business post, description, or address snippet first.');
      return;
    }
    setExtractLoading(true);
    try {
      const result = await safeFetchJson<ExtractedResult>('/api/ai/train-extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: rawExtractText,
          defaultState: stateCode,
        }),
      });
      if (!result.ok) {
        setExtractError(
          result.isNonJson
            ? 'AI extraction endpoint returned an unexpected response. Try again shortly.'
            : result.error,
        );
      } else {
        setExtractedResult(result.data);
      }
    } catch {
      setExtractError('Could not reach AI extraction server endpoint.');
    } finally {
      setExtractLoading(false);
    }
  };

  const handleGeminiSuggestSynonyms = async () => {
    if (!synTrigger.trim()) {
      setSynAiError('Enter a keyword or Burmese food/city term first.');
      return;
    }
    setSynAiError('');
    setSynAiLoading(true);
    try {
      const result = await safeFetchJson<{
        trigger?: string;
        canonical?: string;
        expandedTerms?: string[];
      }>('/api/ai/suggest-synonyms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: synTrigger }),
      });
      if (!result.ok) {
        setSynAiError(
          result.isNonJson
            ? 'AI synonym endpoint returned an unexpected response. Try again shortly.'
            : result.error,
        );
      } else {
        setSynCanonical(result.data.canonical || synTrigger);
        setSynTerms((result.data.expandedTerms || []).join(', '));
      }
    } catch {
      setSynAiError('Could not reach AI synonym service.');
    } finally {
      setSynAiLoading(false);
    }
  };

  const handleSaveExtractedListing = () => {
    if (!extractedResult) return;
    const { listing, error } = normalizeListingInput(extractedResult.listing, stateCode);
    if (!listing || error) {
      setExtractError(error || 'Extracted object missing required fields.');
      return;
    }
    const res = onImportListings([listing]);
    if (res.addedCount > 0) {
      setRawExtractText('');
      setExtractedResult(null);
      setAddFeedback({ ok: true, msg: `AI-extracted listing "${listing.name_en}" saved!` });
    } else {
      setExtractError('Duplicate listing detected — already in directory.');
    }
  };

  const handleSaveSynonymRule = (e: React.FormEvent) => {
    e.preventDefault();
    const expanded = synTerms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!synTrigger.trim() || expanded.length === 0) return;

    onAddSynonymRule({
      trigger: synTrigger,
      canonical: synCanonical || synTrigger,
      expandedTerms: expanded,
    });
    setSandboxQuery(synTrigger.trim());
    setSynTrigger('');
    setSynCanonical('');
    setSynTerms('');
  };

  const verifiedCount = useMemo(
    () => allListings.filter((item) => item.verified).length,
    [allListings],
  );
  const activeRegionsCount = useMemo(
    () => states.filter((s) => s.status === 'active').length,
    [states],
  );
  const staffCount = useMemo(
    () => usersList.filter((u) => u.role === 'admin' || u.role === 'moderator').length,
    [usersList],
  );
  const categoryStats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of allListings) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return CATEGORIES.map((cat) => ({
      ...cat,
      count: counts[cat.id] || 0,
    }));
  }, [allListings]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return usersList;
    return usersList.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q),
    );
  }, [usersList, userSearch]);

  const expandableRegions = useMemo(() => {
    const q = regionFilter.trim().toLowerCase();
    const list = states.filter(
      (s) => s.status === 'coming_soon' || activatedStateCodes.includes(s.code),
    );
    if (!q) return list;
    return list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.major_cities.some((c) => c.toLowerCase().includes(q)),
    );
  }, [states, activatedStateCodes, regionFilter]);

  const handleCreateStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffFeedback(null);
    const res = await onCreateStaffAccount({
      displayName: staffName,
      email: staffEmail,
      password: staffPassword,
      role: staffRole,
    });
    if (res.error || !res.user) {
      setStaffFeedback({ ok: false, msg: res.error || 'Could not create account.' });
      return;
    }
    setStaffFeedback({
      ok: true,
      msg: `Created ${res.user.role} account for ${res.user.displayName} (${res.user.email}).`,
    });
    setStaffName('');
    setStaffEmail('');
    setStaffPassword('');
  };

  const getAdminConsoleUrl = () => {
    if (typeof window === 'undefined') return '#/admin';
    return `${window.location.origin}/#/admin`;
  };

  const handleCopyAdminConsoleLink = async (key: string) => {
    try {
      await navigator.clipboard.writeText(getAdminConsoleUrl());
    } catch {
      // Clipboard fallback ignored
    }
    setCopiedLinkUid(key);
    setTimeout(() => {
      setCopiedLinkUid((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const pendingQueueCount =
    suggestedEdits.filter((e) => e.status === 'pending').length + stateRequests.length;

  const tabs: Array<{ id: AdminTab; label: string; labelMm: string; icon: typeof Plus; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', labelMm: 'ဒက်ရှ်ဘုတ်', icon: Activity },
    { id: 'add', label: 'Add Data', labelMm: 'ဒေတာထည့်ရန်', icon: Plus, badge: customListings.length },
    { id: 'import', label: 'Import / Export', labelMm: 'JSON သွင်း/ထုတ်', icon: FileJson },
    { id: 'ai-train', label: 'Train AI', labelMm: 'AI လေ့ကျင့်ရန်', icon: Brain, badge: aiTraining.synonyms.length },
    { id: 'users', label: 'Users & Roles', labelMm: 'အကောင့်များ', icon: Users, badge: usersList.length },
    {
      id: 'moderation',
      label: 'Community Queue',
      labelMm: 'တောင်းဆိုချက်များ',
      icon: ListChecks,
      badge: pendingQueueCount,
    },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6 animate-snappy-enter">
      {/* Admin Header */}
      <div className="liquid-glass-strong rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#048A4B] dark:text-emerald-400">
            <Database className="h-4 w-4" aria-hidden="true" />
            <span>
              {isMm ? 'HostHub စီမံခန့်ခွဲမှု စင်တာ' : 'HostHub Admin Console'} ·{' '}
              {currentUser.isMasterAdmin ? 'Master Admin' : currentUser.role.toUpperCase()}
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {isMm ? 'စနစ်စီမံခန့်ခွဲမှု နှင့် ဒေတာတိုးချဲ့ရေး' : 'Operations, Data & Access Control'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            {allListings.length} indexed listings · {activeRegionsCount} active US regions ·{' '}
            {usersList.length} registered accounts ({staffCount} staff)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onExportCurrentState}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 btn-snappy cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold btn-snappy cursor-pointer whitespace-nowrap"
          >
            <span>{isMm ? 'ရှာဖွေမှုသို့ ပြန်ရန်' : 'Back to Search'}</span>
          </button>
        </div>
      </div>

      {/* Multi-Tab Navigation */}
      <div
        role="tablist"
        aria-label="Admin Console Sections"
        className="flex flex-nowrap overflow-x-auto gap-1.5 p-1.5 rounded-2xl liquid-glass"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold btn-snappy whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#048A4B] text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{isMm ? tab.labelMm : tab.label}</span>
              {typeof tab.badge === 'number' && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 0: OPERATIONS DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="liquid-glass rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Indexed Listings
              </div>
              <div className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {allListings.length}
              </div>
              <div className="mt-1 text-xs text-[#048A4B] dark:text-emerald-400 font-semibold tabular-nums">
                {verifiedCount} verified · {allListings.length - verifiedCount} sample
              </div>
            </div>

            <div className="liquid-glass rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                US Region Coverage
              </div>
              <div className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {activeRegionsCount} / {states.length}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {states.length - activeRegionsCount} coming soon
              </div>
            </div>

            <div className="liquid-glass rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Accounts &amp; Staff
              </div>
              <div className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {usersList.length}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {staffCount} admin/moderator roles
              </div>
            </div>

            <div className="liquid-glass rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Expansion &amp; Edits Queue
              </div>
              <div className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {pendingQueueCount}
              </div>
              <div className="mt-1 text-xs text-amber-600 dark:text-amber-400 font-semibold tabular-nums">
                {stateRequests.length} region requests
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Category Coverage Breakdown */}
            <section className="lg:col-span-6 liquid-glass rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Category Coverage
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Spot sparse service categories and add listings directly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('import')}
                  className="text-xs font-semibold text-[#048A4B] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Bulk Import →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {categoryStats.map((cat) => (
                  <div
                    key={cat.id}
                    className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {cat.name_en}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {cat.count} {cat.count === 1 ? 'listing' : 'listings'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCategory(cat.id);
                        setActiveTab('add');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-[#048A4B] dark:text-emerald-400 hover:border-[#048A4B] btn-snappy cursor-pointer shrink-0"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Region Expansion Activator */}
            <section className="lg:col-span-6 liquid-glass rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#048A4B] dark:text-emerald-400" aria-hidden="true" />
                    <span>Expand Active Regions</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Activate coming-soon states so they open in the Regions directory and search index.
                  </p>
                </div>
              </div>

              <input
                type="search"
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                placeholder="Filter coming-soon states (e.g. Nevada, Ohio, WI)..."
                aria-label="Filter coming-soon regions"
                className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-[#048A4B]"
              />

              <ul className="divide-y divide-slate-200/70 dark:divide-slate-800 max-h-[360px] overflow-y-auto">
                {expandableRegions.map((st) => {
                  const isActivated = st.status === 'active';
                  return (
                    <li key={st.code} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {st.name} ({st.code})
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {st.major_cities.join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setStateCode(st.code);
                            setActiveTab('add');
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#048A4B] cursor-pointer"
                        >
                          Add Listing
                        </button>
                        <button
                          type="button"
                          data-testid={`activate-region-${st.code}`}
                          onClick={() => onToggleStateActivation(st.code)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border btn-snappy cursor-pointer ${
                            isActivated
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-[#048A4B] dark:text-emerald-300'
                              : 'bg-slate-900 dark:bg-emerald-600 border-transparent text-white'
                          }`}
                        >
                          {isActivated ? 'Active (Deactivate)' : 'Activate Region'}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* TAB 1: ADD DATA */}
      {activeTab === 'add' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 liquid-glass rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Add New Service Listing
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Immediately indexed into search with automatic duplicate prevention.
            </p>

            <form onSubmit={handleAddSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="admin-name-en" className="block text-xs font-semibold mb-1">
                    Service Name (English) *
                  </label>
                  <input
                    id="admin-name-en"
                    type="text"
                    required
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    placeholder="e.g. Yangon Star Burmese Cuisine"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-name-mm" className="block text-xs font-semibold mb-1">
                    Burmese Name (မြန်မာအမည်)
                  </label>
                  <input
                    id="admin-name-mm"
                    type="text"
                    value={nameMm}
                    onChange={(e) => setNameMm(e.target.value)}
                    placeholder="e.g. ရန်ကုန်စတား"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="admin-category" className="block text-xs font-semibold mb-1">
                    Category *
                  </label>
                  <select
                    id="admin-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CategoryId)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-xs font-semibold focus:outline-none focus:border-[#048A4B]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name_en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-state" className="block text-xs font-semibold mb-1">
                    State *
                  </label>
                  <select
                    id="admin-state"
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-xs font-semibold focus:outline-none focus:border-[#048A4B]"
                  >
                    {states.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-city" className="block text-xs font-semibold mb-1">
                    City *
                  </label>
                  <input
                    id="admin-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Indianapolis"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="admin-address" className="block text-xs font-semibold mb-1">
                    Street Address
                  </label>
                  <input
                    id="admin-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="123 Main St, City, ST 10001"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-phone" className="block text-xs font-semibold mb-1">
                    Phone Number
                  </label>
                  <input
                    id="admin-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(555) 123-4567"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="admin-website" className="block text-xs font-semibold mb-1">
                    Website
                  </label>
                  <input
                    id="admin-website"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://example.org"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-hours" className="block text-xs font-semibold mb-1">
                    Hours
                  </label>
                  <input
                    id="admin-hours"
                    type="text"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="Daily 10 AM – 8 PM"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="admin-tags" className="block text-xs font-semibold mb-1">
                    Search Tags (comma-separated)
                  </label>
                  <input
                    id="admin-tags"
                    type="text"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="mohinga, laphet, burmese grocery"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-source" className="block text-xs font-semibold mb-1">
                    Verification Source URL
                  </label>
                  <input
                    id="admin-source"
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://official-site.org"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={verified}
                  onChange={(e) => setVerified(e.target.checked)}
                  className="rounded border-slate-300 text-[#048A4B] focus:ring-[#048A4B]"
                />
                <span>Mark as Admin Verified Listing</span>
              </label>

              {addFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold ${
                    addFeedback.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                      : 'bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                  }`}
                >
                  {addFeedback.msg}
                </div>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-sm font-semibold btn-snappy cursor-pointer shadow-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Service to Directory</span>
              </button>
            </form>
          </section>

          <section className="lg:col-span-5 liquid-glass rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Admin Added Listings ({customListings.length})
              </h2>
            </div>

            {customListings.length === 0 ? (
              <div className="p-6 rounded-xl bg-white/60 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                No custom listings added yet. Listings added here or via JSON Import appear immediately for management.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200/70 dark:divide-slate-800 max-h-[520px] overflow-y-auto">
                {customListings.map((item) => (
                  <li key={item.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold">{item.state}</span>
                        <span>·</span>
                        <span>{item.city}</span>
                        <span>·</span>
                        <span className={item.verified ? 'text-[#048A4B] dark:text-emerald-400 font-semibold' : ''}>
                          {item.verified ? 'Verified' : 'Unverified'}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {item.name_en}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomListing(item.id)}
                      aria-label={`Delete ${item.name_en}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/50 btn-snappy cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: IMPORT / EXPORT */}
      {activeTab === 'import' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 liquid-glass rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Bulk JSON Import
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Auto-deduplicates by normalized name + state + zip/phone.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer btn-snappy">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Load .json File</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <form onSubmit={handleImportJson} className="space-y-4">
              <textarea
                rows={11}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='[{"name_en":"Golden Yangon Market","category":"grocery","state":"NY","city":"Queens","zip":"11373","verified":true,"source_url":"https://..."}]'
                className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 font-mono text-xs focus:outline-none focus:border-[#048A4B]"
              />

              {importFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold ${
                    importFeedback.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                      : 'bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                  }`}
                >
                  {importFeedback.msg}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-sm font-semibold btn-snappy cursor-pointer"
                >
                  <FileJson className="h-4 w-4" aria-hidden="true" />
                  <span>Validate &amp; Import JSON</span>
                </button>
                <button
                  type="button"
                  onClick={onExportAllCustom}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-xs font-semibold btn-snappy cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download Custom Additions ({customListings.length})</span>
                </button>
              </div>
            </form>
          </section>

          <section className="lg:col-span-5 liquid-glass rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              AI Data Gathering Prompt
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Copy this schema-locked prompt to research verified state listings with source URLs and zero invented contacts, then paste the output on the left.
            </p>
            <div className="p-3.5 rounded-xl bg-slate-900 text-slate-100 font-mono text-[11px] leading-relaxed">
              {aiDataPrompt}
            </div>
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold btn-snappy cursor-pointer"
            >
              {copiedPrompt ? (
                <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedPrompt ? 'Copied AI Prompt' : 'Copy AI Prompt'}</span>
            </button>
          </section>
        </div>
      )}

      {/* TAB 3: TRAIN AI */}
      {activeTab === 'ai-train' && (
        <div className="space-y-6">
          {/* Top Grid: Gemini Raw Text -> Structured Listing + Synonym Rule Extractor */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-6 liquid-glass rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#048A4B] dark:text-emerald-400">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Gemini AI Data &amp; Synonym Trainer</span>
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Extract &amp; Train from Raw Burmese/English Notes
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Paste any Facebook post, community flyer, or messy note. Gemini extracts structured HostHub listing fields plus smart bilingual search synonyms.
              </p>

              <textarea
                rows={4}
                value={rawExtractText}
                onChange={(e) => setRawExtractText(e.target.value)}
                placeholder="e.g. Shwe Moe Burmese Grocery in Fort Wayne IN sells laphet, pickled tea, ngapi, mohinga paste. Open Tue-Sun 10am-7pm."
                className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
              />

              <button
                type="button"
                disabled={extractLoading}
                onClick={handleGeminiExtract}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold btn-snappy cursor-pointer"
              >
                <Brain className="h-4 w-4" aria-hidden="true" />
                <span>{extractLoading ? 'Extracting with Gemini...' : 'Extract Listing & Train Synonym'}</span>
              </button>

              {extractError && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                  {extractError}
                </div>
              )}

              {extractedResult && (
                <div className="p-4 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 space-y-3 text-xs">
                  <div className="font-bold text-emerald-900 dark:text-emerald-200">
                    Extracted: {String(extractedResult.listing.name_en || '')} ({String(extractedResult.listing.city || '')}, {String(extractedResult.listing.state || '')})
                  </div>
                  <div className="text-slate-700 dark:text-slate-300">
                    Suggested Synonym: <strong>{extractedResult.suggested_synonym.trigger}</strong> →{' '}
                    {extractedResult.suggested_synonym.expandedTerms.join(', ')}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleSaveExtractedListing}
                      className="px-3 py-1.5 rounded-lg bg-[#048A4B] text-white font-semibold cursor-pointer btn-snappy"
                    >
                      Save Listing
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onAddSynonymRule(extractedResult.suggested_synonym);
                        setSandboxQuery(extractedResult.suggested_synonym.trigger);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold cursor-pointer btn-snappy"
                    >
                      Train Synonym Rule
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Search Intelligence Live Sandbox */}
            <section className="lg:col-span-6 liquid-glass rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Live Search Intelligence Sandbox
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Test how your trained synonyms and ranking weights score live directory matches immediately.
              </p>

              <div className="relative">
                <Search
                  className="h-4 w-4 text-[#048A4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={sandboxQuery}
                  onChange={(e) => setSandboxQuery(e.target.value)}
                  placeholder="Test a trained keyword like laphet, green card, nyc..."
                  className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-sm font-medium focus:outline-none focus:border-[#048A4B]"
                />
              </div>

              {sandboxResults.normalizedCityLabel && (
                <p className="text-xs text-[#048A4B] dark:text-emerald-400 font-semibold">
                  Active AI Alias Match: {sandboxResults.normalizedCityLabel}
                </p>
              )}

              <div className="space-y-2">
                {sandboxResults.results.slice(0, 3).map(({ listing, matchScore, weightedScore }) => (
                  <div
                    key={listing.id}
                    className="p-3 rounded-xl bg-white/75 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {listing.name_en}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {listing.city}, {listing.state} · {listing.category}
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0 text-[11px] text-slate-600 dark:text-slate-300">
                      <div>Match: {Math.round(matchScore)}</div>
                      <div>Rank: {Math.round(weightedScore)}</div>
                    </div>
                  </div>
                ))}
                {sandboxResults.results.length === 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No direct matches yet. Add a synonym rule below to teach HostHub what &ldquo;{sandboxQuery}&rdquo; means!
                  </p>
                )}
              </div>
            </section>
          </div>

          {/* Bottom Grid: Synonym Trainer + Ranking Weights */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 liquid-glass rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Custom Search Synonyms &amp; Burmese Aliases ({aiTraining.synonyms.length})
              </h2>

              <form onSubmit={handleSaveSynonymRule} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label htmlFor="syn-trigger" className="block text-xs font-semibold mb-1">
                    Search Trigger *
                  </label>
                  <input
                    id="syn-trigger"
                    type="text"
                    required
                    value={synTrigger}
                    onChange={(e) => setSynTrigger(e.target.value)}
                    placeholder="e.g. shan noodle"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-xs focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label htmlFor="syn-canonical" className="block text-xs font-semibold mb-1">
                    Intent Label
                  </label>
                  <input
                    id="syn-canonical"
                    type="text"
                    value={synCanonical}
                    onChange={(e) => setSynCanonical(e.target.value)}
                    placeholder="e.g. Shan Cuisine"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-xs focus:outline-none focus:border-[#048A4B]"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label htmlFor="syn-terms" className="block text-xs font-semibold mb-1">
                    Expanded Terms *
                  </label>
                  <input
                    id="syn-terms"
                    type="text"
                    required
                    value={synTerms}
                    onChange={(e) => setSynTerms(e.target.value)}
                    placeholder="shan, noodle, ရှမ်းခေါက်ဆွဲ"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-xs focus:outline-none focus:border-[#048A4B]"
                  />
                </div>

                <div className="sm:col-span-12 flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs font-semibold btn-snappy cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Synonym Rule</span>
                  </button>
                  <button
                    type="button"
                    disabled={synAiLoading}
                    onClick={handleGeminiSuggestSynonyms}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 text-xs font-semibold btn-snappy cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{synAiLoading ? 'Thinking...' : 'Auto-Expand with Gemini'}</span>
                  </button>
                  {synAiError && <span className="text-xs text-amber-700 dark:text-amber-300">{synAiError}</span>}
                </div>
              </form>

              <ul className="divide-y divide-slate-200/70 dark:divide-slate-800 pt-2">
                {aiTraining.synonyms.map((rule) => (
                  <li key={rule.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {rule.trigger}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="font-semibold text-[#048A4B] dark:text-emerald-400">
                          {rule.canonical}
                        </span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {rule.expandedTerms.join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleSynonymRule(rule.id)}
                        className={`px-2.5 py-1 rounded-lg font-semibold border btn-snappy cursor-pointer ${
                          rule.enabled
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        {rule.enabled ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete synonym ${rule.trigger}`}
                        onClick={() => onDeleteSynonymRule(rule.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] btn-snappy cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* Ranking Weight Sliders */}
            <section className="lg:col-span-5 liquid-glass rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Search Ranking Weights
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    onSaveAiTraining({
                      ...aiTraining,
                      weights: { ...DEFAULT_RANKING_WEIGHTS },
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              {(
                [
                  { key: 'ratingWeight', label: 'Star Rating Weight', min: 0, max: 30 },
                  { key: 'reviewCountWeight', label: 'Review Volume Weight', min: 0, max: 40 },
                  { key: 'verifiedBonus', label: 'Verified Badge Bonus', min: 0, max: 60 },
                  { key: 'recencyBonus', label: 'Fresh Update Bonus', min: 0, max: 24 },
                ] as const
              ).map(({ key, label, min, max }) => (
                <div key={key}>
                  <div className="flex items-center justify-between text-xs font-semibold mb-1">
                    <span>{label}</span>
                    <span className="font-mono tabular-nums text-[#048A4B] dark:text-emerald-400">
                      {aiTraining.weights[key]}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    value={aiTraining.weights[key]}
                    onChange={(e) =>
                      onSaveAiTraining({
                        ...aiTraining,
                        weights: {
                          ...aiTraining.weights,
                          [key]: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#048A4B] cursor-pointer"
                  />
                </div>
              ))}
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: USERS & ROLES */}
      {activeTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create Admin or Moderator Account */}
          <section className="lg:col-span-4 liquid-glass rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#048A4B] dark:text-emerald-400">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Staff Provisioning</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Create Admin / Moderator
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Issue console-enabled staff accounts. Users can sign in via the top-right Profile icon.
            </p>

            {!isAdmin ? (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                Only accounts with the <strong>Admin</strong> role can create new staff accounts or modify user permissions.
              </div>
            ) : (
              <form onSubmit={handleCreateStaffSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="staff-name" className="block text-xs font-semibold mb-1">
                    Full Name *
                  </label>
                  <input
                    id="staff-name"
                    type="text"
                    required
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    placeholder="e.g. Thura Aung"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>

                <div>
                  <label htmlFor="staff-email" className="block text-xs font-semibold mb-1">
                    Staff Email *
                  </label>
                  <input
                    id="staff-email"
                    type="email"
                    required
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    placeholder="moderator@hosthub.com"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>

                <div>
                  <label htmlFor="staff-password" className="block text-xs font-semibold mb-1">
                    Temporary Password (min 6 chars) *
                  </label>
                  <input
                    id="staff-password"
                    type="password"
                    required
                    minLength={6}
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#048A4B]"
                  />
                </div>

                <div>
                  <label htmlFor="staff-role" className="block text-xs font-semibold mb-1">
                    Assigned Role *
                  </label>
                  <select
                    id="staff-role"
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as 'admin' | 'moderator')}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold focus:outline-none focus:border-[#048A4B]"
                  >
                    <option value="moderator">Moderator (Data &amp; Queue Ops)</option>
                    <option value="admin">Admin (Full Console + User Roles)</option>
                  </select>
                </div>

                {staffFeedback && (
                  <div
                    className={`p-3 rounded-xl text-xs font-semibold space-y-2 ${
                      staffFeedback.ok
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                    }`}
                  >
                    <p>{staffFeedback.msg}</p>
                    {staffFeedback.ok && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <a
                          href="#/admin"
                          data-testid="staff-created-admin-link"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#048A4B] hover:bg-[#036E3C] text-white text-[11px] font-semibold btn-snappy"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Admin Console</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyAdminConsoleLink('staff-feedback')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white/80 dark:bg-slate-900/80 text-emerald-900 dark:text-emerald-200 hover:bg-white text-[11px] font-semibold btn-snappy cursor-pointer"
                        >
                          {copiedLinkUid === 'staff-feedback' ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {copiedLinkUid === 'staff-feedback' ? 'Link Copied' : 'Copy Console Link'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 btn-snappy cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Create Staff Account</span>
                </button>
              </form>
            )}
          </section>

          {/* User Account Directory Table */}
          <section className="lg:col-span-8 liquid-glass rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  User Account Table ({usersList.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage registered members, moderators, and admins.
                </p>
              </div>
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email, or role..."
                aria-label="Filter user accounts"
                className="h-9 w-full sm:w-64 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-[#048A4B]"
              />
            </div>

            <div className="overflow-x-auto">
              <table data-testid="admin-users-table" className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3 font-semibold">User</th>
                    <th className="py-2.5 px-3 font-semibold">Provider</th>
                    <th className="py-2.5 px-3 font-semibold">Role</th>
                    <th className="py-2.5 px-3 font-semibold">Created</th>
                    <th className="py-2.5 pl-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {filteredUsers.map((account) => {
                    const isSelf = account.uid === currentUser.uid;
                    const isLockedMaster = Boolean(account.isMasterAdmin);
                    return (
                      <tr key={account.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2.5 min-w-[180px]">
                            <UserAvatar
                              name={account.displayName}
                              photoURL={account.photoURL}
                              sizeClass="h-8 w-8"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white truncate">
                                {account.displayName}
                                {isSelf && (
                                  <span className="ml-1.5 text-[11px] font-semibold text-[#048A4B] dark:text-emerald-400">
                                    (You)
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {account.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 capitalize text-slate-600 dark:text-slate-300">
                          {account.provider}
                        </td>
                        <td className="py-3 px-3">
                          {isLockedMaster ? (
                            <span className="inline-flex items-center gap-1 font-bold text-[#048A4B] dark:text-emerald-400 whitespace-nowrap">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              Master Admin
                            </span>
                          ) : isAdmin ? (
                            <select
                              aria-label={`Role for ${account.email}`}
                              value={account.role}
                              onChange={(e) =>
                                onUpdateUserRole(account.uid, e.target.value as UserRole)
                              }
                              className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
                            >
                              <option value="user">user</option>
                              <option value="moderator">moderator</option>
                              <option value="admin">admin</option>
                            </select>
                          ) : (
                            <span className="font-semibold capitalize">{account.role}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {new Date(account.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {(account.role === 'admin' || account.role === 'moderator') && (
                              <>
                                <a
                                  href="#/admin"
                                  data-testid={`user-admin-link-${account.uid}`}
                                  title="Admin Console link"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[#048A4B] dark:text-emerald-400 hover:bg-[#048A4B] hover:text-white text-[11px] font-semibold btn-snappy whitespace-nowrap"
                                >
                                  <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                                  <span>Console</span>
                                </a>
                                <button
                                  type="button"
                                  aria-label={`Copy Admin Console link for ${account.email}`}
                                  title="Copy Admin Console URL"
                                  onClick={() => handleCopyAdminConsoleLink(account.uid)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#048A4B] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 btn-snappy cursor-pointer"
                                >
                                  {copiedLinkUid === account.uid ? (
                                    <Check className="h-3.5 w-3.5 text-[#048A4B]" aria-hidden="true" />
                                  ) : (
                                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </button>
                              </>
                            )}
                            {isAdmin && !isLockedMaster && !isSelf ? (
                              <button
                                type="button"
                                aria-label={`Remove ${account.email}`}
                                onClick={() => onDeleteUserAccount(account.uid)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40 btn-snappy cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            ) : (
                              account.role === 'user' && (
                                <span className="text-[11px] text-slate-400">—</span>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: COMMUNITY QUEUE */}
      {activeTab === 'moderation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <section className="liquid-glass rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Suggested Edits Queue ({suggestedEdits.length})
            </h2>
            {suggestedEdits.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No edit suggestions submitted yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {suggestedEdits.map((edit) => (
                  <li key={edit.id} className="py-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {edit.listing_name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEditStatus(edit.id, edit.status === 'applied' ? 'pending' : 'applied')
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border btn-snappy cursor-pointer ${
                          edit.status === 'applied'
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                            : 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>{edit.status === 'applied' ? 'Applied' : 'Mark Applied'}</span>
                      </button>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      Field <strong>{edit.field}</strong> → {edit.suggested_value}
                    </p>
                    {edit.reason && (
                      <p className="text-slate-500 dark:text-slate-400">{edit.reason}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="liquid-glass rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              State Expansion Requests ({stateRequests.length})
            </h2>
            {stateRequests.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No coming-soon state requests logged yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {stateRequests.map((req) => (
                  <li key={req.id} className="py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between font-bold text-sm text-slate-900 dark:text-white">
                      <span>
                        {req.state_name} ({req.state_code})
                      </span>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {new Date(req.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    {req.city && <p className="text-slate-600 dark:text-slate-300">City: {req.city}</p>}
                    {req.categories.length > 0 && (
                      <p className="text-slate-500 dark:text-slate-400">
                        Categories: {req.categories.join(' · ')}
                      </p>
                    )}
                    {req.note && <p className="text-slate-600 dark:text-slate-300">{req.note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
