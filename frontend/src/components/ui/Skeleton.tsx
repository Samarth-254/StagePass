export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/80 shadow-xs animate-pulse">
      <div className="h-52 w-full bg-slate-200" />
      <div className="p-4">
        <div className="h-4 w-3/4 rounded bg-slate-200" />
        <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
        <div className="mt-4 flex items-center justify-between pt-2">
          <div className="h-5 w-16 rounded bg-slate-200" />
          <div className="h-8 w-20 rounded-xl bg-slate-200" />
        </div>
      </div>
    </div>
  );
}
