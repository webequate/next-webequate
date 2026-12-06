import type { Project } from "@/types/project";

// mainImage may be one path or a list of paths. Always hand back a list,
// skipping blank entries.
export function projectImages(project: Pick<Project, "mainImage">): string[] {
  const { mainImage } = project;
  const list = Array.isArray(mainImage) ? mainImage : [mainImage];
  return list.filter((src) => typeof src === "string" && src.trim() !== "");
}
