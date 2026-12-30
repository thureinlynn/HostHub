import { ArrowRight, Mic, MicOff, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CountryOption } from '../types/search';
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

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
    return () => {
      recognitionRef.current?.stop();
    };
  }, [autoFocus]);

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
      setVoiceNote('Voice input is unavailable in this browser. Please type your query.');
      setTimeout(() => setVoiceNote(null), 3200);
      return;
    }

    try {
      const rec = new SpeechRec();
      recognitionRef.current = rec;
      rec.lang = 'en-US';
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
        className={`group flex items-center w-full bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 transition-shadow focus-within:border-teal-600 dark:focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-600/10 ${
          compact
            ? 'rounded-xl px-3 py-1 gap-1.5 shadow-xs'
            : 'rounded-2xl px-4 py-2 gap-2 shadow-sm hover:shadow-md'
        }`}
      >
        <Search
          className={`shrink-0 text-slate-400 dark:text-slate-500 ${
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
          placeholder={
            compact
              ? 'Search Myanmar services...'
              : 'Search lawyers, doctors, housing, or မြန်မာ...'
          }
          className={`w-full min-w-0 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none leading-relaxed ${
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
          className={`shrink-0 p-1.5 rounded-lg transition-colors cursor-pointer ${
            isListening
              ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400'
              : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <div
          className="h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0"
          aria-hidden="true"
        />

        <CountrySelector value={country} onChange={onCountryChange} compact={compact} />

        <button
          type="submit"
          disabled={isLoading}
          data-testid="search-submit-btn"
          aria-label="Search"
          className={`shrink-0 inline-flex items-center justify-center gap-1.5 font-medium text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap ${
            compact
              ? 'h-9 px-3 rounded-lg text-xs'
              : 'h-10 px-4 rounded-xl text-sm'
          }`}
        >
          <span className="hidden sm:inline">{isLoading ? 'Searching' : 'Search'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      {voiceNote && (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 px-2">
          {voiceNote}
        </p>
      )}
    </div>
  );
}
