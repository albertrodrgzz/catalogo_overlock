export function ProductCardSkeleton() {
  return (
    <div
      className="flex flex-col gap-2.5 p-2 sm:p-2.5 rounded-2xl bg-[#141414]/92 border border-[#262626]/90 animate-pulse"
      aria-hidden="true"
    >
      <div className="aspect-[4/5] w-full rounded-xl bg-bg-primary border border-border-subtle/70" />
      <div className="space-y-1.5 px-1 pb-0.5">
        <div className="h-2.5 w-16 rounded-md bg-bg-elevated" />
        <div className="h-4 w-4/5 rounded-md bg-bg-elevated" />
        <div className="h-4 w-24 rounded-md bg-bg-elevated" />
        <div className="h-3 w-14 rounded-md bg-bg-elevated" />
      </div>
    </div>
  );
}
