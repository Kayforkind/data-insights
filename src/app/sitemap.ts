import type { MetadataRoute } from "next";
import { absUrl } from "@/lib/siteUrl";
import { readArchiveStories } from "@/lib/storyArchive";
import { readPeople } from "@/lib/inspiration/store";
import { navRooms } from "@/lib/navRooms";
import { NEWS_CATEGORIES } from "@/lib/categories";
import { categorySlug } from "@/lib/themes";
import { SOURCES, TOPICS } from "@/lib/types";
import { listDailyReports } from "@/lib/storage";
import { listPublicLaunches } from "@/lib/productLaunches";
import { readTrendBoard } from "@/lib/trendPulseStore";
import { isOffTopicTrend } from "@/lib/trendHygiene";
import { isDisallowedTrend } from "@/lib/trendPulseCollect";
import { isSafePublicRecord } from "@/lib/contentSafety";
import { readAllIdeas } from "@/lib/ideaStore";
import { ideaPath } from "@/lib/ideaSlug";
import { storyPath } from "@/lib/storySlug";
import { mergeHealthAtlasEntries } from "@/lib/health/catalog/registry";
import { readDynamicHealthEntries } from "@/lib/health/dailyPipeline";

export const dynamic = "force-dynamic";
export const revalidate = 1800;

function topicSlug(topic: string): string {
  return topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/**
 * Comprehensive SEO sitemap:
 * - Static rooms (excluding noindex /search & operator desks)
 * - Launch & Builder HN feed + every public discussion thread (/launch/[id])
 * - All 15 Topic Hubs (/topics/[slug])
 * - All valid Category Desks (/category/[slug], excluding 404 Top News & Other)
 * - Active Global Trend Deep-Reads (/trends/[key])
 * - All Archived Daily Intelligence Briefs (/history/[date])
 * - Up to 2,500 safe Archived Stories (/story/[id])
 * - Inducted Hall of Fame dossiers (/inspiration/[id])
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRooms: MetadataRoute.Sitemap = (
    [
      { url: absUrl("/"), changeFrequency: "hourly", priority: 1.0 },
      { url: absUrl("/categories"), changeFrequency: "hourly", priority: 0.95 },
      { url: absUrl("/health"), changeFrequency: "daily", priority: 0.95 },
      { url: absUrl("/trends"), changeFrequency: "hourly", priority: 0.95 },
      { url: absUrl("/analytics"), changeFrequency: "hourly", priority: 0.95 },
      { url: absUrl("/creators"), changeFrequency: "hourly", priority: 0.9 },
      { url: absUrl("/launch"), changeFrequency: "hourly", priority: 0.9 },
      { url: absUrl("/report"), changeFrequency: "daily", priority: 0.9 },
      { url: absUrl("/ideas"), changeFrequency: "daily", priority: 0.85 },
      { url: absUrl("/weekly"), changeFrequency: "weekly", priority: 0.8 },
      { url: absUrl("/history"), changeFrequency: "daily", priority: 0.7 },
      { url: absUrl("/atrium"), changeFrequency: "hourly", priority: 0.6 },
      { url: absUrl("/about"), changeFrequency: "monthly", priority: 0.5 },
      { url: absUrl("/contact"), changeFrequency: "monthly", priority: 0.5 },
      { url: absUrl("/sources"), changeFrequency: "daily", priority: 0.5 },
      { url: absUrl("/methodology"), changeFrequency: "monthly", priority: 0.5 },
      { url: absUrl("/privacy"), changeFrequency: "yearly", priority: 0.3 },
      { url: absUrl("/terms"), changeFrequency: "yearly", priority: 0.3 },
    ] as const
  ).map((entry) => ({ ...entry, lastModified: now }));

  const { showInspiration } = await navRooms();
  const inspirationRooms: MetadataRoute.Sitemap = showInspiration
    ? [
        { url: absUrl("/inspiration"), changeFrequency: "daily" as const, priority: 0.9 },
        { url: absUrl("/inspiration/patterns"), changeFrequency: "weekly" as const, priority: 0.6 },
      ].map((entry) => ({ ...entry, lastModified: now }))
    : [];

  const topicRooms: MetadataRoute.Sitemap = TOPICS.map((topic) => ({
    url: absUrl(`/topics/${topicSlug(topic)}`),
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.85,
  }));

  // Exclude "Top News" (redirects/404s on /category/top-news) and low-signal "Other".
  const categoryRooms: MetadataRoute.Sitemap = NEWS_CATEGORIES.filter(
    (c) => c.id !== "Top News" && c.id !== "Other",
  ).map((category) => ({
    url: absUrl(`/category/${categorySlug(category.id)}`),
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));

  const sourceRooms: MetadataRoute.Sitemap = Object.keys(SOURCES).map((id) => ({
    url: absUrl(`/sources/${id}`),
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.65,
  }));

  let launchEntries: MetadataRoute.Sitemap = [];
  let trendEntries: MetadataRoute.Sitemap = [];
  let historyEntries: MetadataRoute.Sitemap = [];
  let storyEntries: MetadataRoute.Sitemap = [];
  let ideaEntries: MetadataRoute.Sitemap = [];
  let leaderEntries: MetadataRoute.Sitemap = [];
  let healthEntries: MetadataRoute.Sitemap = [];

  try {
    const [stories, people, launches, dailyFiles, globalBoard, ideas, dynamicHealth] =
      await Promise.all([
        readArchiveStories(),
        readPeople(),
        listPublicLaunches(),
        listDailyReports(),
        readTrendBoard("global"),
        readAllIdeas(),
        readDynamicHealthEntries(),
      ]);

    healthEntries = mergeHealthAtlasEntries(dynamicHealth).map((entry) => ({
      url: absUrl(`/health/${entry.slug}`),
      lastModified: new Date(`${entry.updatedAt}T12:00:00Z`),
      changeFrequency: "weekly" as const,
      priority: 0.88,
    }));

    launchEntries = launches.map((item) => ({
      url: absUrl(`/launch/${item.id}`),
      lastModified: new Date(item.createdAt),
      changeFrequency: "daily" as const,
      priority: 0.8,
    }));

    if (globalBoard?.items?.length) {
      trendEntries = globalBoard.items
        .filter(
          (i) =>
            !isDisallowedTrend(i.title) &&
            !isOffTopicTrend(i.title) &&
            isSafePublicRecord(i.title, i.summary),
        )
        .map((i) => ({
          url: absUrl(`/trends/${encodeURIComponent(i.key)}`),
          lastModified: new Date(globalBoard.generatedAt),
          changeFrequency: "hourly" as const,
          priority: 0.85,
        }));
    }

    historyEntries = dailyFiles
      .map((f) => f.replace("daily-", "").replace(".json", ""))
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .slice(0, 365)
      .map((date) => ({
        url: absUrl(`/history/${date}`),
        lastModified: new Date(`${date}T12:00:00Z`),
        changeFrequency: "monthly" as const,
        priority: 0.65,
      }));

    storyEntries = [...stories]
      .filter((s) => isSafePublicRecord(s.title, s.summary, s.url))
      .sort((a, b) => b.publishedAt - a.publishedAt)
      .slice(0, 2500)
      .map((story) => ({
        url: absUrl(storyPath(story)),
        lastModified: new Date(story.updatedAt || story.publishedAt),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      }));

    ideaEntries = [...ideas]
      .filter((idea) => isSafePublicRecord(idea.title, idea.problem, idea.description))
      .sort((a, b) => b.generatedAt - a.generatedAt)
      .slice(0, 10000)
      .map((idea) => ({
        url: absUrl(ideaPath(idea)),
        lastModified: new Date(idea.generatedAt),
        changeFrequency: "weekly" as const,
        priority: 0.8,
      }));

    leaderEntries = people
      .filter((p) => p.status === "ready")
      .map((person) => ({
        url: absUrl(`/inspiration/${person.id}`),
        lastModified: new Date(person.researchedAt || Date.now()),
        changeFrequency: "daily" as const,
        priority: 0.8,
      }));
  } catch {
    // Never 500 the sitemap on a cold/empty KV store.
  }

  return [
    ...staticRooms,
    ...healthEntries,
    ...inspirationRooms,
    ...topicRooms,
    ...categoryRooms,
    ...sourceRooms,
    ...trendEntries,
    ...launchEntries,
    ...historyEntries,
    ...leaderEntries,
    ...ideaEntries,
    ...storyEntries,
  ];
}
