// components/ProjectFooter.tsx
import TagLink from "@/components/TagLink";
import ExternalLink from "@/components/ExternalLink";
import ScreenshotLink from "@/components/ScreenshotLink";
import { parseTags } from "@/lib/tags";

interface ProjectFooterProps {
  description: string;
  tags: string;
  details?: string;
  link?: string;
  path?: string;
  mobile?: string;
  tablet?: string;
  laptop?: string;
  desktop?: string;
}

const ProjectFooter: React.FC<ProjectFooterProps> = ({
  description,
  tags,
  details,
  link,
  path,
  mobile,
  tablet,
  laptop,
  desktop,
}) => {
  const splitTags = parseTags(tags);
  return (
    <div className="text-base text-center items-center mx-auto">
      <p className="mb-4 md:mb-6">{description}</p>
      {splitTags.length > 0 && (
        <div className="flex flex-wrap mx-auto justify-center items-center gap-y-2 mb-4 md:mb-6">
          <div className="hidden md:flex md:mr-6">Tags: </div>
          {splitTags.map((tag, index) => (
            <TagLink key={index} name={tag} />
          ))}
        </div>
      )}
      {(details || link) && (
        <div className="flex flex-wrap mx-auto justify-center items-center gap-y-2 mb-4 md:mb-6">
          <div className="hidden md:flex md:mr-6">Links: </div>
          {link && <ExternalLink name="Live Site" url={link} />}
          {details && <ExternalLink name="Further Details" url={details} />}
        </div>
      )}
      {path && (
        <div className="flex flex-wrap mx-auto justify-center items-center gap-y-2 mb-4 md:mb-6">
          <div className="hidden md:flex md:mr-6">Screenshots: </div>
          {mobile && <ScreenshotLink name="Mobile" path={path} url={mobile} />}
          {tablet && <ScreenshotLink name="Tablet" path={path} url={tablet} />}
          {laptop && <ScreenshotLink name="Laptop" path={path} url={laptop} />}
          {desktop && (
            <ScreenshotLink name="Desktop" path={path} url={desktop} />
          )}
        </div>
      )}
    </div>
  );
};

export default ProjectFooter;
