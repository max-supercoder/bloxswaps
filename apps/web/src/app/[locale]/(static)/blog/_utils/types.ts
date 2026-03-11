import type { GetBlogPostBySlugQuery } from "@web/src/lib/contentful/__generated/sdk";

export type BlogPageItem = NonNullable<
  GetBlogPostBySlugQuery["blogCollection"]
>["items"][number];
