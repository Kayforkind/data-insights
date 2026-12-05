import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveEdgeCacheTtl } from "../../edge-cache-policy.mjs";
import robots from "../app/robots";

test("resolveEdgeCacheTtl caches anonymous public rooms, stories, ideas, and feeds", () => {
  assert.deepEqual(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/")),
    { sMaxAge: 300, swr: 900 },
  );
  assert.deepEqual(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/trends")),
    { sMaxAge: 300, swr: 900 },
  );
  assert.deepEqual(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/health")),
    { sMaxAge: 300, swr: 900 },
  );
  assert.deepEqual(
    resolveEdgeCacheTtl(
      new Request("https://insights.navigatorslab.com/health/lone-star-tick-alpha-gal-heartland-guide"),
    ),
    { sMaxAge: 300, swr: 900 },
  );
  assert.deepEqual(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/api/health-atlas")),
    { sMaxAge: 900, swr: 3600 },
  );
  assert.deepEqual(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/story/openai-chip-deal")),
    { sMaxAge: 900, swr: 3600 },
  );
  assert.deepEqual(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/ideas/ai-audit-copilot")),
    { sMaxAge: 900, swr: 3600 },
  );
  assert.deepEqual(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/llms-full.txt")),
    { sMaxAge: 900, swr: 3600 },
  );
  assert.deepEqual(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/sitemap.xml")),
    { sMaxAge: 900, swr: 3600 },
  );
});

test("resolveEdgeCacheTtl strictly bypasses admin sessions, RSC payloads, kits, and mutations", () => {
  assert.equal(
    resolveEdgeCacheTtl(
      new Request("https://insights.navigatorslab.com/", { headers: { rsc: "1" } }),
    ),
    null,
  );
  assert.equal(
    resolveEdgeCacheTtl(
      new Request("https://insights.navigatorslab.com/story/abc", {
        headers: { "next-router-prefetch": "1" },
      }),
    ),
    null,
  );
  assert.equal(
    resolveEdgeCacheTtl(
      new Request("https://insights.navigatorslab.com/", {
        headers: { cookie: "ni_reader=1; nav_admin=secret-token" },
      }),
    ),
    null,
  );
  assert.equal(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/admin/kits")),
    null,
  );
  assert.equal(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/kits")),
    null,
  );
  assert.equal(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/api/kits")),
    null,
  );
  assert.equal(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/api/health")),
    null,
  );
  assert.equal(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/profile")),
    null,
  );
  assert.equal(
    resolveEdgeCacheTtl(
      new Request("https://insights.navigatorslab.com/api/telemetry", { method: "POST" }),
    ),
    null,
  );
  assert.equal(
    resolveEdgeCacheTtl(new Request("https://insights.navigatorslab.com/trends?token=abc")),
    null,
  );
});

test("robots.ts disallows zero-value commercial scrapers while keeping search & AI engines open", () => {
  const cfg = robots();
  const rules = Array.isArray(cfg.rules) ? cfg.rules : [cfg.rules];
  const blocked = rules.find(
    (r) => Array.isArray(r.userAgent) && r.userAgent.includes("AwarioBot"),
  );
  assert.ok(blocked, "Expected blocked scrapers rule in robots.ts");
  assert.equal(blocked.disallow, "/");
  assert.ok(Array.isArray(blocked.userAgent) && blocked.userAgent.includes("GaelxeBot"));
  assert.ok(Array.isArray(blocked.userAgent) && blocked.userAgent.includes("Epochal-Search"));
});
