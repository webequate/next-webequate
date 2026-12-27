import { describe, it, expect } from "vitest";
import { allTags, parseTags, projectsWithTag, tagSlug } from "@/lib/tags";

const PROJECTS = [
  { id: "one", tags: "React, Next.js" },
  { id: "two", tags: "react, Social Media" },
  { id: "three", tags: "" },
];

describe("parseTags", () => {
  it("splits on commas, trims, and skips blanks", () => {
    expect(parseTags("React,Next.js ,  , TypeScript")).toEqual([
      "React",
      "Next.js",
      "TypeScript",
    ]);
    expect(parseTags("")).toEqual([]);
  });
});

describe("tagSlug", () => {
  it("makes URL-safe slugs", () => {
    expect(tagSlug("Next.js")).toBe("next-js");
    expect(tagSlug("Web Development")).toBe("web-development");
  });

  it("keeps C, C++ and C# distinct", () => {
    expect(new Set(["C", "C++", "C#"].map(tagSlug)).size).toBe(3);
  });
});

describe("allTags", () => {
  it("lists each tag once, ignoring case", () => {
    expect(allTags(PROJECTS)).toEqual(["React", "Next.js", "Social Media"]);
  });
});

describe("projectsWithTag", () => {
  it("returns every project with the tag, in order", () => {
    expect(projectsWithTag(PROJECTS, "react").map((p) => p.id)).toEqual([
      "one",
      "two",
    ]);
  });

  it("matches whole tags only", () => {
    expect(projectsWithTag(PROJECTS, "social")).toEqual([]);
  });
});
