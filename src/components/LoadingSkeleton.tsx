export function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" aria-busy="true">
      <div className="lg:col-span-8 space-y-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="rounded-xl bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 p-5 animate-pulse space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-1.5 flex-1 max-w-xs">
                <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
                <div className="h-2.5 bg-slate-100 dark:bg-slate-800/70 rounded w-3/4" />
              </div>
            </div>
            <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-4/5" />
            <div className="space-y-1.5">
              <div className="h-3.5 bg-slate-100 dark:bg-slate-800/70 rounded w-full" />
              <div className="h-3.5 bg-slate-100 dark:bg-slate-800/70 rounded w-5/6" />
            </div>
          </div>
        ))}
      </div>

      <div className="lg:col-span-4 rounded-xl bg-white dark:bg-[#121820] border border-slate-200 dark:border-slate-800 p-5 animate-pulse space-y-3">
        <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
        <div className="h-3.5 bg-slate-100 dark:bg-slate-800/70 rounded w-full" />
        <div className="h-3.5 bg-slate-100 dark:bg-slate-800/70 rounded w-11/12" />
        <div className="h-3.5 bg-slate-100 dark:bg-slate-800/70 rounded w-4/5" />
      </div>
    </div>
  );
}
