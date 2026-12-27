import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { generateSeoMetadata } from "@/lib/seo";
import { allTags, projectsWithTag, tagSlug } from "@/lib/tags";
import basics from "@/data/basics.json";
import projectsData from "@/data/projects.json";
import Header from "@/components/Header";
import Heading from "@/components/Heading";
import ProjectGrid from "@/components/ProjectGrid";
import Footer from "@/components/Footer";
import PageTransition from "@/components/PageTransition";
import type { Project } from "@/types/project";

type TagPageProps = {
  params: Promise<{ tag: string }>;
};

const activeProjects: Project[] = projectsData
  .filter((project) => project.status?.active)
  .sort(
    (a, b) => (a.status?.activeOrder ?? 0) - (b.status?.activeOrder ?? 0),
  );

const findTag = (slug: string) =>
  allTags(activeProjects).find((tag) => tagSlug(tag) === slug);

export const generateStaticParams = async () =>
  allTags(activeProjects).map((tag) => ({ tag: tagSlug(tag) }));

export const generateMetadata = async ({
  params,
}: TagPageProps): Promise<Metadata> => {
  const { tag: slug } = await params;
  const tag = findTag(slug);

  if (!tag) {
    return {};
  }

  return generateSeoMetadata({
    title: `${tag} Projects | WebEquate`,
    description: `WebEquate portfolio projects tagged ${tag}.`,
    path: `/projects/tag/${slug}`,
    // These pages repeat the /projects grid, so keep them out of search results.
    robots: { index: false },
  });
};

const TagPage = async ({ params }: TagPageProps) => {
  const { tag: slug } = await params;
  const tag = findTag(slug);

  if (!tag) {
    notFound();
  }

  return (
    <div className="mx-auto">
      <Header socialLink={basics.socialLinks[0]} />

      <PageTransition>
        <div className="text-base text-dark-2 dark:text-light-2">
          <Heading text={`Projects tagged “${tag}”`} />
          <ProjectGrid
            projects={projectsWithTag(activeProjects, slug)}
            path="projects"
          />
          <p className="mt-6 md:mt-10 text-center">
            <Link
              href="/projects"
              className="hover:text-accent-dark dark:hover:text-accent-light"
            >
              View all projects
            </Link>
          </p>
        </div>
      </PageTransition>

      <Footer name={basics.name} socialLinks={basics.socialLinks} />
    </div>
  );
};

export default TagPage;
