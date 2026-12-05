import type { MetadataRoute } from "next";
import { absUrl } from "@/lib/siteUrl";

/**
 * robots.txt: allow all public content, proxied story thumbnails (/api/img),
 * RSS feeds (/api/feed, /feed.xml), AI context indexes (/llms.txt, /llms-full.txt),
 * and read-only machine discovery APIs (/api/capabilities, /api/portal, /api/ideas,
 * /api/trends, /api/search) so Googlebot, Google Discover, Bing, and AI answer
 * engines can index and cite pages cleanly. Operator desks and private/mutation
 * APIs stay blocked.
 */
const PUBLIC_ALLOW = [
  "/",
  "/api/img",
  "/api/feed",
  "/api/capabilities",
  "/api/portal",
  "/api/ideas",
  "/api/trends",
  "/api/search",
  "/llms.txt",
  "/llms-full.txt",
];

const PRIVATE_DISALLOW = ["/admin", "/manager", "/agents", "/command-center", "/kits", "/api/"];

/** Zero-value bulk & commercial scrapers blocked at both robots.txt and Cloudflare WAF. */
const BLOCKED_SCRAPERS = [
  "AwarioBot",
  "GaelxeBot",
  "Epochal-Search",
  "Bytespider",
  "PetalBot",
  "MJ12bot",
  "DotBot",
  "BLEXBot",
  "MegaIndex",
  "DataForSeoBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "PerplexityBot",
          "ClaudeBot",
          "Claude-SearchBot",
          "Google-Extended",
          "Applebot-Extended",
        ],
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: BLOCKED_SCRAPERS,
        disallow: "/",
      },
    ],
    sitemap: [absUrl("/sitemap.xml"), absUrl("/news-sitemap.xml")],
    host: absUrl("/"),
  };
}
