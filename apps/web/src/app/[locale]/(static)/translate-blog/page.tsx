import { getContentfulClient } from "@web/src/lib/contentful/contentfulClient";
import type { Metadata } from "next";
import TranslateDashboard from "./_components/TranslateDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Translate Blogs",
  robots: { index: false, follow: false },
};

export default async function TranslateBlogPage() {
  const client = getContentfulClient({ preview: false });
  const result = await client.GetBlogPostCollection({
    limit: 100,
    preview: false,
    locale: "en",
  });

  const blogs = (result.blogCollection?.items ?? [])
    .filter(Boolean)
    .map((b) => ({
      id: b?.sys.id ?? "",
      title: b?.title ?? "Untitled",
      slug: b?.slug ?? "",
      firstPublishedAt: (b?.sys.firstPublishedAt as string) ?? null,
    }));

  return <TranslateDashboard blogs={blogs} />;
}
