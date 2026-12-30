import { ArrowRight, Mic, MicOff, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { UI_COPY } from '../i18n/translations';
import type { CountryOption, UiLanguage } from '../types/search';
import { CountrySelector } from './CountrySelector';

interface SpeechRecognitionAlternative {
  transcript: string;
}
interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}
interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SearchBarProps {
  query: string;
  country: CountryOption;
  uiLanguage: UiLanguage;
  onQueryChange: (val: string) => void;
  onCountryChange: (country: CountryOption) => void;
  onSubmit: (queryToRun?: string) => void;
  compact?: boolean;
  isLoading?: boolean;
  autoFocus?: boolean;
}

export function SearchBar({
  query,
  country,
  uiLanguage,
  onQueryChange,
  onCountryChange,
  onSubmit,
  compact = false,
  isLoading = false,
  autoFocus = false,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const t = UI_COPY[uiLanguage];
  const prompts = t.typewriterPrompts;

  const [promptIndex, setPromptIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);

  useEffect(() => {
    setPromptIndex(0);
    setCharCount(0);
    setIsDeleting(false);
  }, [uiLanguage]);

  useEffect(() => {
    if (compact || query.length > 0) return;

    const currentPhrase = prompts[promptIndex % prompts.length] ?? '';
    let delayMs = isDeleting ? 28 : 52;

    if (!isDeleting && charCount >= currentPhrase.length) {
      delayMs = 1500;
    } else if (isDeleting && charCount <= 0) {
      delayMs = 260;
    }

    const timer = window.setTimeout(() => {
      if (!isDeleting) {
        if (charCount < currentPhrase.length) {
          setCharCount((c) => c + 1);
        } else {
          setIsDeleting(true);
        }
      } else if (charCount > 0) {
        setCharCount((c) => c - 1);
      } else {
        setIsDeleting(false);
        setPromptIndex((idx) => (idx + 1) % prompts.length);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [compact, query, prompts, promptIndex, charCount, isDeleting]);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
    return () => {
      recognitionRef.current?.stop();
    };
  }, [autoFocus]);

  const currentPhrase = prompts[promptIndex % prompts.length] ?? '';
  const typedText = currentPhrase.slice(0, charCount);
  const dynamicPlaceholder = compact
    ? t.searchPlaceholderCompact
    : `${typedText}${isInputFocused ? '' : '|'}`;

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      inputRef.current?.focus();
      return;
    }
    onSubmit(query);
  };

  const handleClear = () => {
    onQueryChange('');
    inputRef.current?.focus();
  };

  const handleVoiceToggle = () => {
    setVoiceNote(null);

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNote(
        uiLanguage === 'mm'
          ? 'ဤဘရောက်ဇာတွင် အသံဖြင့် ရှာဖွေမှု မရနိုင်ပါ။ စာရိုက်၍ ရှာဖွေပါ။'
          : 'Voice input is unavailable in this browser. Please type your query.',
      );
      setTimeout(() => setVoiceNote(null), 3200);
      return;
    }

    try {
      const rec = new SpeechRec();
      recognitionRef.current = rec;
      rec.lang = uiLanguage === 'mm' ? 'my-MM' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) {
          onQueryChange(spoken);
          onSubmit(spoken);
        }
      };
      rec.onerror = () => {
        setIsListening(false);
      };
      rec.onend = () => {
        setIsListening(false);
      };
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setVoiceNote('Could not start microphone.');
      setTimeout(() => setVoiceNote(null), 3000);
    }
  };

  return (
    <div className="w-full">
      <form
        onSubmit={handleFormSubmit}
        role="search"
        aria-label="Search Myanmar diaspora services"
        className={`group relative flex items-center w-full bg-white/95 dark:bg-[#111824]/95 backdrop-blur-md border transition-all duration-200 ${
          compact
            ? 'rounded-xl px-3 py-1 gap-1.5 border-slate-200/90 dark:border-slate-800 shadow-xs focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-500/10'
            : 'rounded-2xl px-4 py-2 gap-2 border-slate-200/90 dark:border-slate-700/80 shadow-[0_12px_36px_-12px_rgba(15,118,110,0.16)] hover:shadow-[0_16px_42px_-12px_rgba(15,118,110,0.22)] focus-within:border-teal-500 dark:focus-within:border-teal-400 focus-within:ring-4 focus-within:ring-teal-500/15'
        }`}
      >
        <Search
          className={`shrink-0 text-teal-600 dark:text-teal-400 ${
            compact ? 'w-4 h-4' : 'w-5 h-5'
          }`}
          aria-hidden="true"
        />

        <input
          ref={inputRef}
          type="search"
          data-testid="search-input"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onFocus={() => setIsInputFocused(true)}
          onBlur={() => setIsInputFocused(false)}
          placeholder={dynamicPlaceholder}
          aria-label={t.searchPlaceholderCompact}
          className={`w-full min-w-0 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none leading-relaxed myanmar-text ${
            compact ? 'text-sm py-1.5' : 'text-[15px] sm:text-base py-2.5'
          }`}
        />

        {query && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search query"
            data-testid="clear-search-btn"
            className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={handleVoiceToggle}
          aria-label={isListening ? 'Stop voice input' : 'Voice search'}
          title={isListening ? 'Listening… click to stop' : 'Voice search'}
          className={`shrink-0 p-2 rounded-xl transition-all cursor-pointer ${
            isListening
              ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 ring-2 ring-red-500/20'
              : 'text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-teal-50/70 dark:hover:bg-teal-950/50'
          }`}
        >
          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <div
          className="h-5 w-px bg-slate-200 dark:bg-slate-700/80 shrink-0"
          aria-hidden="true"
        />

        <CountrySelector value={country} onChange={onCountryChange} compact={compact} />

        <button
          type="submit"
          disabled={isLoading}
          data-testid="search-submit-btn"
          aria-label={t.searchBtn}
          className={`shrink-0 inline-flex items-center justify-center gap-1.5 font-semibold text-white bg-gradient-to-r from-teal-600 via-emerald-600 to-teal-700 hover:from-teal-500 hover:via-emerald-500 hover:to-teal-600 shadow-sm shadow-teal-600/25 hover:shadow-md hover:shadow-teal-600/30 active:scale-[0.98] disabled:opacity-60 transition-all duration-150 cursor-pointer whitespace-nowrap myanmar-text ${
            compact
              ? 'h-9 px-3.5 rounded-lg text-xs'
              : 'h-10 px-4 sm:px-5 rounded-xl text-sm'
          }`}
        >
          <span className="hidden sm:inline">{isLoading ? t.searchingBtn : t.searchBtn}</span>
          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </form>

      {voiceNote && (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 px-2 myanmar-text">
          {voiceNote}
        </p>
      )}
    </div>
  );
}
