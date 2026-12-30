import { ExternalLink } from 'lucide-react';
import type { SearchResult } from '../types/search';
import { splitHighlightSegments } from '../utils/myanmarFilter';

interface ResultCardProps {
  result: SearchResult;
  highlightQuery: string;
  isHighlighted?: boolean;
}

function getMonogramColors(domain: string): { bg: string; fg: string; letter: string } {
  const palette = [
    { bg: 'bg-teal-50 dark:bg-teal-950/70', fg: 'text-teal-700 dark:text-teal-300' },
    { bg: 'bg-sky-50 dark:bg-sky-950/70', fg: 'text-sky-700 dark:text-sky-300' },
    { bg: 'bg-amber-50 dark:bg-amber-950/70', fg: 'text-amber-700 dark:text-amber-300' },
    { bg: 'bg-indigo-50 dark:bg-indigo-950/70', fg: 'text-indigo-700 dark:text-indigo-300' },
  ];
  let hash = 0;
  for (let i = 0; i < domain.length; i += 1) {
    hash = (hash * 31 + domain.charCodeAt(i)) % 997;
  }
  const color = palette[hash % palette.length];
  const letter = (domain.replace(/^www\./i, '').charAt(0) || 'H').toUpperCase();
  return { ...color, letter };
}

export function ResultCard({ result, highlightQuery, isHighlighted = false }: ResultCardProps) {
  const monogram = getMonogramColors(result.domain);
  const segments = splitHighlightSegments(result.snippet, highlightQuery);

  return (
    <article
      id={`result-card-${result.position}`}
      data-testid={`result-card-${result.position}`}
      className={`group rounded-xl bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 p-5 transition-colors hover:border-slate-300 dark:hover:border-slate-700 ${
        isHighlighted ? 'citation-highlight' : ''
      }`}
    >
      {/* Top Source Row: Monogram Favicon + Domain + Breadcrumb + Quiet Inline Relevance Label */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className={`w-7 h-7 rounded-lg inline-flex items-center justify-center text-xs font-bold shrink-0 ${monogram.bg} ${monogram.fg}`}
          >
            {monogram.letter}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                {result.domain}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="font-mono-code text-[11px] text-slate-500 dark:text-slate-400">
                [{result.position}]
              </span>
            </div>
            <p className="font-mono-code text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[42ch] sm:max-w-[58ch]">
              {result.breadcrumbUrl}
            </p>
          </div>
        </div>

        {/* Zero-pill inline metadata with subtle dot separators */}
        <div className="flex items-center gap-1.5 text-xs text-teal-700 dark:text-teal-400 font-medium shrink-0">
          <span>{result.myanmarRelevance}</span>
          {result.sourceEngine && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400 font-normal">
                {result.sourceEngine}
              </span>
            </>
          )}
          {result.date && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400 font-normal tabular-nums">
                {result.date}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Clickable Title */}
      <h2 className="text-[17px] sm:text-lg font-semibold leading-snug tracking-tight mb-2 myanmar-text">
        <a
          href={result.link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline text-slate-900 dark:text-slate-100 hover:text-teal-700 dark:hover:text-teal-400 group-hover:underline decoration-teal-600/50 underline-offset-4 transition-colors"
        >
          <span>{result.title}</span>
          <ExternalLink
            className="inline w-3.5 h-3.5 ml-1.5 -mt-0.5 text-slate-400 dark:text-slate-500 opacity-70 group-hover:opacity-100"
            aria-hidden="true"
          />
        </a>
      </h2>

      {/* Highlighted Snippet */}
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed myanmar-text">
        {segments.map((seg, index) =>
          seg.highlight ? (
            <mark
              key={index}
              className="bg-teal-50 dark:bg-teal-950/70 text-teal-900 dark:text-teal-200 font-medium rounded-xs px-0.5"
            >
              {seg.text}
            </mark>
          ) : (
            <span key={index}>{seg.text}</span>
          ),
        )}
      </p>
    </article>
  );
}
