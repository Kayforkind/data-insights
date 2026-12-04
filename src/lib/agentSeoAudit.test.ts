import { test } from "node:test";
import assert from "node:assert/strict";
import robots from "../app/robots";
import { GET as getCapabilities } from "../app/api/capabilities/route";
import { GET as getLlmsTxt } from "../app/llms.txt/route";
import { GET as getLlmsFullTxt } from "../app/llms-full.txt/route";
import { fetchArticleText } from "./enrich";

test("robots.ts opens public discovery APIs & welcomes AI answer-engine crawlers", () => {
  const cfg = robots();
  const rules = Array.isArray(cfg.rules) ? cfg.rules : [cfg.rules];
  const wildcard = rules.find((r) => r.userAgent === "*");
  assert.ok(wildcard, "Expected wildcard userAgent rule");
  const allow = Array.isArray(wildcard.allow) ? wildcard.allow : [wildcard.allow];
  assert.ok(allow.includes("/api/capabilities"));
  assert.ok(allow.includes("/api/ideas"));
  assert.ok(allow.includes("/llms.txt"));
  assert.ok(allow.includes("/llms-full.txt"));

  const aiRule = rules.find(
    (r) => Array.isArray(r.userAgent) && r.userAgent.includes("OAI-SearchBot"),
  );
  assert.ok(aiRule, "Expected explicit AI search crawler rule");
  assert.ok(Array.isArray(aiRule.userAgent) && aiRule.userAgent.includes("PerplexityBot"));
  assert.ok(Array.isArray(aiRule.userAgent) && aiRule.userAgent.includes("ClaudeBot"));
  assert.ok(Array.isArray(aiRule.userAgent) && aiRule.userAgent.includes("Google-Extended"));
});

test("/api/capabilities v2.0 exposes get_ideas, llms-full.txt, and X-Admin-Token auth docs", async () => {
  const res = await getCapabilities();
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    version: string;
    authentication: string;
    endpoints: { name: string; path: string }[];
    mcp: { tools: string[]; excludedTools: string[] };
  };
  assert.equal(body.version, "2.0");
  assert.match(body.authentication, /X-Admin-Token/);
  assert.ok(body.endpoints.some((e) => e.path === "/llms-full.txt"));
  assert.ok(body.mcp.tools.includes("get_ideas"));
  assert.ok(body.mcp.excludedTools.includes("get_daily_report"));
});

test("/llms.txt and /llms-full.txt return structured markdown with zero raw source-count leaks", async () => {
  const [idxRes, fullRes] = await Promise.all([getLlmsTxt(), getLlmsFullTxt()]);
  assert.equal(idxRes.status, 200);
  assert.equal(fullRes.status, 200);
  const idxText = await idxRes.text();
  const fullText = await fullRes.text();
  assert.match(idxText, /\/llms-full\.txt/);
  assert.match(idxText, /\/api\/capabilities/);
  assert.match(idxText, /multiple verified public sources/i);
  assert.match(fullText, /Navigators Insights — Live Full Intelligence Context/);
  assert.doesNotMatch(idxText, /\b(38|45|55|83|106|120)\s+(live\s+|verified\s+)?sources?\b/i);
  assert.doesNotMatch(fullText, /\b(38|45|55|83|106|120)\s+(live\s+|verified\s+)?sources?\b/i);
});

test("fetchArticleText immediately skips hard-paywalled/WAF hosts", async () => {
  const text = await fetchArticleText("https://seekingalpha.com/news/4400001-test-story");
  assert.equal(text, "");
});
