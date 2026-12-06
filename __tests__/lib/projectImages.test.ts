import { describe, it, expect } from "vitest";
import { projectImages } from "@/lib/projectImages";

describe("projectImages", () => {
  it("wraps a single image path in a list", () => {
    expect(projectImages({ mainImage: "images/a.jpg" })).toEqual([
      "images/a.jpg",
    ]);
  });

  it("keeps a list of image paths in order", () => {
    expect(
      projectImages({ mainImage: ["images/a.jpg", "images/b.jpg"] })
    ).toEqual(["images/a.jpg", "images/b.jpg"]);
  });

  it("skips blank entries", () => {
    expect(projectImages({ mainImage: ["images/a.jpg", "", "  "] })).toEqual([
      "images/a.jpg",
    ]);
    expect(projectImages({ mainImage: "" })).toEqual([]);
  });
});
