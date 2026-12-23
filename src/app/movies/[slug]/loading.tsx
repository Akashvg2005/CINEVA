export default function MovieDetailLoading() {
  return (
    <div className="min-h-screen bg-[#07070A] pt-24 pb-24 animate-pulse">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-10">
        <div className="h-8 w-36 rounded-full bg-white/10" />

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[280px_1fr] items-end">
          <div className="mx-auto aspect-[2/3] w-[240px] lg:w-full rounded-2xl bg-white/[0.06]" />
          <div className="space-y-4">
            <div className="flex gap-2">
              <div className="h-6 w-28 rounded-full bg-amber-400/20" />
              <div className="h-6 w-14 rounded-full bg-white/10" />
              <div className="h-6 w-20 rounded-full bg-white/10" />
            </div>
            <div className="h-14 w-3/4 rounded-xl bg-white/10" />
            <div className="h-5 w-1/2 rounded-lg bg-white/5" />
            <div className="h-20 w-full max-w-2xl rounded-xl bg-white/5" />
            <div className="flex gap-3 pt-2">
              <div className="h-11 w-44 rounded-full bg-white/10" />
              <div className="h-11 w-36 rounded-full bg-amber-400/15" />
            </div>
          </div>
        </div>

        <div className="h-44 w-full rounded-2xl bg-white/[0.04]" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-white/[0.04]" />
          ))}
        </div>
      </div>
    </div>
  );
}
