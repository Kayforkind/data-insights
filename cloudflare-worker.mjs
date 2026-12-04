/**
 * Custom worker entry (wrangler.jsonc `main`).
 *
 * The OpenNext-generated worker (.open-next/worker.js) only exports a fetch
 * handler, so Cloudflare cron triggers had nothing to call. This entry re-exports
 * it unchanged and adds `scheduled`, which performs a loopback call to
 * /api/scheduler/tick — the pipeline entry point (runbook §4 step 3). The tick
 * route is secret-guarded and cursor-guarded, so extra fires are harmless.
 *
 * The import is resolved at deploy time (build:cf runs first); it must stay a
 * plain .mjs so tsc never tries to type the generated bundle.
 */
import worker from "./.open-next/worker.js";

export default {
  ...worker,

  async scheduled(controller, env, ctx) {
    const base = env.NEXT_PUBLIC_SITE_URL || "https://insights.navigatorslab.com";
    const req = new Request(`${base}/api/scheduler/tick`, {
      method: "POST",
      headers: { "x-scheduler-secret": env.SCHEDULER_SECRET ?? "" },
    });
    ctx.waitUntil(
      worker
        .fetch(req, env, ctx)
        .then((r) => r.text())
        .then((t) => console.log("[cron] scheduler tick:", t.slice(0, 300)))
        .catch((err) => console.error("[cron] tick failed:", err?.message ?? err)),
    );
  },
};
