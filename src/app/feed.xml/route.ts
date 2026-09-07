import { readArchiveStories } from "@/lib/storyArchive";
import { absUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";
export const revalidate = 900;

/**
 * RSS 2.0 — the newest 50 stories. The feed carries our classification dek
 * and links to our story pages (canonical), with the source article linked
 * from the page itself, per the rights model (never republish full text).
 */
export async function GET(): Promise<Response> {
  const stories = await readArchiveStories();
  const newest = [...stories]
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, 50);

  const items = newest
    .map((story) => {
      const link = absUrl(`/story/${story.id}`);
      const title = escapeXml(story.title);
      const description = escapeXml(story.summary || story.what || story.title);
      const pubDate = new Date(story.publishedAt).toUTCString();
      const categories = (story.signals ?? [])
        .slice(0, 3)
        .map((s) => `<category>${escapeXml(s)}</category>`)
        .join("");
      return `    <item>
      <title>${title}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${description}</description>
      ${categories}
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Navigators Insights</title>
    <link>${absUrl("/")}</link>
    <description>Daily synthesized intelligence for founders and innovators — trends, perspectives, and the ideas worth testing.</description>
    <language>en</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${absUrl("/feed.xml")}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
    },
  });
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
