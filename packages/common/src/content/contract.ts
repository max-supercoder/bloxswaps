import type {
  Author,
  Banner,
  Category,
  CategoryTranslation,
  Faq,
  FaqTranslation,
  Page,
  PageTranslation,
  Post,
  PostTranslation,
  Redirect,
  Tag,
} from "@bloxswaps/cms-database";

/**
 * The shapes the eleven `GET /content/*` endpoints serve. Written down so the mappers below them
 * can be annotated with what they promise, which is what turns "adding a column must not widen the
 * public contract" from a comment into a compile error.
 *
 * `scripts/check-contract.mjs` asserts the same field lists against a running server. Both exist on
 * purpose: this one fails at build time on the shape a mapper *returns*, that one fails on what an
 * endpoint actually *serves*, and only the second can catch a route wiring the wrong payload.
 *
 * Field types come from the Prisma models rather than bare primitives, so a column that changes
 * type surfaces here rather than at whichever consumer parsed it.
 */

export interface ContentAuthor {
  id: Author["id"];
  slug: Author["slug"];
  name: Author["name"];
  title: Author["title"];
  bio: Author["bio"];
  avatarUrl: Author["avatarUrl"];
  socialLinks: Author["socialLinks"];
}

/// A category as it hangs off a post: no translations and no count, because the post query loads
/// neither.
export interface ContentCategorySummary {
  id: Category["id"];
  slug: Category["slug"];
  name: Category["name"];
  featuredImageUrl: Category["featuredImageUrl"];
  iconUrl: Category["iconUrl"];
}

export interface ContentCategoryTranslation {
  locale: CategoryTranslation["locale"];
  name: CategoryTranslation["name"];
  pageDescription: CategoryTranslation["pageDescription"];
  metaTitle: CategoryTranslation["metaTitle"];
  metaDescription: CategoryTranslation["metaDescription"];
}

export interface ContentCategory extends ContentCategorySummary {
  translations: ContentCategoryTranslation[];
  postCount: number;
}

export interface ContentTagSummary {
  id: Tag["id"];
  slug: Tag["slug"];
  name: Tag["name"];
}

export interface ContentTag extends ContentTagSummary {
  postCount: number;
}

export interface ContentBanner {
  id: Banner["id"];
  anchorText: Banner["anchorText"];
  linkUrl: Banner["linkUrl"];
  imageUrl: Banner["imageUrl"];
  heading: Banner["heading"];
  body: Banner["body"];
}

export interface ContentRedirect {
  id: Redirect["id"];
  fromPath: Redirect["fromPath"];
  toPath: Redirect["toPath"];
  statusCode: Redirect["statusCode"];
  createdAt: Redirect["createdAt"];
}

/// A blog card. `locale` is the translation it was rendered from, which is not always the locale
/// that was asked for — an English-only post falls back rather than disappearing.
export interface ContentPostCard {
  id: Post["id"];
  locale: PostTranslation["locale"];
  slug: PostTranslation["slug"];
  title: PostTranslation["title"];
  excerpt: PostTranslation["excerpt"];
  featuredImageUrl: Post["featuredImageUrl"];
  featuredImageAlt: Post["featuredImageAlt"];
  isFeatured: Post["isFeatured"];
  publishedAt: Post["publishedAt"];
  authors: ContentAuthor[];
  category: ContentCategorySummary;
}

/// Every locale a post is readable in, for hreflang. Slugs only — the bodies are not needed to
/// print a list of URLs.
export interface ContentPostAlternate {
  locale: PostTranslation["locale"];
  slug: PostTranslation["slug"];
}

export interface ContentPost extends ContentPostCard {
  body: PostTranslation["body"];
  metaTitle: PostTranslation["metaTitle"];
  metaDescription: PostTranslation["metaDescription"];
  tags: ContentTagSummary[];
  banners: ContentBanner[];
  alternates: ContentPostAlternate[];
  /// Same block and same toggle as a page's, so an article and a value page cannot disagree about
  /// what a FAQ section is or whether it emits schema.
  faqSchema: boolean;
  faqHeading: PostTranslation["faqHeading"];
  faqs: ContentFaq[];
}

export interface ContentListMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ContentPostList {
  items: ContentPostCard[];
  meta: ContentListMeta;
}

export interface ContentFaq {
  id: Faq["id"];
  question: FaqTranslation["question"];
  answer: FaqTranslation["answer"];
}

/// Null copy is an ordinary answer here: a page with no translation in the locale renders the copy
/// its route ships with, so the endpoint says so rather than 404ing.
export interface ContentPage {
  path: Page["path"];
  locale: PageTranslation["locale"];
  faqSchema: boolean;
  body: PageTranslation["body"] | null;
  metaTitle: PageTranslation["metaTitle"];
  metaDescription: PageTranslation["metaDescription"];
  /// Null means the route prints its own wording — the field is an override, not a requirement.
  faqHeading: PageTranslation["faqHeading"];
  faqs: ContentFaq[];
}
