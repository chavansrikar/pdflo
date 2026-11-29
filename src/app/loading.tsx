export default function Loading() {
  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-12">
      <div className="mx-auto h-4 w-32 animate-pulse rounded bg-line" />
      <div className="mx-auto mt-6 h-10 w-2/3 animate-pulse rounded bg-line" />
      <div className="mx-auto mt-4 h-4 w-1/2 animate-pulse rounded bg-line" />
      <div className="mx-auto mt-10 h-64 w-full max-w-4xl animate-pulse rounded-2xl bg-line/60" />
    </div>
  );
}
