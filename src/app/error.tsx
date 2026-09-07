"use client";

import { useEffect } from "react";

/**
 * Root error boundary (app/error.tsx). A throwing server component or route
 * now lands here instead of the framework's blank crash screen. Styled like
 * the rest of the building: quiet, honest, with a way back in.
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Operator-visible breadcrumb; a reporting sink (Sentry et al.) hooks here.
    console.error("[app-error]", error.digest ?? "", error.message);
  }, [error]);

  return (
    <main className="flex min-h-full items-center justify-center bg-background px-5">
      <div className="brass-plaque max-w-md p-8 text-center">
        <div className="museum-label-gold">Room closed for repairs</div>
        <h1 className="mt-2 font-serif-display text-2xl font-semibold text-ink">
          Something broke on our side
        </h1>
        <p className="mt-2 text-[13px] leading-5 text-muted">
          This room failed to open. Nothing you did — the fault is in the building.
          The rest of the floors are still open.
        </p>
        {error.digest ? (
          <p className="mt-2 text-[10.5px] uppercase tracking-[0.12em] text-muted/70">
            Reference: {error.digest}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            onClick={reset}
            className="gold-gradient rounded-sm px-5 py-2.5 text-[13px] font-semibold text-navy-deep transition hover:-translate-y-0.5"
          >
            Try again
          </button>
          <a
            href="/atrium"
            className="rounded-sm border border-rule px-5 py-2.5 text-[13px] font-semibold text-ink transition hover:border-gold hover:text-gold"
          >
            Back to the atrium
          </a>
        </div>
      </div>
    </main>
  );
}
