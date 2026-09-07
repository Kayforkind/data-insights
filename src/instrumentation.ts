/**
 * Next.js instrumentation hook — runs once when the server process boots.
 * Starts the autonomous ingest + enrichment loop (Node runtime only, never
 * during build), and refuses an unsafe production boot: with no ADMIN_TOKEN
 * the admin gate would silently stand open.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  if (process.env.NODE_ENV === "production" && !process.env.ADMIN_TOKEN?.trim()) {
    // Fail loudly and early — a public admin desk is worse than a dead server.
    throw new Error(
      "ADMIN_TOKEN is not set: refusing production boot with an open admin desk. " +
        "Set the secret (wrangler secret put ADMIN_TOKEN / your host's env UI), then restart.",
    );
  }

  const { startScheduler } = await import("./lib/scheduler");
  startScheduler();
}
