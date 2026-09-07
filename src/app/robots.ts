import type { MetadataRoute } from "next";
import { absUrl } from "@/lib/siteUrl";

/**
 * robots.txt: everything public is crawlable; the operator surfaces (admin
 * desks, the staff-only Engine Room) and the JSON APIs are not.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/agents", "/api/", "/admin/login"],
      },
    ],
    sitemap: absUrl("/sitemap.xml"),
    host: absUrl("/"),
  };
}
