export function SkeletonCard({ rows = 2 }: { rows?: number }) {
  return (
    <div className="animate-pulse rounded-2xl border border-[#E7E5E4] bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="h-3.5 w-28 rounded bg-[#26364D]" />
        <div className="h-8 w-8 rounded-lg bg-[#26364D]" />
      </div>
      <div className="h-7 w-20 rounded bg-[#26364D]" />
      <div className="mt-3 space-y-2">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-2.5 w-full rounded bg-[#F4F2EE]" />
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="animate-pulse space-y-2">
        <div className="h-3 w-36 rounded bg-[#26364D]" />
        <div className="h-8 w-64 rounded bg-[#26364D]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SkeletonCard rows={1} />
        <SkeletonCard rows={1} />
        <SkeletonCard rows={1} />
        <SkeletonCard rows={1} />
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <SkeletonCard rows={6} />
        <SkeletonCard rows={6} />
      </div>
    </div>
  );
}
