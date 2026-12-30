import { ChevronDown, Globe } from 'lucide-react';
import type { CountryOption } from '../types/search';
import { COUNTRY_OPTIONS } from '../utils/myanmarFilter';

interface CountrySelectorProps {
  value: CountryOption;
  onChange: (country: CountryOption) => void;
  compact?: boolean;
}

export function CountrySelector({ value, onChange, compact = false }: CountrySelectorProps) {
  return (
    <div className="relative inline-flex items-center shrink-0">
      <Globe
        className={`pointer-events-none absolute left-2.5 text-slate-500 dark:text-slate-400 ${
          compact ? 'w-3.5 h-3.5' : 'w-4 h-4'
        }`}
        aria-hidden="true"
      />
      <select
        aria-label="Select Country"
        data-testid="country-selector"
        value={value}
        onChange={(e) => onChange(e.target.value as CountryOption)}
        className={`appearance-none bg-transparent text-slate-800 dark:text-slate-100 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40 rounded-lg cursor-pointer transition-colors hover:bg-slate-100/80 dark:hover:bg-slate-800/80 ${
          compact
            ? 'pl-7 pr-6 py-1.5 text-xs min-h-[36px] max-w-[108px] sm:max-w-none truncate'
            : 'pl-8 pr-6 py-2 text-xs sm:text-sm min-h-[40px] max-w-[116px] sm:max-w-none truncate'
        }`}
      >
        {COUNTRY_OPTIONS.map((option) => (
          <option
            key={option.value}
            value={option.value}
            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2 w-3.5 h-3.5 text-slate-400 dark:text-slate-500"
        aria-hidden="true"
      />
    </div>
  );
}
