export default function ShowSeatMapLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-24 pb-20 sm:px-6 space-y-6 animate-pulse">
      <div className="h-10 w-72 rounded-xl bg-sky-100/80" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="h-[520px] rounded-3xl bg-white/75" />
        <div className="h-[420px] rounded-3xl bg-white/70" />
      </div>
    </div>
  );
}
