import { BadgeCheck, ExternalLink, Globe, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { UI_COPY } from '../i18n/translations';
import type { UiLanguage, VerifiedListing } from '../types/search';

interface VerifiedDirectorySectionProps {
  listings: VerifiedListing[];
  uiLanguage: UiLanguage;
}

export function VerifiedDirectorySection({
  listings,
  uiLanguage,
}: VerifiedDirectorySectionProps) {
  if (listings.length === 0) return null;

  const t = UI_COPY[uiLanguage];

  return (
    <section
      aria-label={t.verifiedSectionTitle}
      data-testid="verified-directory-section"
      className="rounded-2xl bg-gradient-to-br from-teal-50/90 via-white to-amber-50/50 dark:from-teal-950/35 dark:via-[#111824] dark:to-amber-950/20 border border-teal-200/80 dark:border-teal-800/60 p-4 sm:p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-teal-200/60 dark:border-teal-800/50">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white inline-flex items-center justify-center shadow-xs"
          >
            <ShieldCheck className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-sm sm:text-[15px] font-display font-bold text-slate-900 dark:text-white myanmar-text">
              {t.verifiedSectionTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 myanmar-text">
              {t.verifiedSectionSubtitle}
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
          {listings.length} {uiLanguage === 'mm' ? t.resultsWord : listings.length === 1 ? 'listing' : 'listings'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {listings.map((item) => {
          const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${item.name}, ${item.city}, ${item.country}`,
          )}`;

          return (
            <article
              key={item.id}
              data-testid={`verified-card-${item.id}`}
              className="flex flex-col justify-between rounded-xl bg-white/95 dark:bg-[#0E141D]/95 border border-slate-200/90 dark:border-slate-800 p-4 shadow-2xs hover:shadow-md hover:border-teal-300 dark:hover:border-teal-700 transition-all duration-150"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug myanmar-text">
                      {item.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{t.categories[item.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.city}, {item.country}
                      </span>
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                      item.userSubmitted
                        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                        : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    }`}
                  >
                    <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{item.userSubmitted ? t.communityBadge : t.verifiedBadge}</span>
                  </span>
                </div>

                <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed mb-3.5 myanmar-text">
                  {item.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                {item.phone && (
                  <a
                    href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.callBtn}</span>
                  </a>
                )}

                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/70 transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.mapBtn}</span>
                </a>

                {item.websiteUrl && (
                  <a
                    href={item.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.websiteBtn}</span>
                  </a>
                )}

                {item.facebookUrl && (
                  <a
                    href={item.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.facebookBtn}</span>
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
