export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="surface-card rounded-2xl p-5 animate-pulse">
          <div className="h-4 w-24 rounded-md bg-zinc-200 dark:bg-white/10" />
          <div className="mt-3 h-7 w-20 rounded-lg bg-zinc-200 dark:bg-white/10" />
          <div className="mt-2 h-3 w-32 rounded-md bg-zinc-200 dark:bg-white/5" />
        </div>
      ))}
    </div>
  );
}

export function FilesTableSkeleton() {
  return (
    <div className="surface-card rounded-2xl overflow-hidden animate-pulse">
      <div className="divide-y divide-subtle">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <div className="h-4 w-4 rounded bg-zinc-200 dark:bg-white/10" />
            <div className="h-10 w-10 rounded-xl bg-zinc-200 dark:bg-white/10" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-48 rounded bg-zinc-200 dark:bg-white/10" />
              <div className="h-3 w-24 rounded bg-zinc-200 dark:bg-white/5" />
            </div>
            <div className="hidden sm:block h-4 w-16 rounded bg-zinc-200 dark:bg-white/10" />
            <div className="hidden md:block h-4 w-24 rounded bg-zinc-200 dark:bg-white/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function FilesGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="surface-card rounded-2xl p-4 animate-pulse">
          <div className="aspect-[4/3] w-full rounded-xl bg-zinc-200 dark:bg-white/10" />
          <div className="mt-3 h-4 w-3/4 rounded bg-zinc-200 dark:bg-white/10" />
          <div className="mt-2 h-3 w-1/2 rounded bg-zinc-200 dark:bg-white/5" />
        </div>
      ))}
    </div>
  );
}
