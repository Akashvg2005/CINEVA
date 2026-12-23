export default function TicketsLoading() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-28 pb-24 sm:px-6 space-y-8 animate-pulse">
      <div className="space-y-2">
        <div className="h-4 w-36 rounded bg-amber-400/20" />
        <div className="h-10 w-52 rounded-xl bg-white/10" />
      </div>
      <div className="h-20 rounded-2xl bg-white/[0.04]" />
      <div className="space-y-4">
        <div className="h-28 rounded-2xl bg-white/[0.03]" />
        <div className="h-28 rounded-2xl bg-white/[0.03]" />
      </div>
    </div>
  );
}
