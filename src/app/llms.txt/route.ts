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

> Daily synthesized technology, AI, cybersecurity, developer tools, and startup intelligence for technical founders — plus a Hacker News–style builder launch & discussion feed.

## Primary Rooms
- [Front Page & Live Briefing](${absUrl("/")})
- [All Categories & Story Directory](${absUrl("/categories")})
- [Live Story-Driven Trends](${absUrl("/trends")})
- [Data Analytics & Money Flows Hub](${absUrl("/analytics")})
- [Content Creators Studio](${absUrl("/creators")})
- [Launch & Builder Feed (Show NI, Links, Ask NI)](${absUrl("/launch")})
- [Daily Scout Report](${absUrl("/report")})
- [Weekly Intelligence Synthesis](${absUrl("/weekly")})
- [Startup & Business Opportunity Blueprints](${absUrl("/ideas")})
- [Daily Brief Archive](${absUrl("/history")})
- [RSS 2.0 Feed](${absUrl("/feed.xml")})
- [XML Sitemap](${absUrl("/sitemap.xml")})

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
