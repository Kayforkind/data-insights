import { NextResponse } from "next/server";

export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json({
    name: "data-insights",
    version: "1.1",
    description: "Live public posts and grounded idea discovery for founders and builders.",
    authentication: "none for local/public development endpoint",
    agentAccess: {
      allowed: ["live posts", "story permalinks", "idea generation"],
      excluded: ["daily reports", "weekly reports", "analyst recommendations"],
    },
    endpoints: [
      { name: "live_posts", method: "GET", path: "/api/portal", description: "Current live cards with source URLs and story permalinks. Supports limit/offset pagination." },
      { name: "search", method: "GET", path: "/api/search", description: "Weighted full-text search over the live archive (q, category, topic, limit, offset)." },
      { name: "trends", method: "GET", path: "/api/trends", description: "Topic/section momentum (last 24h vs 6-day baseline) plus cross-story themes." },
      { name: "ideas", method: "GET", path: "/api/ideas", description: "Persisted grounded ideas linked to live stories." },
      { name: "generate_ideas", method: "POST", path: "/api/ideas/generate", description: "Create buildable ideas from live story assessments." },
      { name: "story", method: "GET", path: "/story/{id}", description: "A single live story, its assessment, correction log, related stories, and moderated comments." },
      { name: "comments", method: "GET", path: "/api/stories/{id}/comments", description: "Moderated comments for a live story, including house-contributor replies. POST creates a comment (rate-limited, moderated)." },
      { name: "health", method: "GET", path: "/api/health", description: "Operational health: scheduler heartbeat, source health, provider key presence." },
      { name: "metrics", method: "GET", path: "/api/metrics", description: "Observability counters: scheduler, per-source health, provider usage, retention." },
    ],
    mcp: {
      transport: "stdio adapter included at scripts/mcp-server.mjs",
      tools: ["get_live_posts", "search_live_posts", "get_trends", "generate_ideas"],
      excludedTools: ["get_daily_report", "get_weekly_report", "get_analyst_recommendations"],
    },
  });
}
