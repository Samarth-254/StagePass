export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#13131A] animate-pulse">
      <div className="h-44 w-full bg-zinc-800/80" />
      <div className="p-5">
        <div className="h-5 w-3/4 rounded-lg bg-zinc-800" />
        <div className="mt-2 h-3.5 w-1/2 rounded-lg bg-zinc-800/70" />
        <div className="mt-4 space-y-2">
          <div className="h-3.5 w-2/3 rounded bg-zinc-800/60" />
          <div className="h-3.5 w-1/2 rounded bg-zinc-800/60" />
        </div>
        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
          <div className="h-6 w-20 rounded bg-zinc-800" />
          <div className="h-9 w-24 rounded-xl bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}
