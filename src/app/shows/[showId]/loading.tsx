export default function ShowSeatMapLoading() {
  return (
    <div className="min-h-screen bg-[#07070A] pt-24 pb-20 animate-pulse">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-5 w-32 rounded-full bg-white/10" />
            <div className="h-9 w-72 rounded-xl bg-white/10" />
          </div>
          <div className="h-10 w-44 rounded-full bg-white/10" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          <div className="h-[520px] rounded-2xl border border-white/10 bg-white/[0.03]" />
          <div className="h-[420px] rounded-2xl border border-white/10 bg-white/[0.03]" />
        </div>
      </div>
    </div>
  );
}
