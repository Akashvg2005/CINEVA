export default function PortalLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-28 pb-24 sm:px-6 space-y-8 animate-pulse">
      <div className="h-12 w-80 max-w-full rounded-xl bg-sky-100/80" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/75" />
        ))}
      </div>
      <div className="h-96 rounded-3xl bg-white/70" />
    </div>
  );
}
