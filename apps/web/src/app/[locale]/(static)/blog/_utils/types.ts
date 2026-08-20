import type {
  GetBlogPostBySlugQuery,
  GetBlogPostCollectionQuery,
  GetBlogPostsByCategoryQuery,
  GetCategoryCollectionQuery,
  GetFeaturedBlogPostsQuery,
  GetTagCollectionQuery,
} from "@web/src/lib/contentful/__generated/sdk";

export type BlogPageItem = NonNullable<
  GetBlogPostBySlugQuery["blogCollection"]
>["items"][number];

export type BlogBodyLinks = NonNullable<
  NonNullable<BlogPageItem>["body"]
>["links"];

type BlogCta = Extract<
  NonNullable<NonNullable<BlogBodyLinks>["entries"]["block"][number]>,
  { __typename: "Cta" }
>;

// A CTA renders only once it can produce a headline, a label and a destination.
export type ResolvedArticleCta = BlogCta & {
  title: NonNullable<BlogCta["title"]>;
  buttonLabel: NonNullable<BlogCta["buttonLabel"]>;
  url: NonNullable<BlogCta["url"]>;
};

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

export type TagCollectionItem = NonNullable<
  NonNullable<GetTagCollectionQuery["tagCollection"]>["items"][number]
>;

type BlogPostTag = NonNullable<
  NonNullable<NonNullable<BlogPageItem>["tagsCollection"]>["items"][number]
>;

// A tag renders as a chip only once it can produce a label and a link.
export type ResolvedPostTag = BlogPostTag & {
  title: NonNullable<BlogPostTag["title"]>;
  slug: NonNullable<BlogPostTag["slug"]>;
};

type BlogPostAuthor = NonNullable<NonNullable<BlogPageItem>["author"]>;

// The byline and the bio block both need a name — it links the author page.
export type ResolvedPostAuthor = BlogPostAuthor & {
  name: NonNullable<BlogPostAuthor["name"]>;
};

type BlogFaqItem = NonNullable<
  NonNullable<NonNullable<BlogPageItem>["faqCollection"]>["items"][number]
>;

export type ResolvedFaqItem = BlogFaqItem & {
  question: NonNullable<BlogFaqItem["question"]>;
  answer: NonNullable<BlogFaqItem["answer"]>;
};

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
