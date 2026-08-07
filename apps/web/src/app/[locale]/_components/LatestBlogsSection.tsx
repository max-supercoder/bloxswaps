import {
  getAllBlogPosts,
  sortPostsByDate,
} from "@web/src/app/[locale]/(static)/blog/_utils";
import { getLocale, getTranslations } from "next-intl/server";
import LatestBlogsSectionCarousel from "./LatestBlogsSectionCarousel";

export default async function LatestBlogsSection() {
  const locale = await getLocale();
  const t = await getTranslations("PAGES.HOME_PAGE.LATEST_BLOGS_SECTION");

  // This carousel is one section of the home page, and it already renders nothing when there are
  // no posts — so an unreachable content API degrades the same way rather than failing the whole
  // page. Blog routes still throw, because there a missing API means there is no page at all.
  let allPosts: Awaited<ReturnType<typeof getAllBlogPosts>> = [];
  try {
    allPosts = await getAllBlogPosts(locale);
  } catch (error) {
    console.error("Latest blogs unavailable, hiding the section", error);
  }

  const latestPosts = sortPostsByDate(allPosts).slice(0, 9);

  if (latestPosts.length === 0) return null;

  return (
    <section className="h-fit w-full px-9 sm:px-16 xl:px-56 2xl:px-72">
      {/* Heading */}
      <div className="text-center mb-8">
        <h2 className="font-semibold text-2xl lg:text-3xl">
          {t.rich("HEADING", {
            accent: (chunks) => <span className="text-accent">{chunks}</span>,
          })}
        </h2>
        <p className="text-white/50 text-sm mt-1">{t("SUBTITLE")}</p>
      </div>

      {/* Carousel with arrows */}
      <LatestBlogsSectionCarousel
        posts={latestPosts}
        locale={locale}
        viewAllLabel={t("VIEW_ALL")}
      />
    </section>
  );
}
