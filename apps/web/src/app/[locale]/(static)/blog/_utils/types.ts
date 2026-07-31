import type {
  GetBlogPostBySlugQuery,
  GetBlogPostCollectionQuery,
  GetCategoryCollectionQuery,
  GetFeaturedBlogPostsQuery,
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

export type FeaturedBlogItem = NonNullable<
  NonNullable<
    NonNullable<
      NonNullable<
        GetFeaturedBlogPostsQuery["blogFeaturedCollection"]
      >["items"][number]
    >["articlesCollection"]
  >["items"][number]
>;
