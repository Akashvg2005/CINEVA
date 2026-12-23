export default function PortalLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-28 pb-24 sm:px-6 space-y-8 animate-pulse">
      <div className="space-y-2">
        <div className="h-4 w-48 rounded bg-sky-400/20" />
        <div className="h-10 w-96 max-w-full rounded-xl bg-white/10" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/[0.04]" />
        ))}
      </div>
      <div className="h-12 w-full max-w-lg rounded-full bg-white/[0.05]" />
      <div className="h-96 rounded-2xl bg-white/[0.03]" />
    </div>
  );
}
