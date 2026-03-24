import type {
  GetBlogPostBySlugQuery,
  GetBlogPostCollectionQuery,
} from "@web/src/lib/contentful/__generated/sdk";

export type BlogPageItem = NonNullable<
  GetBlogPostBySlugQuery["blogCollection"]
>["items"][number];

export type BlogCollectionItem = NonNullable<
  NonNullable<GetBlogPostCollectionQuery["blogCollection"]>["items"][number]
>;
