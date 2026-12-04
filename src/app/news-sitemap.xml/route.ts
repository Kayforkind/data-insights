import { absUrl } from "@/lib/siteUrl";
import { readArchiveStories } from "@/lib/storyArchive";
import { listPublicLaunches } from "@/lib/productLaunches";
import { isSafePublicRecord } from "@/lib/contentSafety";
import { storyPath } from "@/lib/storySlug";

export const dynamic = "force-dynamic";

const FORTY_EIGHT_HOURS_MS = 48 * 3_600_000;

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Google News Sitemap (48-hour sliding window).
 * Crawled far more frequently than the full 2,100+ URL archive sitemap, giving
 * fresh stories and community launches rapid discovery in Google Search & News.
 */
export async function GET() {
  const now = Date.now();
  const [stories, launches] = await Promise.all([
    readArchiveStories().catch(() => []),
    listPublicLaunches(undefined, "new").catch(() => []),
  ]);

  const allItems = [
    ...stories
      .filter((s) => isSafePublicRecord(s.title, s.summary, s.url))
      .map((s) => ({
        loc: absUrl(storyPath(s)),
        title: s.title,
        publishedAt: s.publishedAt,
        keywords: s.topics.slice(0, 4).join(", "),
      })),
    ...launches.map((l) => ({
      loc: absUrl(`/launch/${l.id}`),
      title: `${l.postType === "show" ? "Show NI: " : ""}${l.productName}`,
      publishedAt: l.createdAt,
      keywords: l.category,
    })),
  ].sort((a, b) => b.publishedAt - a.publishedAt);

  const recent48h = allItems.filter((item) => now - item.publishedAt <= FORTY_EIGHT_HOURS_MS);
  // Keep valid, non-empty XML even during quiet cycles by falling back to newest 25.
  const selected = (recent48h.length >= 5 ? recent48h : allItems.slice(0, 25)).slice(0, 250);

  const entriesXml = selected
    .map(
      (item) => `  <url>
    <loc>${escXml(item.loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>Navigators Insights</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${new Date(item.publishedAt).toISOString()}</news:publication_date>
      <news:title>${escXml(item.title)}</news:title>${
        item.keywords ? `\n      <news:keywords>${escXml(item.keywords)}</news:keywords>` : ""
      }
    </news:news>
  </url>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${entriesXml}
</urlset>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      "CDN-Cache-Control": "public, max-age=900, stale-while-revalidate=3600",
    },
  });
}
