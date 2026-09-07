/**
 * Root loading state (app/loading.tsx). Shown during server renders of
 * dynamic routes — a quiet brass shimmer instead of a frozen page.
 */
export default function Loading() {
  return (
    <div className="min-h-full bg-background" role="status" aria-label="Loading">
      <div className="mx-auto max-w-7xl animate-pulse px-5 py-16 sm:px-8">
        <div className="h-3 w-40 rounded bg-gold/20" />
        <div className="mt-4 h-10 w-72 rounded bg-surface-3" />
        <div className="mt-3 h-4 w-full max-w-xl rounded bg-surface-3" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="paper-card p-5">
              <div className="h-24 rounded bg-surface-3" />
              <div className="mt-3 h-4 w-3/4 rounded bg-surface-3" />
              <div className="mt-2 h-3 w-1/2 rounded bg-surface-3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
