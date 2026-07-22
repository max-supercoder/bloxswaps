import type {
  GetBlogPostBySlugQuery,
  GetBlogPostCollectionQuery,
  GetCategoryCollectionQuery,
} from "@web/src/lib/contentful/__generated/sdk";

export type BlogPageItem = NonNullable<
  GetBlogPostBySlugQuery["blogCollection"]
>["items"][number];

export type BlogCollectionItem = NonNullable<
  NonNullable<GetBlogPostCollectionQuery["blogCollection"]>["items"][number]
>;

export type CategoryCollectionItem = NonNullable<
  NonNullable<GetCategoryCollectionQuery["categoryCollection"]>["items"][number]
>;
