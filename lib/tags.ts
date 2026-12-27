import type { Project } from "@/types/project";

// Project tags are stored as one comma-separated string.
export function parseTags(tags: string): string[] {
  return tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

// URL segment for a tag: "Next.js" -> "next-js", "Web Development" ->
// "web-development". "+" and "#" are spelled out so C, C++ and C# stay distinct.
export function tagSlug(tag: string): string {
  return tag
    .toLowerCase()
    .replace(/\+/g, "-plus")
    .replace(/#/g, "-sharp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Every distinct tag in the given projects, one per slug.
export function allTags(projects: Pick<Project, "tags">[]): string[] {
  const bySlug = new Map<string, string>();
  for (const tag of projects.flatMap((project) => parseTags(project.tags))) {
    const slug = tagSlug(tag);
    if (!bySlug.has(slug)) bySlug.set(slug, tag);
  }
  return [...bySlug.values()];
}

export function projectsWithTag<T extends Pick<Project, "tags">>(
  projects: T[],
  slug: string,
): T[] {
  return projects.filter((project) =>
    parseTags(project.tags).some((tag) => tagSlug(tag) === slug),
  );
}
