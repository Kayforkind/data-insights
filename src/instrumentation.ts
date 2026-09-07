/**
 * Next.js instrumentation hook — runs once when the server process boots.
 * Starts the autonomous ingest + enrichment loop (Node runtime only, never
 * during build).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { startScheduler } = await import("./lib/scheduler");
  startScheduler();
}
