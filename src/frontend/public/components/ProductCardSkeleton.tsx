export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="aspect-square rounded-3xl bg-ink/5" />
      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="w-2/3 space-y-2">
          <div className="h-2.5 w-1/3 rounded-full bg-ink/10" />
          <div className="h-4 w-3/4 rounded-full bg-ink/10" />
        </div>
        <div className="h-4 w-10 rounded-full bg-ink/10" />
      </div>
      <div className="mt-4 h-10 rounded-full bg-ink/5" />
    </div>
  );
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
