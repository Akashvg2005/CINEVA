export default function RootLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-24 pb-20 sm:px-6 animate-pulse space-y-10">
      <div className="h-[520px] w-full rounded-[2rem] bg-white/75 border border-white/90 shadow-sm" />
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="aspect-[2/3] rounded-2xl bg-sky-100/70" />
        ))}
      </div>
    </div>
  );
}
