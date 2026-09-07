import type { MetadataRoute } from "next";
import { absUrl } from "@/lib/siteUrl";
import { readArchiveStories } from "@/lib/storyArchive";
import { readPeople } from "@/lib/inspiration/store";
import { NEWS_CATEGORIES } from "@/lib/categories";
import { categorySlug } from "@/lib/themes";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

/**
 * Sitemap: the static rooms, every category desk, the newest 500 stories, and
 * every inducted leader. Generated from the real stores — pages that exist in
 * the data appear here, pages that don't, don't.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRooms: MetadataRoute.Sitemap = ([
    { url: absUrl("/"), changeFrequency: "hourly", priority: 1 },
    { url: absUrl("/report"), changeFrequency: "daily", priority: 0.9 },
    { url: absUrl("/weekly"), changeFrequency: "weekly", priority: 0.7 },
    { url: absUrl("/trends"), changeFrequency: "hourly", priority: 0.9 },
    { url: absUrl("/ideas"), changeFrequency: "daily", priority: 0.8 },
    { url: absUrl("/inspiration"), changeFrequency: "daily", priority: 0.9 },
    { url: absUrl("/inspiration/patterns"), changeFrequency: "weekly", priority: 0.6 },
    { url: absUrl("/history"), changeFrequency: "daily", priority: 0.5 },
    { url: absUrl("/search"), changeFrequency: "weekly", priority: 0.3 },
    { url: absUrl("/sources"), changeFrequency: "weekly", priority: 0.4 },
  ] as const).map((entry) => ({ ...entry, lastModified: now }));

  const categoryRooms: MetadataRoute.Sitemap = NEWS_CATEGORIES.map((category) => ({
    url: absUrl(`/category/${categorySlug(category.id)}`),
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.6,
  }));

  let storyEntries: MetadataRoute.Sitemap = [];
  let leaderEntries: MetadataRoute.Sitemap = [];
  try {
    const stories = await readArchiveStories();
    storyEntries = [...stories]
      .sort((a, b) => b.publishedAt - a.publishedAt)
      .slice(0, 500)
      .map((story) => ({
        url: absUrl(`/story/${story.id}`),
        lastModified: new Date(story.publishedAt),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      }));

    const people = await readPeople();
    leaderEntries = people
      .filter((p) => p.status === "ready")
      .map((person) => ({
        url: absUrl(`/inspiration/${person.id}`),
        lastModified: new Date(person.researchedAt || Date.now()),
        changeFrequency: "daily" as const,
        priority: 0.8,
      }));
  } catch {
    // Empty stores (fresh deploy) → static rooms only. Never 500 the sitemap.
  }

  return [...staticRooms, ...categoryRooms, ...leaderEntries, ...storyEntries];
}
