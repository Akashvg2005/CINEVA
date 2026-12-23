export default function RootLoading() {
  return (
    <div className="min-h-screen bg-[#07070A] animate-pulse">
      {/* Hero Skeleton */}
      <div className="relative h-[82vh] w-full bg-gradient-to-b from-[#111118] to-[#07070A] pt-16">
        <div className="mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-16 sm:px-6 space-y-5">
          <div className="flex gap-3">
            <div className="h-6 w-32 rounded-full bg-white/10" />
            <div className="h-6 w-14 rounded-full bg-white/10" />
            <div className="h-6 w-20 rounded-full bg-white/10" />
          </div>
          <div className="h-14 w-2/3 max-w-xl rounded-2xl bg-white/10" />
          <div className="h-5 w-1/2 max-w-md rounded-lg bg-white/5" />
          <div className="flex gap-3 pt-2">
            <div className="h-12 w-52 rounded-full bg-amber-400/20" />
            <div className="h-12 w-36 rounded-full bg-white/10" />
          </div>
        </div>
      </div>

      {/* Carousel Skeleton */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-6 h-8 w-64 rounded-lg bg-white/10" />
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] rounded-2xl bg-white/[0.05]" />
          ))}
        </div>
      </div>
    </div>
  );
}
