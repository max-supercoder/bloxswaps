import type {
  GetBlogPostBySlugQuery,
  GetBlogPostCollectionQuery,
  GetBlogPostsByCategoryQuery,
  GetCategoryCollectionQuery,
} from "@web/src/lib/contentful/__generated/sdk";

export type BlogPageItem = NonNullable<
  GetBlogPostBySlugQuery["blogCollection"]
>["items"][number];

export type BlogCollectionItem = NonNullable<
  NonNullable<GetBlogPostCollectionQuery["blogCollection"]>["items"][number]
>;

// Posts reached through a category's linkedFrom, where the entry union is
// narrowed to the Blog member (same narrowing as isBlogPost in ./index).
export type CategoryPostItem = Extract<
  NonNullable<
    NonNullable<
      NonNullable<
        NonNullable<
          GetBlogPostsByCategoryQuery["categoryCollection"]
        >["items"][number]
      >["linkedFrom"]
    >["entryCollection"]
  >["items"][number],
  { __typename?: "Blog" }
>;

export type RelatedPostItem = CategoryPostItem & { slug: string };

export type CategoryCollectionItem = NonNullable<
  NonNullable<GetCategoryCollectionQuery["categoryCollection"]>["items"][number]
>;
