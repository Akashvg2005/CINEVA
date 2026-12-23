export default function ShowSeatMapLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-24 pb-20 sm:px-6 space-y-6">
      <div className="cineva-skeleton h-10 w-72 rounded-xl" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="cineva-skeleton h-[520px] rounded-2xl" />
        <div className="cineva-skeleton h-[420px] rounded-2xl" />
      </div>
    </div>
  );
}
