export default function RootLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-24 pb-20 sm:px-6 space-y-12">
      <div className="cineva-skeleton h-[76vh] w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="cineva-skeleton aspect-[2/3] rounded-[14px]" />
        ))}
      </div>
    </div>
  );
}
