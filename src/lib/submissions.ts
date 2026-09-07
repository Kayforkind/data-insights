import { contributorForCategories, type Contributor } from "./contributors";
import { topNews } from "./categories";
import type { GeneratedIdea, ReportEvent } from "./types";

/**
 * Desk submissions for a house contributor: stories whose primary section
 * they cover. Top News is a computed ranking, not an assigned section.
 */
export function storiesForContributor(
  stories: ReportEvent[],
  contributor: Contributor,
): ReportEvent[] {
  if (contributor.category === "Top News") {
    return topNews(stories, 40);
  }
  return stories
    .filter((s) => contributorForCategories(s.categories).id === contributor.id)
    .slice()
    .sort((a, b) => b.publishedAt - a.publishedAt);
}

/** Ideas sparked from this desk's stories, or tagged with the desk section. */
export function ideasForContributor(
  ideas: GeneratedIdea[],
  stories: ReportEvent[],
  contributor: Contributor,
): GeneratedIdea[] {
  const storyIds = new Set(storiesForContributor(stories, contributor).map((s) => s.id));
  return ideas
    .filter(
      (idea) =>
        storyIds.has(idea.storyId) || idea.categories.includes(contributor.category),
    )
    .slice()
    .sort((a, b) => b.generatedAt - a.generatedAt);
}
