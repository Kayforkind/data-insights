import { absUrl } from "@/lib/siteUrl";
import { TOPICS } from "@/lib/types";
import { NEWS_CATEGORIES } from "@/lib/categories";
import { categorySlug } from "@/lib/themes";

export const dynamic = "force-dynamic";

function topicSlug(topic: string): string {
  return topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export async function GET() {
  const topicLines = TOPICS.map(
    (t) => `- [${t}](${absUrl(`/topics/${topicSlug(t)}`)})`,
  ).join("\n");

  const deskLines = NEWS_CATEGORIES.filter(
    (c) => c.id !== "Top News" && c.id !== "Other",
  )
    .map((c) => `- [${c.id}](${absUrl(`/category/${categorySlug(c.id)}`)})`)
    .join("\n");

  const body = `# Navigators Insights

> One-stop daily global intelligence synthesized from multiple verified public sources across 7 pillars: AI & Software, Markets/Crypto/Commodities & Money Flows, World Policy & Government, Cyber/Fraud Safety & Insurance/Industries, Science/Cosmos & Health, Data/Jobs & Demographics, and World Religions & Culture — with dissected dossiers, Creator Studio briefs, and vaulted startup blueprints.

## Machine & AI Agent Endpoints
- [Full Live Intelligence Context (llms-full.txt)](${absUrl("/llms-full.txt")}) — Top 25 cross-domain dissected stories & top 15 conviction blueprints in clean Markdown
- [Machine Capabilities & MCP Manifest (/api/capabilities)](${absUrl("/api/capabilities")})
- [Live Stories Feed JSON (/api/portal)](${absUrl("/api/portal")})
- [Searchable Opportunity Blueprints JSON (/api/ideas)](${absUrl("/api/ideas")})
- [Live Momentum & Trends JSON (/api/trends)](${absUrl("/api/trends")})
- [Full-Text Story Search JSON (/api/search)](${absUrl("/api/search")})
- [Health, Symptom & Human Performance Atlas JSON (/api/health-atlas)](${absUrl("/api/health-atlas")})
- [RSS 2.0 Media Feed (/feed.xml)](${absUrl("/feed.xml")})
- [Google News Sitemap (/news-sitemap.xml)](${absUrl("/news-sitemap.xml")})
- [XML Sitemap (/sitemap.xml)](${absUrl("/sitemap.xml")})

## Primary Rooms
- [Front Page & Live Briefing](${absUrl("/")})
- [All Categories & Story Directory](${absUrl("/categories")})
- [Health, Symptom & Human Performance Atlas (Free)](${absUrl("/health")})
- [Live Story-Driven Trends](${absUrl("/trends")})
- [Data Analytics & Money Flows Hub](${absUrl("/analytics")})
- [Content Creators Studio](${absUrl("/creators")})
- [Launch & Builder Feed (Show NI, Links, Ask NI)](${absUrl("/launch")})
- [Daily Scout Report](${absUrl("/report")})
- [Weekly Intelligence Synthesis](${absUrl("/weekly")})
- [Startup & Business Opportunity Blueprints](${absUrl("/ideas")})
- [Daily Brief Archive](${absUrl("/history")})

## Focus Topic Hubs
${topicLines}

## Editorial Category Desks
${deskLines}

## Ecosystem
- [NavigatorsLab Product Library](https://navigatorslab.com/)
- [NavigatorsLab 24 Local-First Browser Tools + MCP](https://navigatorslab.com/tools/)
- [NavigatorsLab PDF Studio](https://navigatorslab.com/pdf-studio/)
- [About & Methodology](${absUrl("/methodology")})
- [Sources Registry](${absUrl("/sources")})
- [Contact](${absUrl("/contact")})
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
