/** Shown the moment a page is chosen, while its data loads. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="skeleton mb-4 h-10 w-56 !rounded-xl" />
      <div className="skeleton h-[420px]" />
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 md:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-44" />)}
      </div>
    </div>
  );
}
