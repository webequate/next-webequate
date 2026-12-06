import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProjectImageCarousel from "@/components/ProjectImageCarousel";

const IMAGES = ["images/a.jpg", "images/b.jpg", "images/c.jpg"];

const shownImage = () => screen.getByRole("img");

describe("ProjectImageCarousel", () => {
  describe("with one image", () => {
    it("shows the image with the project name as alt text", () => {
      render(<ProjectImageCarousel images={["images/a.jpg"]} name="Acme" />);
      expect(shownImage()).toHaveAttribute("src", "/images/a.jpg");
      expect(shownImage()).toHaveAttribute("alt", "Acme");
    });

    it("shows no arrows or dots", () => {
      render(<ProjectImageCarousel images={["images/a.jpg"]} name="Acme" />);
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
  });

  it("renders nothing when there are no images", () => {
    const { container } = render(
      <ProjectImageCarousel images={[]} name="Acme" />
    );
    expect(container).toBeEmptyDOMElement();
  });

  describe("with several images", () => {
    it("starts on the first image", () => {
      render(<ProjectImageCarousel images={IMAGES} name="Acme" />);
      expect(shownImage()).toHaveAttribute("src", "/images/a.jpg");
      expect(shownImage()).toHaveAttribute("alt", "Acme - image 1 of 3");
    });

    it("shows one dot per image, with the current one marked", () => {
      render(<ProjectImageCarousel images={IMAGES} name="Acme" />);
      const dots = screen.getAllByRole("button", { name: /^Show image/ });
      expect(dots).toHaveLength(3);
      expect(dots[0]).toHaveAttribute("aria-current", "true");
      expect(dots[1]).not.toHaveAttribute("aria-current");
      expect(dots[2]).not.toHaveAttribute("aria-current");
    });

    it("moves forward and back with the arrows", async () => {
      const user = userEvent.setup();
      render(<ProjectImageCarousel images={IMAGES} name="Acme" />);
      await user.click(screen.getByRole("button", { name: "Next image" }));
      expect(shownImage()).toHaveAttribute("src", "/images/b.jpg");
      expect(
        screen.getByRole("button", { name: "Show image 2 of 3" })
      ).toHaveAttribute("aria-current", "true");
      await user.click(screen.getByRole("button", { name: "Previous image" }));
      expect(shownImage()).toHaveAttribute("src", "/images/a.jpg");
    });

    it("jumps straight to an image when its dot is clicked", async () => {
      const user = userEvent.setup();
      render(<ProjectImageCarousel images={IMAGES} name="Acme" />);
      await user.click(
        screen.getByRole("button", { name: "Show image 3 of 3" })
      );
      expect(shownImage()).toHaveAttribute("src", "/images/c.jpg");
      expect(shownImage()).toHaveAttribute("alt", "Acme - image 3 of 3");
      expect(
        screen.getByRole("button", { name: "Show image 1 of 3" })
      ).not.toHaveAttribute("aria-current");
    });

    it("disables Previous on the first image and Next on the last", async () => {
      const user = userEvent.setup();
      render(<ProjectImageCarousel images={IMAGES} name="Acme" />);
      expect(
        screen.getByRole("button", { name: "Previous image" })
      ).toBeDisabled();
      expect(screen.getByRole("button", { name: "Next image" })).toBeEnabled();
      await user.click(
        screen.getByRole("button", { name: "Show image 3 of 3" })
      );
      expect(
        screen.getByRole("button", { name: "Previous image" })
      ).toBeEnabled();
      expect(screen.getByRole("button", { name: "Next image" })).toBeDisabled();
    });
  });
});
