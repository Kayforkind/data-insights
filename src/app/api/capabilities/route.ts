import { NextResponse } from "next/server";

export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json({
    name: "data-insights",
    version: "2.0",
    description:
      "Cross-domain global intelligence, dissected story dossiers, money-flow analytics, creator angles, and vaulted startup opportunity blueprints from multiple verified public sources.",
    authentication:
      "None for GET endpoints; X-Admin-Token header required for POST /api/ideas/generate",
    agentAccess: {
      allowed: [
        "live posts",
        "story permalinks",
        "dissected intelligence context (llms-full.txt)",
        "vaulted startup blueprints (/api/ideas)",
        "idea generation (admin token)",
      ],
      excluded: ["daily reports", "weekly reports", "analyst recommendations"],
    },
    endpoints: [
      { name: "llms_index", method: "GET", path: "/llms.txt", description: "Compact Markdown index of rooms, topics, category desks, and machine endpoints." },
      { name: "llms_full_context", method: "GET", path: "/llms-full.txt", description: "Live Markdown digest of the top 25 cross-domain dissected stories and top 15 conviction blueprints." },
      { name: "live_posts", method: "GET", path: "/api/portal", description: "Current live cards with source URLs and story permalinks. Supports limit/offset pagination." },
      { name: "search", method: "GET", path: "/api/search", description: "Weighted full-text search over the live archive (q, category, topic, limit, offset)." },
      { name: "trends", method: "GET", path: "/api/trends", description: "Topic/section momentum (last 24h vs 6-day baseline) plus cross-story themes." },
      { name: "ideas", method: "GET", path: "/api/ideas", description: "Full uncapped vault of grounded startup blueprints (limit, offset, category, sort=conviction|newest|signal|novelty, q)." },
      { name: "execution_kits", method: "GET", path: "/api/kits", description: "Internet-challenged Execution Operating Kits with real-formula .xlsx simulators, verified directories, SKILL.md, and clean-room .jsonl AI evals." },
      { name: "generate_ideas", method: "POST", path: "/api/ideas/generate", description: "Create buildable ideas from live story assessments (requires X-Admin-Token header)." },
      { name: "story", method: "GET", path: "/story/{id}", description: "A single live story, its assessment, dissection anatomy, correction log, related stories, and moderated comments." },
      { name: "comments", method: "GET", path: "/api/stories/{id}/comments", description: "Moderated comments for a live story, including house-contributor replies. POST creates a comment (rate-limited, moderated)." },
      { name: "health", method: "GET", path: "/api/health", description: "Operational health: scheduler heartbeat, source health, provider key presence." },
      { name: "metrics", method: "GET", path: "/api/metrics", description: "Observability counters: scheduler, per-source health, provider usage, retention." },
    ],
    mcp: {
      transport: "stdio adapter included at scripts/mcp-server.mjs",
      tools: ["get_live_posts", "search_live_posts", "get_trends", "get_ideas", "generate_ideas"],
      excludedTools: ["get_daily_report", "get_weekly_report", "get_analyst_recommendations"],
    },
  });
}
