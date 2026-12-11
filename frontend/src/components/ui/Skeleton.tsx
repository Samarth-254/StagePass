export function EventCardSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-5 w-20 rounded-full bg-slate-200" />
        <div className="h-5 w-24 rounded-full bg-slate-200" />
      </div>
      <div className="mt-4 h-6 w-3/4 rounded-lg bg-slate-200" />
      <div className="mt-2 h-4 w-1/2 rounded-lg bg-slate-100" />
      <div className="mt-5 space-y-2">
        <div className="h-4 w-2/3 rounded bg-slate-100" />
        <div className="h-4 w-1/3 rounded bg-slate-100" />
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <div className="h-6 w-20 rounded bg-slate-200" />
        <div className="h-10 w-24 rounded-xl bg-slate-200" />
      </div>
    </div>
  );
}
