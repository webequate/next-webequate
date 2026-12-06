"use client";

import Image from "next/image";
import { useState } from "react";
import { useSwipeable } from "react-swipeable";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";

interface ProjectImageCarouselProps {
  images: string[];
  name: string;
  // Called when the visitor swipes past the first or last image, so the
  // page can move on to the previous or next project.
  onSwipePastStart?: () => void;
  onSwipePastEnd?: () => void;
}

// The chevrons sit at the edges of the content area, close to the image,
// so the image gives up as little width as possible.
const chevronClass = "shrink-0 text-lg sm:text-2xl lg:text-5xl";
// The chevron icons are drawn in a box wider than the chevron itself.
// Trim the box to the chevron's own width so the visible chevron sits
// right at the edge, where a single image's edge would be.
const chevronIconClass = "w-[0.625em]";

const ProjectImageCarousel: React.FC<ProjectImageCarouselProps> = ({
  images,
  name,
  onSwipePastStart,
  onSwipePastEnd,
}) => {
  const [current, setCurrent] = useState(0);
  const count = images.length;
  const hasMultiple = count > 1;
  const hasPrev = current > 0;
  const hasNext = current < count - 1;

  const showPrev = () => setCurrent((i) => Math.max(i - 1, 0));
  const showNext = () => setCurrent((i) => Math.min(i + 1, count - 1));

  const handlers = useSwipeable({
    onSwipedLeft: () => (hasNext ? showNext() : onSwipePastEnd?.()),
    onSwipedRight: () => (hasPrev ? showPrev() : onSwipePastStart?.()),
    preventScrollOnSwipe: true,
    trackTouch: true,
    trackMouse: false,
  });

  if (count === 0) return null;

  const image = (
    <Image
      key={images[current]}
      src={`/${images[current]}`}
      alt={hasMultiple ? `${name} - image ${current + 1} of ${count}` : name}
      width={1022}
      height={662}
      priority={current === 0}
      sizes="(max-width: 1022px) 100vw, 1022px"
      className="mx-auto w-full max-w-[1022px] h-auto ring-1 ring-dark-3 dark:ring-light-3"
    />
  );

  if (!hasMultiple) {
    return (
      <div {...handlers} className="mb-4">
        {image}
      </div>
    );
  }

  return (
    <div className="mb-4">
      <div {...handlers} className="flex items-center justify-center">
        <button
          type="button"
          onClick={showPrev}
          disabled={!hasPrev}
          aria-label="Previous image"
          className={`${chevronClass} mr-2 sm:mr-3 sm:hover:text-accent-dark sm:dark:hover:text-accent-light disabled:invisible`}
        >
          <FaChevronLeft aria-hidden="true" className={chevronIconClass} />
        </button>
        <div className="min-w-0 flex-1 max-w-[1022px]">{image}</div>
        <button
          type="button"
          onClick={showNext}
          disabled={!hasNext}
          aria-label="Next image"
          className={`${chevronClass} ml-2 sm:ml-3 sm:hover:text-accent-dark sm:dark:hover:text-accent-light disabled:invisible`}
        >
          <FaChevronRight aria-hidden="true" className={chevronIconClass} />
        </button>
      </div>
      <div className="flex justify-center mt-3 space-x-2">
        {images.map((_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => setCurrent(index)}
            aria-label={`Show image ${index + 1} of ${count}`}
            aria-current={index === current ? "true" : undefined}
            className={`w-4 h-4 rounded-full ${
              index === current
                ? "bg-accent-dark dark:bg-accent-light"
                : "bg-dark-3 dark:bg-light-3 hover:bg-accent-dark/50 dark:hover:bg-accent-light/50"
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export default ProjectImageCarousel;
