import { ExternalLink, RefreshCw, Sparkles } from 'lucide-react';
import type { AISummaryResponse, SearchResult, SummaryLanguage } from '../types/search';

interface AISummaryPanelProps {
  summaryData: AISummaryResponse | null;
  isLoading: boolean;
  error: string | null;
  language: SummaryLanguage;
  results: SearchResult[];
  onToggleLanguage: (lang: SummaryLanguage) => void;
  onRetry: () => void;
  onCiteClick: (position: number) => void;
}

function renderInlineTokens(
  line: string,
  results: SearchResult[],
  onCiteClick: (position: number) => void,
) {
  const tokens = line.split(/(\*\*[^*]+\*\*|\[\d+(?:\s*,\s*\d+)*\])/g);
  return tokens.map((part, idx) => {
    const citeGroupMatch = part.match(/^\[(\d+(?:\s*,\s*\d+)*)\]$/);
    if (citeGroupMatch) {
      const nums = citeGroupMatch[1]
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n));
      const validButtons = nums
        .map((pos) => results.find((r) => r.position === pos))
        .filter((r): r is SearchResult => Boolean(r));
      if (validButtons.length > 0) {
        return (
          <span key={idx} className="inline-flex items-center gap-0.5 mx-0.5 align-baseline">
            {validButtons.map((target) => (
              <button
                key={target.position}
                type="button"
                onClick={() => onCiteClick(target.position)}
                title={`Jump to source [${target.position}]: ${target.title}`}
                className="inline-flex items-center justify-center px-1.5 py-0.5 text-[11px] font-semibold font-mono-code rounded bg-teal-50 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900 transition-colors cursor-pointer"
              >
                {target.position}
              </button>
            ))}
          </span>
        );
      }
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    return <span key={idx}>{part}</span>;
  });
}

function renderSummaryContent(
  text: string,
  results: SearchResult[],
  onCiteClick: (position: number) => void,
) {
  const lines = text
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l, index) => {
      if (index !== 0) return true;
      return !/^(\*\*)?ai quick summary(\s*\([^)]*\))?:?(\*\*)?$/i.test(l.trim());
    });
  return (
    <div className="space-y-2.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        const bulletMatch = trimmed.match(/^([*\-•])\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-2 w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-teal-400 shrink-0"
              />
              <span className="flex-1">
                {renderInlineTokens(bulletMatch[2], results, onCiteClick)}
              </span>
            </div>
          );
        }
        return (
          <p key={i}>{renderInlineTokens(trimmed, results, onCiteClick)}</p>
        );
      })}
    </div>
  );
}

export function AISummaryPanel({
  summaryData,
  isLoading,
  error,
  language,
  results,
  onToggleLanguage,
  onRetry,
  onCiteClick,
}: AISummaryPanelProps) {
  const citedResults =
    summaryData && summaryData.citedPositions.length > 0
      ? results.filter((r) => summaryData.citedPositions.includes(r.position))
      : results.slice(0, 3);

  return (
    <aside
      aria-label="AI Quick Summary"
      data-testid="ai-summary-panel"
      className="rounded-xl bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
          <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            AI Quick Summary (Gemini)
          </h2>
        </div>

        <div
          role="group"
          aria-label="Summary language"
          className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 shrink-0"
        >
          <button
            type="button"
            onClick={() => onToggleLanguage('en')}
            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer leading-none ${
              language === 'en'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onToggleLanguage('mm')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer leading-relaxed ${
              language === 'mm'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            မြန်မာ
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2.5 animate-pulse" aria-busy="true" aria-label="Generating summary">
          <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-11/12" />
          <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-full" />
          <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
          <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
        </div>
      ) : error ? (
        <div className="space-y-3">
          <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
            {error}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try summary again
          </button>
        </div>
      ) : summaryData?.summary ? (
        <div className="space-y-4">
          <div className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed myanmar-text">
            {renderSummaryContent(summaryData.summary, results, onCiteClick)}
          </div>

          {citedResults.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                Cited sources
              </p>
              <ul className="space-y-1.5">
                {citedResults.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onCiteClick(item.position)}
                      className="text-left text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 truncate cursor-pointer"
                    >
                      <span className="font-mono-code text-teal-700 dark:text-teal-400 mr-1.5">
                        [{item.position}]
                      </span>
                      {item.domain}
                    </button>
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${item.domain} in new tab`}
                      className="text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Run a search to synthesize Myanmar-relevant results with inline citations.
        </p>
      )}
    </aside>
  );
}
