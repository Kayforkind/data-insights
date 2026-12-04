import type { MetadataRoute } from "next";
import { absUrl } from "@/lib/siteUrl";

/**
 * robots.txt: allow all public content, proxied story thumbnails (/api/img),
 * and RSS feeds (/api/feed, /feed.xml) so Googlebot, Googlebot-Image, Google
 * Discover, Bing, and social crawlers can index pages and rich previews.
 * Operator desks (/admin, /agents, /command-center) and JSON APIs stay blocked.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/api/img", "/api/feed"],
        disallow: ["/admin", "/manager", "/agents", "/command-center", "/api/"],
      },
    ],
    sitemap: [absUrl("/sitemap.xml"), absUrl("/news-sitemap.xml")],
    host: absUrl("/"),
  };
}
