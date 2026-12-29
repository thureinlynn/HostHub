import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  ExternalLink,
  Phone,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { getCategoryMeta } from '../data/categories';
import { getCategoryTheme } from '../data/categoryThemes';
import type { LanguageCode } from '../data/i18n';
import { buildDetailHash } from '../routing/hashRouter';
import type { Listing } from '../types/listing';
import type { RagTurnMessage } from '../types/rag';

const MASCOT_IMAGE_URL = '/assets/aistudio/Gemini_Generated_Image_6ee166e87bed247a_44e03d91.png';

interface AiSearchPanelProps {
  open: boolean;
  turns: RagTurnMessage[];
  loading: boolean;
  error: string;
  language: LanguageCode;
  listingsBySlug: Map<string, Listing>;
  retrievedCount: number;
  totalIndexedCount: number;
  onToggle: () => void;
  onAskFollowUp: (question: string) => void;
  onNavigate: (hash: string) => void;
  onReset: () => void;
  onClose: () => void;
}

const STARTER_PROMPTS: Array<{ en: string; mm: string }> = [
  {
    en: 'Where can I get mohinga in Queens?',
    mm: 'Queens မှာ မုန့်ဟင်းခါး ဘယ်ဆိုင်မှာ ရနိုင်မလဲ?',
  },
  {
    en: 'TPS immigration lawyer in NYC',
    mm: 'NYC မှာ မြန်မာ TPS ရှေ့နေ ရှာပေးပါ',
  },
  {
    en: 'Burmese doctor near Elmhurst',
    mm: 'Elmhurst နားက မြန်မာဆရာဝန် ဘယ်သူရှိလဲ?',
  },
  {
    en: 'How do I add my business page?',
    mm: 'ကိုယ့်လုပ်ငန်းစာမျက်နှာ ဘယ်လိုထည့်ရမလဲ?',
  },
];

const ROUTE_CTA_LABELS: Record<
  NonNullable<RagTurnMessage['suggestedRoute']>,
  { en: string; mm: string; hash: string }
> = {
  pages: {
    en: 'Open Business Pages',
    mm: 'လုပ်ငန်းစာမျက်နှာများသို့ သွားမည်',
    hash: '#/pages',
  },
  groups: {
    en: 'Open Community Groups',
    mm: 'ကွန်မြူနတီ ဂရုများသို့ သွားမည်',
    hash: '#/groups',
  },
  saved: {
    en: 'Open Saved Favorites',
    mm: 'သိမ်းဆည်းထားသော စာရင်းသို့',
    hash: '#/saved',
  },
  settings: {
    en: 'Open Settings',
    mm: 'ဆက်တင်များသို့',
    hash: '#/settings',
  },
  profile: {
    en: 'Open Your Profile',
    mm: 'ပရိုဖိုင်သို့',
    hash: '#/profile',
  },
};

export function AiSearchPanel({
  open,
  turns,
  loading,
  error,
  language,
  listingsBySlug,
  retrievedCount,
  totalIndexedCount,
  onToggle,
  onAskFollowUp,
  onNavigate,
  onReset,
  onClose,
}: AiSearchPanelProps) {
  const [followUpInput, setFollowUpInput] = useState('');
  const threadRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isMm = language === 'mm';

  useEffect(() => {
    if (!open) return;
    const el = threadRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [turns, loading, open]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = followUpInput.trim();
    if (!trimmed || loading) return;
    setFollowUpInput('');
    onAskFollowUp(trimmed);
  };

  return (
    <>
      {/* Lower-right Corner Floating AI Chat Window */}
      {open && (
        <section
          data-testid="ai-search-panel"
          role="dialog"
          aria-label="HostHub AI Assistant"
          className="fixed right-3 left-3 sm:left-auto sm:right-6 bottom-20 md:bottom-24 z-50 w-auto sm:w-[395px] md:w-[415px] h-[min(540px,calc(100dvh-7rem))] max-h-[calc(100dvh-6.5rem)] flex flex-col rounded-2xl border border-emerald-200/90 dark:border-emerald-800/75 bg-white dark:bg-slate-900 shadow-[0_22px_54px_-14px_rgba(15,23,42,0.34)] overflow-hidden animate-snappy-enter"
        >
          {/* Header Bar */}
          <div className="shrink-0 px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-emerald-50/90 via-white to-amber-50/50 dark:from-emerald-950/45 dark:via-slate-900 dark:to-slate-900 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-full bg-white border border-emerald-200 dark:border-emerald-700/80 flex items-center justify-center p-0.5 shadow-2xs shrink-0 overflow-hidden">
                <img
                  src={MASCOT_IMAGE_URL}
                  alt="HostHub AI mascot"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                  {isMm ? 'HostHub AI လက်ထောက်' : 'HostHub AI Assistant'}
                </h2>
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#048A4B] dark:text-emerald-400">
                  <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    RAG · {retrievedCount > 0 ? `${retrievedCount} matched` : `${totalIndexedCount} indexed`}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {(turns.length > 0 || error) && (
                <button
                  type="button"
                  data-testid="ai-bot-reset"
                  onClick={onReset}
                  aria-label={isMm ? 'စကားဝိုင်းအသစ် စမည်' : 'Start new chat'}
                  title={isMm ? 'စကားဝိုင်းအသစ် စမည်' : 'New chat'}
                  className="p-1.5 rounded-xl text-slate-500 hover:text-[#048A4B] dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 btn-snappy cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close HostHub AI chat"
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 btn-snappy cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Conversation Thread */}
          <div
            ref={threadRef}
            className="flex-1 min-h-0 p-3.5 space-y-3 overflow-y-auto"
          >
            {turns.length === 0 && !loading && !error && (
              <div data-testid="ai-bot-welcome" className="space-y-3">
                <div className="flex items-start gap-2.5 rounded-2xl bg-slate-50/95 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/80 p-3.5">
                  <div className="h-10 w-10 rounded-full bg-white border border-emerald-200/80 p-0.5 shrink-0 overflow-hidden">
                    <img
                      src={MASCOT_IMAGE_URL}
                      alt=""
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed">
                    <p className="font-bold text-slate-900 dark:text-white mb-1">
                      {isMm ? 'မင်္ဂလာပါ! HostHub AI မှ ကြိုဆိုပါတယ်' : 'Hi there! I’m HostHub AI.'}
                    </p>
                    <p>
                      {isMm
                        ? 'အမေရိကန်တစ်ဝှမ်းရှိ မြန်မာစားသောက်ဆိုင်များ၊ ဆရာဝန်များ၊ ရှေ့နေများ၊ ဘုန်းကြီးကျောင်းများနှင့် HostHub အသုံးပြုပုံများကို မေးမြန်းနိုင်ပါတယ်။'
                        : 'Ask me about Burmese restaurants, doctors, immigration lawyers, monasteries, groups, or how HostHub works.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="px-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {isMm ? 'စတင်မေးမြန်းကြည့်ရန်' : 'Try asking'}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {STARTER_PROMPTS.map((item) => {
                      const label = isMm ? item.mm : item.en;
                      return (
                        <button
                          key={item.en}
                          type="button"
                          onClick={() => onAskFollowUp(label)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/70 hover:border-[#048A4B] hover:bg-emerald-50/60 dark:hover:bg-emerald-950/35 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#048A4B] dark:hover:text-emerald-300 flex items-center justify-between gap-2 text-left btn-snappy cursor-pointer"
                        >
                          <span className="truncate">{label}</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-65" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {turns.map((turn, idx) => {
              const isLatestAssistant =
                turn.role === 'assistant' && idx === turns.length - 1;

              if (turn.role === 'user') {
                return (
                  <div key={`u-${idx}`} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#048A4B] text-white px-3.5 py-2 text-xs sm:text-[13px] font-medium shadow-2xs">
                      {turn.content}
                    </div>
                  </div>
                );
              }

              const matchedListings = (turn.recommendedSlugs ?? [])
                .map((slug) => listingsBySlug.get(slug))
                .filter((item): item is Listing => Boolean(item));

              const routeCta = turn.suggestedRoute ? ROUTE_CTA_LABELS[turn.suggestedRoute] : null;

              return (
                <div key={`a-${idx}`} className="space-y-2.5">
                  <div className="rounded-2xl rounded-tl-sm bg-slate-50/90 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/80 px-3.5 py-3 text-xs sm:text-[13px] text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                    {turn.content}
                  </div>

                  {matchedListings.length > 0 && (
                    <div
                      data-testid="ai-recommended-cards"
                      className="grid grid-cols-1 gap-2"
                    >
                      {matchedListings.map((item) => {
                        const theme = getCategoryTheme(item.category);
                        const catMeta = getCategoryMeta(item.category);
                        const Icon = theme.icon;
                        const href = buildDetailHash(item.slug);
                        return (
                          <a
                            key={item.id}
                            href={href}
                            onClick={(e) => {
                              e.preventDefault();
                              onClose();
                              onNavigate(href);
                            }}
                            className={`group rounded-xl border p-2.5 flex flex-col justify-between gap-1.5 transition-all hover:-translate-y-0.5 ${theme.cardSurface}`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className={`inline-flex items-center gap-1 font-semibold truncate ${theme.kickerText}`}>
                                  <Icon className={`h-3.5 w-3.5 shrink-0 ${theme.iconColor}`} aria-hidden="true" />
                                  <span className="truncate">
                                    {isMm ? (catMeta?.name_mm ?? item.category) : (catMeta?.short_en ?? item.category)}
                                  </span>
                                </span>
                                {item.avg_rating > 0 && (
                                  <span className="inline-flex items-center gap-0.5 font-semibold text-slate-700 dark:text-slate-200 shrink-0 tabular-nums">
                                    <Star className="h-3 w-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                                    {item.avg_rating.toFixed(1)}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 font-display text-[13px] font-bold text-slate-900 dark:text-white group-hover:text-[#048A4B] dark:group-hover:text-emerald-400 truncate">
                                {isMm && item.name_mm ? item.name_mm : item.name_en}
                              </p>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                                {item.address || `${item.city}, ${item.state}`}
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400">
                              <div className="flex items-center gap-2 min-w-0 truncate">
                                {item.phone ? (
                                  <span className="inline-flex items-center gap-1 truncate">
                                    <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{item.phone}</span>
                                  </span>
                                ) : item.hours ? (
                                  <span className="inline-flex items-center gap-1 truncate">
                                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{item.hours}</span>
                                  </span>
                                ) : (
                                  <span>
                                    {item.city}, {item.state}
                                  </span>
                                )}
                              </div>
                              <span className={`inline-flex items-center gap-0.5 font-semibold shrink-0 ${theme.kickerText}`}>
                                <span>{isMm ? 'ကြည့်မည်' : 'Open'}</span>
                                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                              </span>
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {(routeCta || (isLatestAssistant && !loading && (turn.followUpQuestions ?? []).length > 0)) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {routeCta && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigate(routeCta.hash);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-[11px] font-semibold btn-snappy cursor-pointer"
                        >
                          <span>{isMm ? routeCta.mm : routeCta.en}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}

                      {isLatestAssistant &&
                        !loading &&
                        (turn.followUpQuestions ?? []).map((fq) => (
                          <button
                            key={fq}
                            type="button"
                            onClick={() => onAskFollowUp(fq)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#048A4B] hover:text-[#048A4B] dark:hover:text-emerald-400 text-[11px] font-medium text-slate-700 dark:text-slate-200 btn-snappy cursor-pointer text-left"
                          >
                            {fq}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div
                data-testid="ai-search-loading"
                className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200"
              >
                <div className="h-4 w-4 rounded-full border-2 border-[#048A4B]/30 border-t-[#048A4B] animate-spin shrink-0" />
                <span>
                  {isMm
                    ? 'HostHub ဝန်ဆောင်မှုများကို AI ဖြင့် ရှာဖွေနေသည်...'
                    : 'Searching HostHub directory & guides...'}
                </span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-200"
              >
                {error}
              </div>
            )}
          </div>

          {/* Bottom Message Input */}
          <form
            onSubmit={handleFollowUpSubmit}
            className="shrink-0 p-2.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/95 flex items-center gap-2"
          >
            <label htmlFor="ai-followup-input" className="sr-only">
              Ask HostHub AI a question
            </label>
            <input
              ref={inputRef}
              id="ai-followup-input"
              type="text"
              value={followUpInput}
              onChange={(e) => setFollowUpInput(e.target.value)}
              disabled={loading}
              placeholder={
                isMm
                  ? 'မေးခွန်းတစ်ခုခု မေးမြန်းပါ...'
                  : 'Ask about places, hours, or HostHub...'
              }
              className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#048A4B]"
            />
            <button
              type="submit"
              disabled={loading || !followUpInput.trim()}
              aria-label={isMm ? 'ပို့မည်' : 'Send message'}
              className="h-10 w-10 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] disabled:opacity-45 text-white inline-flex items-center justify-center btn-snappy cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* Lower-Right Corner Mascot Launcher Button */}
      <button
        type="button"
        data-testid="ai-bot-launcher"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={
          open
            ? isMm
              ? 'HostHub AI ချတ်ပိတ်ရန်'
              : 'Close HostHub AI chat'
            : isMm
              ? 'HostHub AI ချတ်ဖွင့်ရန်'
              : 'Open HostHub AI Assistant'
        }
        className={`fixed right-4 bottom-20 md:right-6 md:bottom-6 z-40 h-14 w-14 sm:h-16 sm:w-16 rounded-full shadow-[0_12px_30px_-6px_rgba(4,138,75,0.45)] transition-transform duration-200 hover:scale-105 active:scale-95 items-center justify-center cursor-pointer ${
          open
            ? 'hidden sm:flex bg-[#048A4B] hover:bg-[#036E3C] text-white border-2 border-emerald-300/60'
            : 'flex bg-white border-2 border-[#048A4B]/80 p-0.5'
        }`}
      >
        {open ? (
          <X className="h-6 w-6" aria-hidden="true" />
        ) : (
          <>
            <img
              src={MASCOT_IMAGE_URL}
              alt="HostHub AI mascot"
              className="h-full w-full rounded-full object-contain"
            />
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 px-1.5 py-0.5 rounded-md bg-[#048A4B] text-[9px] font-extrabold tracking-tight text-white shadow-sm border border-white"
            >
              AI
            </span>
          </>
        )}
      </button>
    </>
  );
}
