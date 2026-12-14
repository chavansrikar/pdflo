export default function ToolLoading() {
  return (
    <div className="mx-auto max-w-content px-5 pb-16 pt-8" role="status" aria-label="Loading tool">
      <div className="mx-auto h-4 w-40 animate-pulse rounded bg-line" aria-hidden="true" />
      <div className="mx-auto mt-6 grid h-12 w-12 animate-pulse place-items-center rounded-xl bg-line" aria-hidden="true" />
      <div className="mx-auto mt-4 h-9 w-2/3 animate-pulse rounded bg-line" aria-hidden="true" />
      <div className="mx-auto mt-4 h-4 w-1/2 animate-pulse rounded bg-line" aria-hidden="true" />
      <div className="mx-auto mt-6 min-h-[480px] w-full max-w-4xl animate-pulse rounded-2xl bg-line/60 lg:min-h-[560px]" aria-hidden="true" />
    </div>
  );
}
