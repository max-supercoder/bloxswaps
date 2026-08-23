import type { GraphQLClient, RequestOptions } from "graphql-request";
import gql from "graphql-tag";
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = {
  [K in keyof T]: T[K];
};
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & {
  [SubKey in K]?: Maybe<T[SubKey]>;
};
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & {
  [SubKey in K]: Maybe<T[SubKey]>;
};
export type MakeEmpty<
  T extends { [key: string]: unknown },
  K extends keyof T,
> = { [_ in K]?: never };
export type Incremental<T> =
  | T
  | {
      [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never;
    };
type GraphQLClientRequestHeaders = RequestOptions["requestHeaders"];
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string };
  String: { input: string; output: string };
  Boolean: { input: boolean; output: boolean };
  Int: { input: number; output: number };
  Float: { input: number; output: number };
  DateTime: { input: any; output: any };
  Dimension: { input: any; output: any };
  HexColor: { input: any; output: any };
  JSON: { input: any; output: any };
  Quality: { input: any; output: any };
};

/** Represents a binary file in a space. An asset can be any file type. */
export type Asset = _Node & {
  __typename?: "Asset";
  _id: Scalars["ID"]["output"];
  contentType?: Maybe<Scalars["String"]["output"]>;
  contentfulMetadata: ContentfulMetadata;
  description?: Maybe<Scalars["String"]["output"]>;
  fileName?: Maybe<Scalars["String"]["output"]>;
  height?: Maybe<Scalars["Int"]["output"]>;
  linkedFrom?: Maybe<AssetLinkingCollections>;
  size?: Maybe<Scalars["Int"]["output"]>;
  sys: Sys;
  title?: Maybe<Scalars["String"]["output"]>;
  url?: Maybe<Scalars["String"]["output"]>;
  width?: Maybe<Scalars["Int"]["output"]>;
};

/** Represents a binary file in a space. An asset can be any file type. */
export type AssetContentTypeArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** Represents a binary file in a space. An asset can be any file type. */
export type AssetDescriptionArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** Represents a binary file in a space. An asset can be any file type. */
export type AssetFileNameArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** Represents a binary file in a space. An asset can be any file type. */
export type AssetHeightArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** Represents a binary file in a space. An asset can be any file type. */
export type AssetLinkedFromArgs = {
  allowedLocales?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

/** Represents a binary file in a space. An asset can be any file type. */
export type AssetSizeArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** Represents a binary file in a space. An asset can be any file type. */
export type AssetTitleArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** Represents a binary file in a space. An asset can be any file type. */
export type AssetUrlArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  transform?: InputMaybe<ImageTransformOptions>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** Represents a binary file in a space. An asset can be any file type. */
export type AssetWidthArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetCollection = {
  __typename?: "AssetCollection";
  items: Array<Maybe<Asset>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type AssetCursorCollection = {
  __typename?: "AssetCursorCollection";
  items: Array<Maybe<Asset>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export type AssetFilter = {
  AND?: InputMaybe<Array<InputMaybe<AssetFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<AssetFilter>>>;
  contentType?: InputMaybe<Scalars["String"]["input"]>;
  contentType_contains?: InputMaybe<Scalars["String"]["input"]>;
  contentType_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  contentType_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  contentType_not?: InputMaybe<Scalars["String"]["input"]>;
  contentType_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  contentType_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  description?: InputMaybe<Scalars["String"]["input"]>;
  description_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  description_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  description_not?: InputMaybe<Scalars["String"]["input"]>;
  description_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  fileName?: InputMaybe<Scalars["String"]["input"]>;
  fileName_contains?: InputMaybe<Scalars["String"]["input"]>;
  fileName_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  fileName_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  fileName_not?: InputMaybe<Scalars["String"]["input"]>;
  fileName_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  fileName_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  height?: InputMaybe<Scalars["Int"]["input"]>;
  height_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  height_gt?: InputMaybe<Scalars["Int"]["input"]>;
  height_gte?: InputMaybe<Scalars["Int"]["input"]>;
  height_in?: InputMaybe<Array<InputMaybe<Scalars["Int"]["input"]>>>;
  height_lt?: InputMaybe<Scalars["Int"]["input"]>;
  height_lte?: InputMaybe<Scalars["Int"]["input"]>;
  height_not?: InputMaybe<Scalars["Int"]["input"]>;
  height_not_in?: InputMaybe<Array<InputMaybe<Scalars["Int"]["input"]>>>;
  size?: InputMaybe<Scalars["Int"]["input"]>;
  size_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  size_gt?: InputMaybe<Scalars["Int"]["input"]>;
  size_gte?: InputMaybe<Scalars["Int"]["input"]>;
  size_in?: InputMaybe<Array<InputMaybe<Scalars["Int"]["input"]>>>;
  size_lt?: InputMaybe<Scalars["Int"]["input"]>;
  size_lte?: InputMaybe<Scalars["Int"]["input"]>;
  size_not?: InputMaybe<Scalars["Int"]["input"]>;
  size_not_in?: InputMaybe<Array<InputMaybe<Scalars["Int"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
  title?: InputMaybe<Scalars["String"]["input"]>;
  title_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  title_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  title_not?: InputMaybe<Scalars["String"]["input"]>;
  title_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  url?: InputMaybe<Scalars["String"]["input"]>;
  url_contains?: InputMaybe<Scalars["String"]["input"]>;
  url_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  url_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  url_not?: InputMaybe<Scalars["String"]["input"]>;
  url_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  url_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  width?: InputMaybe<Scalars["Int"]["input"]>;
  width_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  width_gt?: InputMaybe<Scalars["Int"]["input"]>;
  width_gte?: InputMaybe<Scalars["Int"]["input"]>;
  width_in?: InputMaybe<Array<InputMaybe<Scalars["Int"]["input"]>>>;
  width_lt?: InputMaybe<Scalars["Int"]["input"]>;
  width_lte?: InputMaybe<Scalars["Int"]["input"]>;
  width_not?: InputMaybe<Scalars["Int"]["input"]>;
  width_not_in?: InputMaybe<Array<InputMaybe<Scalars["Int"]["input"]>>>;
};

export type AssetLinkingCollections = {
  __typename?: "AssetLinkingCollections";
  authorCollection?: Maybe<AuthorCollection>;
  authorCursorCollection?: Maybe<AuthorCursorCollection>;
  blogCollection?: Maybe<BlogCollection>;
  blogCursorCollection?: Maybe<BlogCursorCollection>;
  categoryCollection?: Maybe<CategoryCollection>;
  categoryCursorCollection?: Maybe<CategoryCursorCollection>;
  ctaCollection?: Maybe<CtaCollection>;
  ctaCursorCollection?: Maybe<CtaCursorCollection>;
  entryCollection?: Maybe<EntryCollection>;
  entryCursorCollection?: Maybe<EntryCursorCollection>;
  tagCollection?: Maybe<TagCollection>;
  tagCursorCollection?: Maybe<TagCursorCollection>;
};

export type AssetLinkingCollectionsAuthorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsAuthorCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsBlogCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsBlogCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsCategoryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsCategoryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsCtaCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsCtaCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsEntryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsEntryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsTagCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AssetLinkingCollectionsTagCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export enum AssetOrder {
  ContentTypeAsc = "contentType_ASC",
  ContentTypeDesc = "contentType_DESC",
  FileNameAsc = "fileName_ASC",
  FileNameDesc = "fileName_DESC",
  HeightAsc = "height_ASC",
  HeightDesc = "height_DESC",
  SizeAsc = "size_ASC",
  SizeDesc = "size_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  UrlAsc = "url_ASC",
  UrlDesc = "url_DESC",
  WidthAsc = "width_ASC",
  WidthDesc = "width_DESC",
}

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type Author = Entry &
  _Node & {
    __typename?: "Author";
    _id: Scalars["ID"]["output"];
    alternatesCollection?: Maybe<AuthorAlternatesCollection>;
    alternatesCursorCollection?: Maybe<AuthorAlternatesCursorCollection>;
    bio?: Maybe<Scalars["String"]["output"]>;
    contentfulMetadata: ContentfulMetadata;
    internalName?: Maybe<Scalars["String"]["output"]>;
    jobTitle?: Maybe<Scalars["String"]["output"]>;
    language?: Maybe<Locale>;
    linkedFrom?: Maybe<AuthorLinkingCollections>;
    name?: Maybe<Scalars["String"]["output"]>;
    profileImage?: Maybe<Asset>;
    seoMetaDescription?: Maybe<Scalars["String"]["output"]>;
    seoMetaTitle?: Maybe<Scalars["String"]["output"]>;
    socialLinks?: Maybe<Array<Maybe<Scalars["String"]["output"]>>>;
    sys: Sys;
  };

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorAlternatesCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<AuthorAlternatesCollectionOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<AuthorFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorAlternatesCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<AuthorAlternatesCursorCollectionOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<AuthorFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorBioArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorInternalNameArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorJobTitleArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorLanguageArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<LocaleFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorLinkedFromArgs = {
  allowedLocales?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorNameArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorProfileImageArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorSeoMetaDescriptionArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorSeoMetaTitleArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/author) */
export type AuthorSocialLinksArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AuthorAlternatesCollection = {
  __typename?: "AuthorAlternatesCollection";
  items: Array<Maybe<Author>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export enum AuthorAlternatesCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  JobTitleAsc = "jobTitle_ASC",
  JobTitleDesc = "jobTitle_DESC",
  NameAsc = "name_ASC",
  NameDesc = "name_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export type AuthorAlternatesCursorCollection = {
  __typename?: "AuthorAlternatesCursorCollection";
  items: Array<Maybe<Author>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export enum AuthorAlternatesCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  JobTitleAsc = "jobTitle_ASC",
  JobTitleDesc = "jobTitle_DESC",
  NameAsc = "name_ASC",
  NameDesc = "name_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export type AuthorCollection = {
  __typename?: "AuthorCollection";
  items: Array<Maybe<Author>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type AuthorCursorCollection = {
  __typename?: "AuthorCursorCollection";
  items: Array<Maybe<Author>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export type AuthorFilter = {
  AND?: InputMaybe<Array<InputMaybe<AuthorFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<AuthorFilter>>>;
  alternates?: InputMaybe<CfAuthorNestedFilter>;
  alternatesCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  bio?: InputMaybe<Scalars["String"]["input"]>;
  bio_contains?: InputMaybe<Scalars["String"]["input"]>;
  bio_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  bio_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  bio_not?: InputMaybe<Scalars["String"]["input"]>;
  bio_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  bio_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  internalName?: InputMaybe<Scalars["String"]["input"]>;
  internalName_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  internalName_not?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  jobTitle?: InputMaybe<Scalars["String"]["input"]>;
  jobTitle_contains?: InputMaybe<Scalars["String"]["input"]>;
  jobTitle_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  jobTitle_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  jobTitle_not?: InputMaybe<Scalars["String"]["input"]>;
  jobTitle_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  jobTitle_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  language?: InputMaybe<CfLocaleNestedFilter>;
  language_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  name_contains?: InputMaybe<Scalars["String"]["input"]>;
  name_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  name_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  name_not?: InputMaybe<Scalars["String"]["input"]>;
  name_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  name_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  profileImage_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaDescription?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaDescription_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  seoMetaDescription_not?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  seoMetaTitle?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaTitle_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  seoMetaTitle_not?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  socialLinks_contains_all?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  socialLinks_contains_none?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  socialLinks_contains_some?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  socialLinks_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  sys?: InputMaybe<SysFilter>;
};

export type AuthorLinkingCollections = {
  __typename?: "AuthorLinkingCollections";
  authorCollection?: Maybe<AuthorCollection>;
  authorCursorCollection?: Maybe<AuthorCursorCollection>;
  blogCollection?: Maybe<BlogCollection>;
  blogCursorCollection?: Maybe<BlogCursorCollection>;
  entryCollection?: Maybe<EntryCollection>;
  entryCursorCollection?: Maybe<EntryCursorCollection>;
};

export type AuthorLinkingCollectionsAuthorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<AuthorLinkingCollectionsAuthorCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AuthorLinkingCollectionsAuthorCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<AuthorLinkingCollectionsAuthorCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AuthorLinkingCollectionsBlogCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<AuthorLinkingCollectionsBlogCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AuthorLinkingCollectionsBlogCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<AuthorLinkingCollectionsBlogCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AuthorLinkingCollectionsEntryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AuthorLinkingCollectionsEntryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export enum AuthorLinkingCollectionsAuthorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  JobTitleAsc = "jobTitle_ASC",
  JobTitleDesc = "jobTitle_DESC",
  NameAsc = "name_ASC",
  NameDesc = "name_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export enum AuthorLinkingCollectionsAuthorCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  JobTitleAsc = "jobTitle_ASC",
  JobTitleDesc = "jobTitle_DESC",
  NameAsc = "name_ASC",
  NameDesc = "name_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export enum AuthorLinkingCollectionsBlogCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum AuthorLinkingCollectionsBlogCursorCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum AuthorOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  JobTitleAsc = "jobTitle_ASC",
  JobTitleDesc = "jobTitle_DESC",
  NameAsc = "name_ASC",
  NameDesc = "name_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type Blog = Entry &
  _Node & {
    __typename?: "Blog";
    _id: Scalars["ID"]["output"];
    alternatesCollection?: Maybe<BlogAlternatesCollection>;
    alternatesCursorCollection?: Maybe<BlogAlternatesCursorCollection>;
    author?: Maybe<Author>;
    body?: Maybe<BlogBody>;
    category?: Maybe<Entry>;
    contentfulMetadata: ContentfulMetadata;
    description?: Maybe<Scalars["String"]["output"]>;
    faqCollection?: Maybe<BlogFaqCollection>;
    faqCursorCollection?: Maybe<BlogFaqCursorCollection>;
    image?: Maybe<Asset>;
    language?: Maybe<Locale>;
    linkedFrom?: Maybe<BlogLinkingCollections>;
    slug?: Maybe<Scalars["String"]["output"]>;
    summary?: Maybe<Scalars["String"]["output"]>;
    sys: Sys;
    tagsCollection?: Maybe<BlogTagsCollection>;
    tagsCursorCollection?: Maybe<BlogTagsCursorCollection>;
    title?: Maybe<Scalars["String"]["output"]>;
  };

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogAlternatesCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogAlternatesCollectionOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<BlogFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogAlternatesCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogAlternatesCursorCollectionOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<BlogFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogAuthorArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<AuthorFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogBodyArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogCategoryArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogDescriptionArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogFaqCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogFaqCollectionOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<FaqItemFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogFaqCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogFaqCursorCollectionOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<FaqItemFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogImageArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogLanguageArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<LocaleFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogLinkedFromArgs = {
  allowedLocales?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogSlugArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogSummaryArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogTagsCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogTagsCollectionOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<TagFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogTagsCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogTagsCursorCollectionOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<TagFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blog) */
export type BlogTitleArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type BlogAlternatesCollection = {
  __typename?: "BlogAlternatesCollection";
  items: Array<Maybe<Blog>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export enum BlogAlternatesCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type BlogAlternatesCursorCollection = {
  __typename?: "BlogAlternatesCursorCollection";
  items: Array<Maybe<Blog>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export enum BlogAlternatesCursorCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type BlogBody = {
  __typename?: "BlogBody";
  json: Scalars["JSON"]["output"];
  links: BlogBodyLinks;
};

export type BlogBodyAssets = {
  __typename?: "BlogBodyAssets";
  block: Array<Maybe<Asset>>;
  hyperlink: Array<Maybe<Asset>>;
};

export type BlogBodyEntries = {
  __typename?: "BlogBodyEntries";
  block: Array<Maybe<Entry>>;
  hyperlink: Array<Maybe<Entry>>;
  inline: Array<Maybe<Entry>>;
};

export type BlogBodyLinks = {
  __typename?: "BlogBodyLinks";
  assets: BlogBodyAssets;
  entries: BlogBodyEntries;
  resources: BlogBodyResources;
};

export type BlogBodyResources = {
  __typename?: "BlogBodyResources";
  block: Array<BlogBodyResourcesBlock>;
  hyperlink: Array<BlogBodyResourcesHyperlink>;
  inline: Array<BlogBodyResourcesInline>;
};

export type BlogBodyResourcesBlock = ResourceLink & {
  __typename?: "BlogBodyResourcesBlock";
  sys: ResourceSys;
};

export type BlogBodyResourcesHyperlink = ResourceLink & {
  __typename?: "BlogBodyResourcesHyperlink";
  sys: ResourceSys;
};

export type BlogBodyResourcesInline = ResourceLink & {
  __typename?: "BlogBodyResourcesInline";
  sys: ResourceSys;
};

export type BlogCollection = {
  __typename?: "BlogCollection";
  items: Array<Maybe<Blog>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type BlogCursorCollection = {
  __typename?: "BlogCursorCollection";
  items: Array<Maybe<Blog>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export type BlogFaqCollection = {
  __typename?: "BlogFaqCollection";
  items: Array<Maybe<FaqItem>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export enum BlogFaqCollectionOrder {
  QuestionAsc = "question_ASC",
  QuestionDesc = "question_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export type BlogFaqCursorCollection = {
  __typename?: "BlogFaqCursorCollection";
  items: Array<Maybe<FaqItem>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export enum BlogFaqCursorCollectionOrder {
  QuestionAsc = "question_ASC",
  QuestionDesc = "question_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blogFeatured) */
export type BlogFeatured = Entry &
  _Node & {
    __typename?: "BlogFeatured";
    _id: Scalars["ID"]["output"];
    articlesCollection?: Maybe<BlogFeaturedArticlesCollection>;
    articlesCursorCollection?: Maybe<BlogFeaturedArticlesCursorCollection>;
    contentfulMetadata: ContentfulMetadata;
    internalName?: Maybe<Scalars["String"]["output"]>;
    language?: Maybe<Locale>;
    linkedFrom?: Maybe<BlogFeaturedLinkingCollections>;
    sys: Sys;
  };

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blogFeatured) */
export type BlogFeaturedArticlesCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogFeaturedArticlesCollectionOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<BlogFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blogFeatured) */
export type BlogFeaturedArticlesCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<BlogFeaturedArticlesCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<BlogFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blogFeatured) */
export type BlogFeaturedInternalNameArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blogFeatured) */
export type BlogFeaturedLanguageArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<LocaleFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/blogFeatured) */
export type BlogFeaturedLinkedFromArgs = {
  allowedLocales?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

export type BlogFeaturedArticlesCollection = {
  __typename?: "BlogFeaturedArticlesCollection";
  items: Array<Maybe<Blog>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export enum BlogFeaturedArticlesCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type BlogFeaturedArticlesCursorCollection = {
  __typename?: "BlogFeaturedArticlesCursorCollection";
  items: Array<Maybe<Blog>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export enum BlogFeaturedArticlesCursorCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type BlogFeaturedCollection = {
  __typename?: "BlogFeaturedCollection";
  items: Array<Maybe<BlogFeatured>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type BlogFeaturedCursorCollection = {
  __typename?: "BlogFeaturedCursorCollection";
  items: Array<Maybe<BlogFeatured>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export type BlogFeaturedFilter = {
  AND?: InputMaybe<Array<InputMaybe<BlogFeaturedFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<BlogFeaturedFilter>>>;
  articles?: InputMaybe<CfBlogNestedFilter>;
  articlesCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  internalName?: InputMaybe<Scalars["String"]["input"]>;
  internalName_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  internalName_not?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  language?: InputMaybe<CfLocaleNestedFilter>;
  language_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  sys?: InputMaybe<SysFilter>;
};

export type BlogFeaturedLinkingCollections = {
  __typename?: "BlogFeaturedLinkingCollections";
  entryCollection?: Maybe<EntryCollection>;
  entryCursorCollection?: Maybe<EntryCursorCollection>;
};

export type BlogFeaturedLinkingCollectionsEntryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type BlogFeaturedLinkingCollectionsEntryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export enum BlogFeaturedOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export type BlogFilter = {
  AND?: InputMaybe<Array<InputMaybe<BlogFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<BlogFilter>>>;
  alternates?: InputMaybe<CfBlogNestedFilter>;
  alternatesCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  author?: InputMaybe<CfAuthorNestedFilter>;
  author_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  body_contains?: InputMaybe<Scalars["String"]["input"]>;
  body_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  body_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  category_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  description?: InputMaybe<Scalars["String"]["input"]>;
  description_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  description_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  description_not?: InputMaybe<Scalars["String"]["input"]>;
  description_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  faq?: InputMaybe<CfFaqItemNestedFilter>;
  faqCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  image_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  language?: InputMaybe<CfLocaleNestedFilter>;
  language_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  slug?: InputMaybe<Scalars["String"]["input"]>;
  slug_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  slug_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  slug_not?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  summary?: InputMaybe<Scalars["String"]["input"]>;
  summary_contains?: InputMaybe<Scalars["String"]["input"]>;
  summary_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  summary_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  summary_not?: InputMaybe<Scalars["String"]["input"]>;
  summary_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  summary_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
  tags?: InputMaybe<CfTagNestedFilter>;
  tagsCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  title?: InputMaybe<Scalars["String"]["input"]>;
  title_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  title_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  title_not?: InputMaybe<Scalars["String"]["input"]>;
  title_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

export type BlogLinkingCollections = {
  __typename?: "BlogLinkingCollections";
  blogCollection?: Maybe<BlogCollection>;
  blogCursorCollection?: Maybe<BlogCursorCollection>;
  blogFeaturedCollection?: Maybe<BlogFeaturedCollection>;
  blogFeaturedCursorCollection?: Maybe<BlogFeaturedCursorCollection>;
  entryCollection?: Maybe<EntryCollection>;
  entryCursorCollection?: Maybe<EntryCursorCollection>;
};

export type BlogLinkingCollectionsBlogCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<BlogLinkingCollectionsBlogCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type BlogLinkingCollectionsBlogCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<BlogLinkingCollectionsBlogCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type BlogLinkingCollectionsBlogFeaturedCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<BlogLinkingCollectionsBlogFeaturedCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type BlogLinkingCollectionsBlogFeaturedCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<BlogLinkingCollectionsBlogFeaturedCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type BlogLinkingCollectionsEntryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type BlogLinkingCollectionsEntryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export enum BlogLinkingCollectionsBlogCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum BlogLinkingCollectionsBlogCursorCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum BlogLinkingCollectionsBlogFeaturedCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export enum BlogLinkingCollectionsBlogFeaturedCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export enum BlogOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type BlogTagsCollection = {
  __typename?: "BlogTagsCollection";
  items: Array<Maybe<Tag>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export enum BlogTagsCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type BlogTagsCursorCollection = {
  __typename?: "BlogTagsCursorCollection";
  items: Array<Maybe<Tag>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export enum BlogTagsCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type Category = Entry &
  _Node & {
    __typename?: "Category";
    _id: Scalars["ID"]["output"];
    alternatesCollection?: Maybe<CategoryAlternatesCollection>;
    alternatesCursorCollection?: Maybe<CategoryAlternatesCursorCollection>;
    contentfulMetadata: ContentfulMetadata;
    description?: Maybe<Scalars["String"]["output"]>;
    featureIcon?: Maybe<Asset>;
    featuredImage?: Maybe<Asset>;
    internalName?: Maybe<Scalars["String"]["output"]>;
    language?: Maybe<Locale>;
    linkedFrom?: Maybe<CategoryLinkingCollections>;
    seoMetaDescription?: Maybe<Scalars["String"]["output"]>;
    seoMetaTitle?: Maybe<Scalars["String"]["output"]>;
    slug?: Maybe<Scalars["String"]["output"]>;
    sys: Sys;
    title?: Maybe<Scalars["String"]["output"]>;
  };

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategoryAlternatesCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<CategoryAlternatesCollectionOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<CategoryFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategoryAlternatesCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<CategoryAlternatesCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<CategoryFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategoryDescriptionArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategoryFeatureIconArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategoryFeaturedImageArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategoryInternalNameArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategoryLanguageArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<LocaleFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategoryLinkedFromArgs = {
  allowedLocales?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategorySeoMetaDescriptionArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategorySeoMetaTitleArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategorySlugArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/category) */
export type CategoryTitleArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type CategoryAlternatesCollection = {
  __typename?: "CategoryAlternatesCollection";
  items: Array<Maybe<Category>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export enum CategoryAlternatesCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type CategoryAlternatesCursorCollection = {
  __typename?: "CategoryAlternatesCursorCollection";
  items: Array<Maybe<Category>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export enum CategoryAlternatesCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type CategoryCollection = {
  __typename?: "CategoryCollection";
  items: Array<Maybe<Category>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type CategoryCursorCollection = {
  __typename?: "CategoryCursorCollection";
  items: Array<Maybe<Category>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export type CategoryFilter = {
  AND?: InputMaybe<Array<InputMaybe<CategoryFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<CategoryFilter>>>;
  alternates?: InputMaybe<CfCategoryNestedFilter>;
  alternatesCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  description?: InputMaybe<Scalars["String"]["input"]>;
  description_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  description_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  description_not?: InputMaybe<Scalars["String"]["input"]>;
  description_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  featureIcon_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  featuredImage_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName?: InputMaybe<Scalars["String"]["input"]>;
  internalName_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  internalName_not?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  language?: InputMaybe<CfLocaleNestedFilter>;
  language_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaDescription?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaDescription_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  seoMetaDescription_not?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  seoMetaTitle?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaTitle_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  seoMetaTitle_not?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  slug?: InputMaybe<Scalars["String"]["input"]>;
  slug_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  slug_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  slug_not?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
  title?: InputMaybe<Scalars["String"]["input"]>;
  title_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  title_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  title_not?: InputMaybe<Scalars["String"]["input"]>;
  title_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

export type CategoryLinkingCollections = {
  __typename?: "CategoryLinkingCollections";
  categoryCollection?: Maybe<CategoryCollection>;
  categoryCursorCollection?: Maybe<CategoryCursorCollection>;
  entryCollection?: Maybe<EntryCollection>;
  entryCursorCollection?: Maybe<EntryCursorCollection>;
};

export type CategoryLinkingCollectionsCategoryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<CategoryLinkingCollectionsCategoryCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type CategoryLinkingCollectionsCategoryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<CategoryLinkingCollectionsCategoryCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type CategoryLinkingCollectionsEntryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type CategoryLinkingCollectionsEntryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export enum CategoryLinkingCollectionsCategoryCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum CategoryLinkingCollectionsCategoryCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum CategoryOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type ContentfulMetadata = {
  __typename?: "ContentfulMetadata";
  concepts: Array<Maybe<TaxonomyConcept>>;
  tags: Array<Maybe<ContentfulTag>>;
};

export type ContentfulMetadataConceptsDescendantsFilter = {
  id_contains_all?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  id_contains_none?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  id_contains_some?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

export type ContentfulMetadataConceptsFilter = {
  descendants?: InputMaybe<ContentfulMetadataConceptsDescendantsFilter>;
  id_contains_all?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  id_contains_none?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  id_contains_some?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

export type ContentfulMetadataFilter = {
  concepts?: InputMaybe<ContentfulMetadataConceptsFilter>;
  concepts_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  tags?: InputMaybe<ContentfulMetadataTagsFilter>;
  tags_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type ContentfulMetadataTagsFilter = {
  id_contains_all?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  id_contains_none?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  id_contains_some?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

/**
 * Represents a tag entity for finding and organizing content easily.
 *       Find out more here: https://www.contentful.com/developers/docs/references/content-delivery-api/#/reference/content-tags
 */
export type ContentfulTag = {
  __typename?: "ContentfulTag";
  id?: Maybe<Scalars["String"]["output"]>;
  name?: Maybe<Scalars["String"]["output"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/cta) */
export type Cta = Entry &
  _Node & {
    __typename?: "Cta";
    _id: Scalars["ID"]["output"];
    buttonLabel?: Maybe<Scalars["String"]["output"]>;
    cmpid?: Maybe<Scalars["String"]["output"]>;
    contentfulMetadata: ContentfulMetadata;
    description?: Maybe<Scalars["String"]["output"]>;
    image?: Maybe<Asset>;
    linkedFrom?: Maybe<CtaLinkingCollections>;
    sys: Sys;
    title?: Maybe<Scalars["String"]["output"]>;
    url?: Maybe<Scalars["String"]["output"]>;
  };

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/cta) */
export type CtaButtonLabelArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/cta) */
export type CtaCmpidArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/cta) */
export type CtaDescriptionArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/cta) */
export type CtaImageArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/cta) */
export type CtaLinkedFromArgs = {
  allowedLocales?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/cta) */
export type CtaTitleArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/cta) */
export type CtaUrlArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type CtaCollection = {
  __typename?: "CtaCollection";
  items: Array<Maybe<Cta>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type CtaCursorCollection = {
  __typename?: "CtaCursorCollection";
  items: Array<Maybe<Cta>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export type CtaFilter = {
  AND?: InputMaybe<Array<InputMaybe<CtaFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<CtaFilter>>>;
  buttonLabel?: InputMaybe<Scalars["String"]["input"]>;
  buttonLabel_contains?: InputMaybe<Scalars["String"]["input"]>;
  buttonLabel_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  buttonLabel_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  buttonLabel_not?: InputMaybe<Scalars["String"]["input"]>;
  buttonLabel_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  buttonLabel_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  cmpid?: InputMaybe<Scalars["String"]["input"]>;
  cmpid_contains?: InputMaybe<Scalars["String"]["input"]>;
  cmpid_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  cmpid_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  cmpid_not?: InputMaybe<Scalars["String"]["input"]>;
  cmpid_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  cmpid_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  description?: InputMaybe<Scalars["String"]["input"]>;
  description_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  description_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  description_not?: InputMaybe<Scalars["String"]["input"]>;
  description_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  image_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  sys?: InputMaybe<SysFilter>;
  title?: InputMaybe<Scalars["String"]["input"]>;
  title_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  title_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  title_not?: InputMaybe<Scalars["String"]["input"]>;
  title_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  url?: InputMaybe<Scalars["String"]["input"]>;
  url_contains?: InputMaybe<Scalars["String"]["input"]>;
  url_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  url_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  url_not?: InputMaybe<Scalars["String"]["input"]>;
  url_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  url_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

export type CtaLinkingCollections = {
  __typename?: "CtaLinkingCollections";
  entryCollection?: Maybe<EntryCollection>;
  entryCursorCollection?: Maybe<EntryCursorCollection>;
};

export type CtaLinkingCollectionsEntryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type CtaLinkingCollectionsEntryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export enum CtaOrder {
  ButtonLabelAsc = "buttonLabel_ASC",
  ButtonLabelDesc = "buttonLabel_DESC",
  CmpidAsc = "cmpid_ASC",
  CmpidDesc = "cmpid_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
  UrlAsc = "url_ASC",
  UrlDesc = "url_DESC",
}

export type CursorPages = {
  __typename?: "CursorPages";
  next?: Maybe<Scalars["String"]["output"]>;
  prev?: Maybe<Scalars["String"]["output"]>;
};

export type Entry = {
  contentfulMetadata: ContentfulMetadata;
  sys: Sys;
};

export type EntryCollection = {
  __typename?: "EntryCollection";
  items: Array<Maybe<Entry>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type EntryCursorCollection = {
  __typename?: "EntryCursorCollection";
  items: Array<Maybe<Entry>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export type EntryFilter = {
  AND?: InputMaybe<Array<InputMaybe<EntryFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<EntryFilter>>>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  sys?: InputMaybe<SysFilter>;
};

export enum EntryOrder {
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/faqItem) */
export type FaqItem = Entry &
  _Node & {
    __typename?: "FaqItem";
    _id: Scalars["ID"]["output"];
    answer?: Maybe<FaqItemAnswer>;
    contentfulMetadata: ContentfulMetadata;
    linkedFrom?: Maybe<FaqItemLinkingCollections>;
    question?: Maybe<Scalars["String"]["output"]>;
    sys: Sys;
  };

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/faqItem) */
export type FaqItemAnswerArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/faqItem) */
export type FaqItemLinkedFromArgs = {
  allowedLocales?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/faqItem) */
export type FaqItemQuestionArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type FaqItemAnswer = {
  __typename?: "FaqItemAnswer";
  json: Scalars["JSON"]["output"];
  links: FaqItemAnswerLinks;
};

export type FaqItemAnswerAssets = {
  __typename?: "FaqItemAnswerAssets";
  block: Array<Maybe<Asset>>;
  hyperlink: Array<Maybe<Asset>>;
};

export type FaqItemAnswerEntries = {
  __typename?: "FaqItemAnswerEntries";
  block: Array<Maybe<Entry>>;
  hyperlink: Array<Maybe<Entry>>;
  inline: Array<Maybe<Entry>>;
};

export type FaqItemAnswerLinks = {
  __typename?: "FaqItemAnswerLinks";
  assets: FaqItemAnswerAssets;
  entries: FaqItemAnswerEntries;
  resources: FaqItemAnswerResources;
};

export type FaqItemAnswerResources = {
  __typename?: "FaqItemAnswerResources";
  block: Array<FaqItemAnswerResourcesBlock>;
  hyperlink: Array<FaqItemAnswerResourcesHyperlink>;
  inline: Array<FaqItemAnswerResourcesInline>;
};

export type FaqItemAnswerResourcesBlock = ResourceLink & {
  __typename?: "FaqItemAnswerResourcesBlock";
  sys: ResourceSys;
};

export type FaqItemAnswerResourcesHyperlink = ResourceLink & {
  __typename?: "FaqItemAnswerResourcesHyperlink";
  sys: ResourceSys;
};

export type FaqItemAnswerResourcesInline = ResourceLink & {
  __typename?: "FaqItemAnswerResourcesInline";
  sys: ResourceSys;
};

export type FaqItemCollection = {
  __typename?: "FaqItemCollection";
  items: Array<Maybe<FaqItem>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type FaqItemCursorCollection = {
  __typename?: "FaqItemCursorCollection";
  items: Array<Maybe<FaqItem>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export type FaqItemFilter = {
  AND?: InputMaybe<Array<InputMaybe<FaqItemFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<FaqItemFilter>>>;
  answer_contains?: InputMaybe<Scalars["String"]["input"]>;
  answer_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  answer_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  question?: InputMaybe<Scalars["String"]["input"]>;
  question_contains?: InputMaybe<Scalars["String"]["input"]>;
  question_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  question_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  question_not?: InputMaybe<Scalars["String"]["input"]>;
  question_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  question_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
};

export type FaqItemLinkingCollections = {
  __typename?: "FaqItemLinkingCollections";
  blogCollection?: Maybe<BlogCollection>;
  blogCursorCollection?: Maybe<BlogCursorCollection>;
  entryCollection?: Maybe<EntryCollection>;
  entryCursorCollection?: Maybe<EntryCursorCollection>;
};

export type FaqItemLinkingCollectionsBlogCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<FaqItemLinkingCollectionsBlogCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type FaqItemLinkingCollectionsBlogCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<FaqItemLinkingCollectionsBlogCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type FaqItemLinkingCollectionsEntryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type FaqItemLinkingCollectionsEntryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export enum FaqItemLinkingCollectionsBlogCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum FaqItemLinkingCollectionsBlogCursorCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum FaqItemOrder {
  QuestionAsc = "question_ASC",
  QuestionDesc = "question_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export enum ImageFormat {
  /** AVIF image format. */
  Avif = "AVIF",
  /** JPG image format. */
  Jpg = "JPG",
  /**
   * Progressive JPG format stores multiple passes of an image in progressively higher detail.
   *         When a progressive image is loading, the viewer will first see a lower quality pixelated version which
   *         will gradually improve in detail, until the image is fully downloaded. This is to display an image as
   *         early as possible to make the layout look as designed.
   */
  JpgProgressive = "JPG_PROGRESSIVE",
  /** PNG image format */
  Png = "PNG",
  /**
   * 8-bit PNG images support up to 256 colors and weigh less than the standard 24-bit PNG equivalent.
   *         The 8-bit PNG format is mostly used for simple images, such as icons or logos.
   */
  Png8 = "PNG8",
  /** WebP image format. */
  Webp = "WEBP",
}

export enum ImageResizeFocus {
  /** Focus the resizing on the bottom. */
  Bottom = "BOTTOM",
  /** Focus the resizing on the bottom left. */
  BottomLeft = "BOTTOM_LEFT",
  /** Focus the resizing on the bottom right. */
  BottomRight = "BOTTOM_RIGHT",
  /** Focus the resizing on the center. */
  Center = "CENTER",
  /** Focus the resizing on the largest face. */
  Face = "FACE",
  /** Focus the resizing on the area containing all the faces. */
  Faces = "FACES",
  /** Focus the resizing on the left. */
  Left = "LEFT",
  /** Focus the resizing on the right. */
  Right = "RIGHT",
  /** Focus the resizing on the top. */
  Top = "TOP",
  /** Focus the resizing on the top left. */
  TopLeft = "TOP_LEFT",
  /** Focus the resizing on the top right. */
  TopRight = "TOP_RIGHT",
}

export enum ImageResizeStrategy {
  /** Crops a part of the original image to fit into the specified dimensions. */
  Crop = "CROP",
  /** Resizes the image to the specified dimensions, cropping the image if needed. */
  Fill = "FILL",
  /** Resizes the image to fit into the specified dimensions. */
  Fit = "FIT",
  /**
   * Resizes the image to the specified dimensions, padding the image if needed.
   *         Uses desired background color as padding color.
   */
  Pad = "PAD",
  /** Resizes the image to the specified dimensions, changing the original aspect ratio if needed. */
  Scale = "SCALE",
  /** Creates a thumbnail from the image. */
  Thumb = "THUMB",
}

export type ImageTransformOptions = {
  /**
   * Desired background color, used with corner radius or `PAD` resize strategy.
   *         Defaults to transparent (for `PNG`, `PNG8` and `WEBP`) or white (for `JPG` and `JPG_PROGRESSIVE`).
   */
  backgroundColor?: InputMaybe<Scalars["HexColor"]["input"]>;
  /**
   * Desired corner radius in pixels.
   *         Results in an image with rounded corners (pass `-1` for a full circle/ellipse).
   *         Defaults to `0`. Uses desired background color as padding color,
   *         unless the format is `JPG` or `JPG_PROGRESSIVE` and resize strategy is `PAD`, then defaults to white.
   */
  cornerRadius?: InputMaybe<Scalars["Int"]["input"]>;
  /** Desired image format. Defaults to the original image format. */
  format?: InputMaybe<ImageFormat>;
  /** Desired height in pixels. Defaults to the original image height. */
  height?: InputMaybe<Scalars["Dimension"]["input"]>;
  /**
   * Desired quality of the image in percents.
   *         Used for `PNG8`, `JPG`, `JPG_PROGRESSIVE` and `WEBP` formats.
   */
  quality?: InputMaybe<Scalars["Quality"]["input"]>;
  /** Desired resize focus area. Defaults to `CENTER`. */
  resizeFocus?: InputMaybe<ImageResizeFocus>;
  /** Desired resize strategy. Defaults to `FIT`. */
  resizeStrategy?: InputMaybe<ImageResizeStrategy>;
  /** Desired width in pixels. Defaults to the original image width. */
  width?: InputMaybe<Scalars["Dimension"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/locale) */
export type Locale = Entry &
  _Node & {
    __typename?: "Locale";
    _id: Scalars["ID"]["output"];
    abbr?: Maybe<Scalars["String"]["output"]>;
    code?: Maybe<Scalars["String"]["output"]>;
    contentfulMetadata: ContentfulMetadata;
    deeplCode?: Maybe<Scalars["String"]["output"]>;
    englishName?: Maybe<Scalars["String"]["output"]>;
    linkedFrom?: Maybe<LocaleLinkingCollections>;
    name?: Maybe<Scalars["String"]["output"]>;
    sys: Sys;
  };

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/locale) */
export type LocaleAbbrArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/locale) */
export type LocaleCodeArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/locale) */
export type LocaleDeeplCodeArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/locale) */
export type LocaleEnglishNameArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/locale) */
export type LocaleLinkedFromArgs = {
  allowedLocales?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/locale) */
export type LocaleNameArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleCollection = {
  __typename?: "LocaleCollection";
  items: Array<Maybe<Locale>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type LocaleCursorCollection = {
  __typename?: "LocaleCursorCollection";
  items: Array<Maybe<Locale>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export type LocaleFilter = {
  AND?: InputMaybe<Array<InputMaybe<LocaleFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<LocaleFilter>>>;
  abbr?: InputMaybe<Scalars["String"]["input"]>;
  abbr_contains?: InputMaybe<Scalars["String"]["input"]>;
  abbr_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  abbr_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  abbr_not?: InputMaybe<Scalars["String"]["input"]>;
  abbr_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  abbr_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  code?: InputMaybe<Scalars["String"]["input"]>;
  code_contains?: InputMaybe<Scalars["String"]["input"]>;
  code_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  code_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  code_not?: InputMaybe<Scalars["String"]["input"]>;
  code_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  code_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  deeplCode?: InputMaybe<Scalars["String"]["input"]>;
  deeplCode_contains?: InputMaybe<Scalars["String"]["input"]>;
  deeplCode_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  deeplCode_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  deeplCode_not?: InputMaybe<Scalars["String"]["input"]>;
  deeplCode_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  deeplCode_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  englishName?: InputMaybe<Scalars["String"]["input"]>;
  englishName_contains?: InputMaybe<Scalars["String"]["input"]>;
  englishName_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  englishName_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  englishName_not?: InputMaybe<Scalars["String"]["input"]>;
  englishName_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  englishName_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  name?: InputMaybe<Scalars["String"]["input"]>;
  name_contains?: InputMaybe<Scalars["String"]["input"]>;
  name_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  name_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  name_not?: InputMaybe<Scalars["String"]["input"]>;
  name_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  name_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
};

export type LocaleLinkingCollections = {
  __typename?: "LocaleLinkingCollections";
  authorCollection?: Maybe<AuthorCollection>;
  authorCursorCollection?: Maybe<AuthorCursorCollection>;
  blogCollection?: Maybe<BlogCollection>;
  blogCursorCollection?: Maybe<BlogCursorCollection>;
  blogFeaturedCollection?: Maybe<BlogFeaturedCollection>;
  blogFeaturedCursorCollection?: Maybe<BlogFeaturedCursorCollection>;
  categoryCollection?: Maybe<CategoryCollection>;
  categoryCursorCollection?: Maybe<CategoryCursorCollection>;
  entryCollection?: Maybe<EntryCollection>;
  entryCursorCollection?: Maybe<EntryCursorCollection>;
  tagCollection?: Maybe<TagCollection>;
  tagCursorCollection?: Maybe<TagCursorCollection>;
};

export type LocaleLinkingCollectionsAuthorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<LocaleLinkingCollectionsAuthorCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsAuthorCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<LocaleLinkingCollectionsAuthorCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsBlogCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<LocaleLinkingCollectionsBlogCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsBlogCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<LocaleLinkingCollectionsBlogCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsBlogFeaturedCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<LocaleLinkingCollectionsBlogFeaturedCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsBlogFeaturedCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<LocaleLinkingCollectionsBlogFeaturedCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsCategoryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<LocaleLinkingCollectionsCategoryCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsCategoryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<LocaleLinkingCollectionsCategoryCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsEntryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsEntryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsTagCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<LocaleLinkingCollectionsTagCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type LocaleLinkingCollectionsTagCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<LocaleLinkingCollectionsTagCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export enum LocaleLinkingCollectionsAuthorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  JobTitleAsc = "jobTitle_ASC",
  JobTitleDesc = "jobTitle_DESC",
  NameAsc = "name_ASC",
  NameDesc = "name_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export enum LocaleLinkingCollectionsAuthorCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  JobTitleAsc = "jobTitle_ASC",
  JobTitleDesc = "jobTitle_DESC",
  NameAsc = "name_ASC",
  NameDesc = "name_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export enum LocaleLinkingCollectionsBlogCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum LocaleLinkingCollectionsBlogCursorCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum LocaleLinkingCollectionsBlogFeaturedCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export enum LocaleLinkingCollectionsBlogFeaturedCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export enum LocaleLinkingCollectionsCategoryCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum LocaleLinkingCollectionsCategoryCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SeoMetaTitleAsc = "seoMetaTitle_ASC",
  SeoMetaTitleDesc = "seoMetaTitle_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum LocaleLinkingCollectionsTagCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum LocaleLinkingCollectionsTagCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum LocaleOrder {
  AbbrAsc = "abbr_ASC",
  AbbrDesc = "abbr_DESC",
  CodeAsc = "code_ASC",
  CodeDesc = "code_DESC",
  DeeplCodeAsc = "deeplCode_ASC",
  DeeplCodeDesc = "deeplCode_DESC",
  EnglishNameAsc = "englishName_ASC",
  EnglishNameDesc = "englishName_DESC",
  NameAsc = "name_ASC",
  NameDesc = "name_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
}

export type Query = {
  __typename?: "Query";
  _node?: Maybe<_Node>;
  _nodes: Array<Maybe<_Node>>;
  asset?: Maybe<Asset>;
  assetCollection?: Maybe<AssetCollection>;
  assetCursorCollection?: Maybe<AssetCursorCollection>;
  author?: Maybe<Author>;
  authorCollection?: Maybe<AuthorCollection>;
  authorCursorCollection?: Maybe<AuthorCursorCollection>;
  blog?: Maybe<Blog>;
  blogCollection?: Maybe<BlogCollection>;
  blogCursorCollection?: Maybe<BlogCursorCollection>;
  blogFeatured?: Maybe<BlogFeatured>;
  blogFeaturedCollection?: Maybe<BlogFeaturedCollection>;
  blogFeaturedCursorCollection?: Maybe<BlogFeaturedCursorCollection>;
  category?: Maybe<Category>;
  categoryCollection?: Maybe<CategoryCollection>;
  categoryCursorCollection?: Maybe<CategoryCursorCollection>;
  cta?: Maybe<Cta>;
  ctaCollection?: Maybe<CtaCollection>;
  ctaCursorCollection?: Maybe<CtaCursorCollection>;
  entryCollection?: Maybe<EntryCollection>;
  entryCursorCollection?: Maybe<EntryCursorCollection>;
  faqItem?: Maybe<FaqItem>;
  faqItemCollection?: Maybe<FaqItemCollection>;
  faqItemCursorCollection?: Maybe<FaqItemCursorCollection>;
  locale?: Maybe<Locale>;
  localeCollection?: Maybe<LocaleCollection>;
  localeCursorCollection?: Maybe<LocaleCursorCollection>;
  tag?: Maybe<Tag>;
  tagCollection?: Maybe<TagCollection>;
  tagCursorCollection?: Maybe<TagCursorCollection>;
};

export type Query_NodeArgs = {
  id: Scalars["ID"]["input"];
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type Query_NodesArgs = {
  ids: Array<Scalars["ID"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type QueryAssetArgs = {
  id: Scalars["String"]["input"];
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type QueryAssetCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<AssetOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<AssetFilter>;
};

export type QueryAssetCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<AssetOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<AssetFilter>;
};

export type QueryAuthorArgs = {
  id: Scalars["String"]["input"];
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type QueryAuthorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<AuthorOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<AuthorFilter>;
};

export type QueryAuthorCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<AuthorOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<AuthorFilter>;
};

export type QueryBlogArgs = {
  id: Scalars["String"]["input"];
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type QueryBlogCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<BlogFilter>;
};

export type QueryBlogCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<BlogFilter>;
};

export type QueryBlogFeaturedArgs = {
  id: Scalars["String"]["input"];
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type QueryBlogFeaturedCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogFeaturedOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<BlogFeaturedFilter>;
};

export type QueryBlogFeaturedCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<BlogFeaturedOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<BlogFeaturedFilter>;
};

export type QueryCategoryArgs = {
  id: Scalars["String"]["input"];
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type QueryCategoryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<CategoryOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<CategoryFilter>;
};

export type QueryCategoryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<CategoryOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<CategoryFilter>;
};

export type QueryCtaArgs = {
  id: Scalars["String"]["input"];
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type QueryCtaCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<CtaOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<CtaFilter>;
};

export type QueryCtaCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<CtaOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<CtaFilter>;
};

export type QueryEntryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<EntryOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<EntryFilter>;
};

export type QueryEntryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<EntryOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<EntryFilter>;
};

export type QueryFaqItemArgs = {
  id: Scalars["String"]["input"];
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type QueryFaqItemCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<FaqItemOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<FaqItemFilter>;
};

export type QueryFaqItemCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<FaqItemOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<FaqItemFilter>;
};

export type QueryLocaleArgs = {
  id: Scalars["String"]["input"];
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type QueryLocaleCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<LocaleOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<LocaleFilter>;
};

export type QueryLocaleCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<LocaleOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<LocaleFilter>;
};

export type QueryTagArgs = {
  id: Scalars["String"]["input"];
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type QueryTagCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<TagOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<TagFilter>;
};

export type QueryTagCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<TagOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<TagFilter>;
};

export type ResourceLink = {
  sys: ResourceSys;
};

export type ResourceSys = {
  __typename?: "ResourceSys";
  linkType: Scalars["String"]["output"];
  urn: Scalars["String"]["output"];
};

export type Sys = {
  __typename?: "Sys";
  environmentId: Scalars["String"]["output"];
  firstPublishedAt?: Maybe<Scalars["DateTime"]["output"]>;
  id: Scalars["String"]["output"];
  /** The locale that was requested. */
  locale?: Maybe<Scalars["String"]["output"]>;
  publishedAt?: Maybe<Scalars["DateTime"]["output"]>;
  publishedVersion?: Maybe<Scalars["Int"]["output"]>;
  spaceId: Scalars["String"]["output"];
};

export type SysFilter = {
  firstPublishedAt?: InputMaybe<Scalars["DateTime"]["input"]>;
  firstPublishedAt_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  firstPublishedAt_gt?: InputMaybe<Scalars["DateTime"]["input"]>;
  firstPublishedAt_gte?: InputMaybe<Scalars["DateTime"]["input"]>;
  firstPublishedAt_in?: InputMaybe<
    Array<InputMaybe<Scalars["DateTime"]["input"]>>
  >;
  firstPublishedAt_lt?: InputMaybe<Scalars["DateTime"]["input"]>;
  firstPublishedAt_lte?: InputMaybe<Scalars["DateTime"]["input"]>;
  firstPublishedAt_not?: InputMaybe<Scalars["DateTime"]["input"]>;
  firstPublishedAt_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["DateTime"]["input"]>>
  >;
  id?: InputMaybe<Scalars["String"]["input"]>;
  id_contains?: InputMaybe<Scalars["String"]["input"]>;
  id_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  id_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  id_not?: InputMaybe<Scalars["String"]["input"]>;
  id_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  id_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  publishedAt?: InputMaybe<Scalars["DateTime"]["input"]>;
  publishedAt_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  publishedAt_gt?: InputMaybe<Scalars["DateTime"]["input"]>;
  publishedAt_gte?: InputMaybe<Scalars["DateTime"]["input"]>;
  publishedAt_in?: InputMaybe<Array<InputMaybe<Scalars["DateTime"]["input"]>>>;
  publishedAt_lt?: InputMaybe<Scalars["DateTime"]["input"]>;
  publishedAt_lte?: InputMaybe<Scalars["DateTime"]["input"]>;
  publishedAt_not?: InputMaybe<Scalars["DateTime"]["input"]>;
  publishedAt_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["DateTime"]["input"]>>
  >;
  publishedVersion?: InputMaybe<Scalars["Float"]["input"]>;
  publishedVersion_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  publishedVersion_gt?: InputMaybe<Scalars["Float"]["input"]>;
  publishedVersion_gte?: InputMaybe<Scalars["Float"]["input"]>;
  publishedVersion_in?: InputMaybe<
    Array<InputMaybe<Scalars["Float"]["input"]>>
  >;
  publishedVersion_lt?: InputMaybe<Scalars["Float"]["input"]>;
  publishedVersion_lte?: InputMaybe<Scalars["Float"]["input"]>;
  publishedVersion_not?: InputMaybe<Scalars["Float"]["input"]>;
  publishedVersion_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["Float"]["input"]>>
  >;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/tag) */
export type Tag = Entry &
  _Node & {
    __typename?: "Tag";
    _id: Scalars["ID"]["output"];
    alternatesCollection?: Maybe<TagAlternatesCollection>;
    alternatesCursorCollection?: Maybe<TagAlternatesCursorCollection>;
    contentfulMetadata: ContentfulMetadata;
    description?: Maybe<Scalars["String"]["output"]>;
    featuredImage?: Maybe<Asset>;
    internalName?: Maybe<Scalars["String"]["output"]>;
    language?: Maybe<Locale>;
    linkedFrom?: Maybe<TagLinkingCollections>;
    slug?: Maybe<Scalars["String"]["output"]>;
    sys: Sys;
    title?: Maybe<Scalars["String"]["output"]>;
  };

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/tag) */
export type TagAlternatesCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<TagAlternatesCollectionOrder>>>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<TagFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/tag) */
export type TagAlternatesCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<Array<InputMaybe<TagAlternatesCursorCollectionOrder>>>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<TagFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/tag) */
export type TagDescriptionArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/tag) */
export type TagFeaturedImageArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/tag) */
export type TagInternalNameArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/tag) */
export type TagLanguageArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
  where?: InputMaybe<LocaleFilter>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/tag) */
export type TagLinkedFromArgs = {
  allowedLocales?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/tag) */
export type TagSlugArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

/** [See type definition](https://app.contentful.com/spaces/yfg71skopev5/content_types/tag) */
export type TagTitleArgs = {
  locale?: InputMaybe<Scalars["String"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type TagAlternatesCollection = {
  __typename?: "TagAlternatesCollection";
  items: Array<Maybe<Tag>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export enum TagAlternatesCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type TagAlternatesCursorCollection = {
  __typename?: "TagAlternatesCursorCollection";
  items: Array<Maybe<Tag>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export enum TagAlternatesCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export type TagCollection = {
  __typename?: "TagCollection";
  items: Array<Maybe<Tag>>;
  limit: Scalars["Int"]["output"];
  skip: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type TagCursorCollection = {
  __typename?: "TagCursorCollection";
  items: Array<Maybe<Tag>>;
  limit: Scalars["Int"]["output"];
  pages: CursorPages;
};

export type TagFilter = {
  AND?: InputMaybe<Array<InputMaybe<TagFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<TagFilter>>>;
  alternates?: InputMaybe<CfTagNestedFilter>;
  alternatesCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  description?: InputMaybe<Scalars["String"]["input"]>;
  description_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  description_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  description_not?: InputMaybe<Scalars["String"]["input"]>;
  description_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  featuredImage_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName?: InputMaybe<Scalars["String"]["input"]>;
  internalName_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  internalName_not?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  language?: InputMaybe<CfLocaleNestedFilter>;
  language_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  slug?: InputMaybe<Scalars["String"]["input"]>;
  slug_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  slug_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  slug_not?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
  title?: InputMaybe<Scalars["String"]["input"]>;
  title_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  title_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  title_not?: InputMaybe<Scalars["String"]["input"]>;
  title_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

export type TagLinkingCollections = {
  __typename?: "TagLinkingCollections";
  blogCollection?: Maybe<BlogCollection>;
  blogCursorCollection?: Maybe<BlogCursorCollection>;
  entryCollection?: Maybe<EntryCollection>;
  entryCursorCollection?: Maybe<EntryCursorCollection>;
  tagCollection?: Maybe<TagCollection>;
  tagCursorCollection?: Maybe<TagCursorCollection>;
};

export type TagLinkingCollectionsBlogCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<TagLinkingCollectionsBlogCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type TagLinkingCollectionsBlogCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<TagLinkingCollectionsBlogCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type TagLinkingCollectionsEntryCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type TagLinkingCollectionsEntryCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type TagLinkingCollectionsTagCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<TagLinkingCollectionsTagCollectionOrder>>
  >;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type TagLinkingCollectionsTagCursorCollectionArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
  order?: InputMaybe<
    Array<InputMaybe<TagLinkingCollectionsTagCursorCollectionOrder>>
  >;
  pageNext?: InputMaybe<Scalars["String"]["input"]>;
  pagePrev?: InputMaybe<Scalars["String"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  useFallbackLocale?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export enum TagLinkingCollectionsBlogCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum TagLinkingCollectionsBlogCursorCollectionOrder {
  DescriptionAsc = "description_ASC",
  DescriptionDesc = "description_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum TagLinkingCollectionsTagCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum TagLinkingCollectionsTagCursorCollectionOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

export enum TagOrder {
  InternalNameAsc = "internalName_ASC",
  InternalNameDesc = "internalName_DESC",
  SlugAsc = "slug_ASC",
  SlugDesc = "slug_DESC",
  SysFirstPublishedAtAsc = "sys_firstPublishedAt_ASC",
  SysFirstPublishedAtDesc = "sys_firstPublishedAt_DESC",
  SysIdAsc = "sys_id_ASC",
  SysIdDesc = "sys_id_DESC",
  SysPublishedAtAsc = "sys_publishedAt_ASC",
  SysPublishedAtDesc = "sys_publishedAt_DESC",
  SysPublishedVersionAsc = "sys_publishedVersion_ASC",
  SysPublishedVersionDesc = "sys_publishedVersion_DESC",
  TitleAsc = "title_ASC",
  TitleDesc = "title_DESC",
}

/**
 * Represents a taxonomy concept entity for finding and organizing content easily.
 *         Find out more here: https://www.contentful.com/developers/docs/references/content-delivery-api/#/reference/content-concepts
 */
export type TaxonomyConcept = {
  __typename?: "TaxonomyConcept";
  id?: Maybe<Scalars["String"]["output"]>;
};

export type TimelineFilterInput = {
  /** Preview content starting from a given release date */
  release_lte?: InputMaybe<Scalars["String"]["input"]>;
  /** Preview content starting from a given timestamp */
  timestamp_lte?: InputMaybe<Scalars["DateTime"]["input"]>;
};

export type _Node = {
  _id: Scalars["ID"]["output"];
};

export type CfAuthorNestedFilter = {
  AND?: InputMaybe<Array<InputMaybe<CfAuthorNestedFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<CfAuthorNestedFilter>>>;
  alternatesCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  bio?: InputMaybe<Scalars["String"]["input"]>;
  bio_contains?: InputMaybe<Scalars["String"]["input"]>;
  bio_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  bio_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  bio_not?: InputMaybe<Scalars["String"]["input"]>;
  bio_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  bio_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  internalName?: InputMaybe<Scalars["String"]["input"]>;
  internalName_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  internalName_not?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  jobTitle?: InputMaybe<Scalars["String"]["input"]>;
  jobTitle_contains?: InputMaybe<Scalars["String"]["input"]>;
  jobTitle_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  jobTitle_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  jobTitle_not?: InputMaybe<Scalars["String"]["input"]>;
  jobTitle_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  jobTitle_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  language_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  name_contains?: InputMaybe<Scalars["String"]["input"]>;
  name_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  name_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  name_not?: InputMaybe<Scalars["String"]["input"]>;
  name_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  name_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  profileImage_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaDescription?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaDescription_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  seoMetaDescription_not?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  seoMetaTitle?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaTitle_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  seoMetaTitle_not?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  socialLinks_contains_all?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  socialLinks_contains_none?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  socialLinks_contains_some?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  socialLinks_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  sys?: InputMaybe<SysFilter>;
};

export type CfBlogNestedFilter = {
  AND?: InputMaybe<Array<InputMaybe<CfBlogNestedFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<CfBlogNestedFilter>>>;
  alternatesCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  author_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  body_contains?: InputMaybe<Scalars["String"]["input"]>;
  body_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  body_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  category_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  description?: InputMaybe<Scalars["String"]["input"]>;
  description_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  description_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  description_not?: InputMaybe<Scalars["String"]["input"]>;
  description_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  faqCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  image_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  language_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  slug?: InputMaybe<Scalars["String"]["input"]>;
  slug_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  slug_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  slug_not?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  summary?: InputMaybe<Scalars["String"]["input"]>;
  summary_contains?: InputMaybe<Scalars["String"]["input"]>;
  summary_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  summary_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  summary_not?: InputMaybe<Scalars["String"]["input"]>;
  summary_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  summary_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
  tagsCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  title?: InputMaybe<Scalars["String"]["input"]>;
  title_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  title_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  title_not?: InputMaybe<Scalars["String"]["input"]>;
  title_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

export type CfCategoryNestedFilter = {
  AND?: InputMaybe<Array<InputMaybe<CfCategoryNestedFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<CfCategoryNestedFilter>>>;
  alternatesCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  description?: InputMaybe<Scalars["String"]["input"]>;
  description_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  description_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  description_not?: InputMaybe<Scalars["String"]["input"]>;
  description_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  featureIcon_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  featuredImage_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName?: InputMaybe<Scalars["String"]["input"]>;
  internalName_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  internalName_not?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  language_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaDescription?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaDescription_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  seoMetaDescription_not?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaDescription_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  seoMetaTitle?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  seoMetaTitle_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  seoMetaTitle_not?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  seoMetaTitle_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  slug?: InputMaybe<Scalars["String"]["input"]>;
  slug_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  slug_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  slug_not?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
  title?: InputMaybe<Scalars["String"]["input"]>;
  title_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  title_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  title_not?: InputMaybe<Scalars["String"]["input"]>;
  title_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

export type CfFaqItemNestedFilter = {
  AND?: InputMaybe<Array<InputMaybe<CfFaqItemNestedFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<CfFaqItemNestedFilter>>>;
  answer_contains?: InputMaybe<Scalars["String"]["input"]>;
  answer_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  answer_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  question?: InputMaybe<Scalars["String"]["input"]>;
  question_contains?: InputMaybe<Scalars["String"]["input"]>;
  question_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  question_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  question_not?: InputMaybe<Scalars["String"]["input"]>;
  question_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  question_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
};

export type CfLocaleNestedFilter = {
  AND?: InputMaybe<Array<InputMaybe<CfLocaleNestedFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<CfLocaleNestedFilter>>>;
  abbr?: InputMaybe<Scalars["String"]["input"]>;
  abbr_contains?: InputMaybe<Scalars["String"]["input"]>;
  abbr_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  abbr_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  abbr_not?: InputMaybe<Scalars["String"]["input"]>;
  abbr_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  abbr_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  code?: InputMaybe<Scalars["String"]["input"]>;
  code_contains?: InputMaybe<Scalars["String"]["input"]>;
  code_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  code_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  code_not?: InputMaybe<Scalars["String"]["input"]>;
  code_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  code_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  deeplCode?: InputMaybe<Scalars["String"]["input"]>;
  deeplCode_contains?: InputMaybe<Scalars["String"]["input"]>;
  deeplCode_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  deeplCode_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  deeplCode_not?: InputMaybe<Scalars["String"]["input"]>;
  deeplCode_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  deeplCode_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  englishName?: InputMaybe<Scalars["String"]["input"]>;
  englishName_contains?: InputMaybe<Scalars["String"]["input"]>;
  englishName_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  englishName_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  englishName_not?: InputMaybe<Scalars["String"]["input"]>;
  englishName_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  englishName_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  name?: InputMaybe<Scalars["String"]["input"]>;
  name_contains?: InputMaybe<Scalars["String"]["input"]>;
  name_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  name_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  name_not?: InputMaybe<Scalars["String"]["input"]>;
  name_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  name_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
};

export type CfTagNestedFilter = {
  AND?: InputMaybe<Array<InputMaybe<CfTagNestedFilter>>>;
  OR?: InputMaybe<Array<InputMaybe<CfTagNestedFilter>>>;
  alternatesCollection_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  contentfulMetadata?: InputMaybe<ContentfulMetadataFilter>;
  description?: InputMaybe<Scalars["String"]["input"]>;
  description_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  description_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  description_not?: InputMaybe<Scalars["String"]["input"]>;
  description_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  description_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  featuredImage_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName?: InputMaybe<Scalars["String"]["input"]>;
  internalName_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  internalName_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  internalName_not?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  internalName_not_in?: InputMaybe<
    Array<InputMaybe<Scalars["String"]["input"]>>
  >;
  language_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  slug?: InputMaybe<Scalars["String"]["input"]>;
  slug_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  slug_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  slug_not?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  slug_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  sys?: InputMaybe<SysFilter>;
  title?: InputMaybe<Scalars["String"]["input"]>;
  title_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_exists?: InputMaybe<Scalars["Boolean"]["input"]>;
  title_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
  title_not?: InputMaybe<Scalars["String"]["input"]>;
  title_not_contains?: InputMaybe<Scalars["String"]["input"]>;
  title_not_in?: InputMaybe<Array<InputMaybe<Scalars["String"]["input"]>>>;
};

export type GetAuthorCollectionQueryVariables = Exact<{
  locale: Scalars["String"]["input"];
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
}>;

export type GetAuthorCollectionQuery = {
  __typename?: "Query";
  authorCollection?: {
    __typename?: "AuthorCollection";
    items: Array<{
      __typename?: "Author";
      name?: string | null;
      bio?: string | null;
      jobTitle?: string | null;
      seoMetaTitle?: string | null;
      seoMetaDescription?: string | null;
      socialLinks?: Array<string | null> | null;
      language?: { __typename?: "Locale"; code?: string | null } | null;
      profileImage?: {
        __typename?: "Asset";
        url?: string | null;
        title?: string | null;
        description?: string | null;
      } | null;
    } | null>;
  } | null;
};

export type GetBlogByIdQueryVariables = Exact<{
  id: Scalars["String"]["input"];
}>;

export type GetBlogByIdQuery = {
  __typename?: "Query";
  blogCollection?: {
    __typename?: "BlogCollection";
    items: Array<{
      __typename?: "Blog";
      title?: string | null;
      slug?: string | null;
      description?: string | null;
      language?: { __typename?: "Locale"; code?: string | null } | null;
      image?: {
        __typename?: "Asset";
        url?: string | null;
        title?: string | null;
        description?: string | null;
        width?: number | null;
        height?: number | null;
      } | null;
    } | null>;
  } | null;
};

export type GetBlogPostBySlugQueryVariables = Exact<{
  slug: Scalars["String"]["input"];
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  locale: Scalars["String"]["input"];
  alternatesLimit: Scalars["Int"]["input"];
}>;

export type GetBlogPostBySlugQuery = {
  __typename?: "Query";
  blogCollection?: {
    __typename?: "BlogCollection";
    items: Array<{
      __typename?: "Blog";
      title?: string | null;
      description?: string | null;
      summary?: string | null;
      slug?: string | null;
      language?: { __typename?: "Locale"; code?: string | null } | null;
      body?: {
        __typename?: "BlogBody";
        json: any;
        links: {
          __typename?: "BlogBodyLinks";
          assets: {
            __typename?: "BlogBodyAssets";
            block: Array<{
              __typename?: "Asset";
              url?: string | null;
              title?: string | null;
              description?: string | null;
              width?: number | null;
              height?: number | null;
              sys: { __typename?: "Sys"; id: string };
            } | null>;
          };
          entries: {
            __typename?: "BlogBodyEntries";
            block: Array<
              | {
                  __typename: "Author";
                  sys: { __typename?: "Sys"; id: string };
                }
              | { __typename: "Blog"; sys: { __typename?: "Sys"; id: string } }
              | {
                  __typename: "BlogFeatured";
                  sys: { __typename?: "Sys"; id: string };
                }
              | {
                  __typename: "Category";
                  sys: { __typename?: "Sys"; id: string };
                }
              | {
                  __typename: "Cta";
                  title?: string | null;
                  description?: string | null;
                  buttonLabel?: string | null;
                  url?: string | null;
                  cmpid?: string | null;
                  image?: {
                    __typename?: "Asset";
                    url?: string | null;
                    title?: string | null;
                    width?: number | null;
                    height?: number | null;
                  } | null;
                  sys: { __typename?: "Sys"; id: string };
                }
              | {
                  __typename: "FaqItem";
                  sys: { __typename?: "Sys"; id: string };
                }
              | {
                  __typename: "Locale";
                  sys: { __typename?: "Sys"; id: string };
                }
              | { __typename: "Tag"; sys: { __typename?: "Sys"; id: string } }
              | null
            >;
            inline: Array<
              | {
                  __typename: "Author";
                  sys: { __typename?: "Sys"; id: string };
                }
              | { __typename: "Blog"; sys: { __typename?: "Sys"; id: string } }
              | {
                  __typename: "BlogFeatured";
                  sys: { __typename?: "Sys"; id: string };
                }
              | {
                  __typename: "Category";
                  sys: { __typename?: "Sys"; id: string };
                }
              | {
                  __typename: "Cta";
                  title?: string | null;
                  description?: string | null;
                  buttonLabel?: string | null;
                  url?: string | null;
                  cmpid?: string | null;
                  image?: {
                    __typename?: "Asset";
                    url?: string | null;
                    title?: string | null;
                    width?: number | null;
                    height?: number | null;
                  } | null;
                  sys: { __typename?: "Sys"; id: string };
                }
              | {
                  __typename: "FaqItem";
                  sys: { __typename?: "Sys"; id: string };
                }
              | {
                  __typename: "Locale";
                  sys: { __typename?: "Sys"; id: string };
                }
              | { __typename: "Tag"; sys: { __typename?: "Sys"; id: string } }
              | null
            >;
          };
        };
      } | null;
      image?: {
        __typename?: "Asset";
        url?: string | null;
        title?: string | null;
        width?: number | null;
        height?: number | null;
        description?: string | null;
      } | null;
      author?: {
        __typename?: "Author";
        name?: string | null;
        jobTitle?: string | null;
        bio?: string | null;
        socialLinks?: Array<string | null> | null;
        profileImage?: {
          __typename?: "Asset";
          url?: string | null;
          title?: string | null;
          description?: string | null;
        } | null;
      } | null;
      category?:
        | { __typename?: "Author" }
        | { __typename?: "Blog" }
        | { __typename?: "BlogFeatured" }
        | {
            __typename?: "Category";
            title?: string | null;
            slug?: string | null;
            description?: string | null;
            seoMetaTitle?: string | null;
            seoMetaDescription?: string | null;
            featuredImage?: {
              __typename?: "Asset";
              url?: string | null;
              title?: string | null;
              description?: string | null;
              width?: number | null;
              height?: number | null;
            } | null;
          }
        | { __typename?: "Cta" }
        | { __typename?: "FaqItem" }
        | { __typename?: "Locale" }
        | { __typename?: "Tag" }
        | null;
      tagsCollection?: {
        __typename?: "BlogTagsCollection";
        items: Array<{
          __typename?: "Tag";
          title?: string | null;
          slug?: string | null;
          sys: { __typename?: "Sys"; id: string };
          language?: { __typename?: "Locale"; code?: string | null } | null;
        } | null>;
      } | null;
      faqCollection?: {
        __typename?: "BlogFaqCollection";
        items: Array<{
          __typename?: "FaqItem";
          question?: string | null;
          sys: { __typename?: "Sys"; id: string };
          answer?: { __typename?: "FaqItemAnswer"; json: any } | null;
        } | null>;
      } | null;
      alternatesCollection?: {
        __typename?: "BlogAlternatesCollection";
        items: Array<{
          __typename?: "Blog";
          slug?: string | null;
          sys: { __typename?: "Sys"; id: string };
          language?: { __typename?: "Locale"; code?: string | null } | null;
        } | null>;
      } | null;
      sys: {
        __typename?: "Sys";
        id: string;
        firstPublishedAt?: any | null;
        publishedAt?: any | null;
      };
    } | null>;
  } | null;
};

export type GetBlogPostCollectionQueryVariables = Exact<{
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  locale: Scalars["String"]["input"];
  skip?: InputMaybe<Scalars["Int"]["input"]>;
}>;

export type GetBlogPostCollectionQuery = {
  __typename?: "Query";
  blogCollection?: {
    __typename?: "BlogCollection";
    items: Array<{
      __typename?: "Blog";
      title?: string | null;
      description?: string | null;
      slug?: string | null;
      sys: {
        __typename?: "Sys";
        id: string;
        firstPublishedAt?: any | null;
        publishedAt?: any | null;
      };
      language?: { __typename?: "Locale"; code?: string | null } | null;
      category?:
        | { __typename?: "Author" }
        | { __typename?: "Blog" }
        | { __typename?: "BlogFeatured" }
        | {
            __typename?: "Category";
            title?: string | null;
            slug?: string | null;
          }
        | { __typename?: "Cta" }
        | { __typename?: "FaqItem" }
        | { __typename?: "Locale" }
        | { __typename?: "Tag" }
        | null;
      image?: {
        __typename?: "Asset";
        url?: string | null;
        title?: string | null;
        width?: number | null;
        height?: number | null;
        description?: string | null;
      } | null;
      author?: {
        __typename?: "Author";
        name?: string | null;
        bio?: string | null;
        jobTitle?: string | null;
        socialLinks?: Array<string | null> | null;
        profileImage?: {
          __typename?: "Asset";
          url?: string | null;
          title?: string | null;
          description?: string | null;
        } | null;
      } | null;
    } | null>;
  } | null;
};

export type GetBlogPostsByCategoryQueryVariables = Exact<{
  categorySlug: Scalars["String"]["input"];
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
}>;

export type GetBlogPostsByCategoryQuery = {
  __typename?: "Query";
  categoryCollection?: {
    __typename?: "CategoryCollection";
    items: Array<{
      __typename?: "Category";
      title?: string | null;
      slug?: string | null;
      sys: { __typename?: "Sys"; id: string };
      language?: { __typename?: "Locale"; code?: string | null } | null;
      linkedFrom?: {
        __typename?: "CategoryLinkingCollections";
        entryCollection?: {
          __typename?: "EntryCollection";
          items: Array<
            | { __typename?: "Author" }
            | {
                __typename?: "Blog";
                title?: string | null;
                slug?: string | null;
                description?: string | null;
                sys: {
                  __typename?: "Sys";
                  id: string;
                  firstPublishedAt?: any | null;
                };
                language?: {
                  __typename?: "Locale";
                  code?: string | null;
                } | null;
                image?: {
                  __typename?: "Asset";
                  url?: string | null;
                  title?: string | null;
                  width?: number | null;
                  height?: number | null;
                } | null;
                category?:
                  | { __typename?: "Author" }
                  | { __typename?: "Blog" }
                  | { __typename?: "BlogFeatured" }
                  | {
                      __typename?: "Category";
                      title?: string | null;
                      slug?: string | null;
                      language?: {
                        __typename?: "Locale";
                        code?: string | null;
                      } | null;
                    }
                  | { __typename?: "Cta" }
                  | { __typename?: "FaqItem" }
                  | { __typename?: "Locale" }
                  | { __typename?: "Tag" }
                  | null;
                author?: { __typename?: "Author"; name?: string | null } | null;
              }
            | { __typename?: "BlogFeatured" }
            | { __typename?: "Category" }
            | { __typename?: "Cta" }
            | { __typename?: "FaqItem" }
            | { __typename?: "Locale" }
            | { __typename?: "Tag" }
            | null
          >;
        } | null;
      } | null;
    } | null>;
  } | null;
};

export type GetBlogPostsByTagQueryVariables = Exact<{
  tagSlug: Scalars["String"]["input"];
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  skip?: InputMaybe<Scalars["Int"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
}>;

export type GetBlogPostsByTagQuery = {
  __typename?: "Query";
  tagCollection?: {
    __typename?: "TagCollection";
    items: Array<{
      __typename?: "Tag";
      title?: string | null;
      slug?: string | null;
      sys: { __typename?: "Sys"; id: string };
      language?: { __typename?: "Locale"; code?: string | null } | null;
      linkedFrom?: {
        __typename?: "TagLinkingCollections";
        entryCollection?: {
          __typename?: "EntryCollection";
          items: Array<
            | { __typename?: "Author" }
            | {
                __typename?: "Blog";
                title?: string | null;
                slug?: string | null;
                description?: string | null;
                sys: {
                  __typename?: "Sys";
                  id: string;
                  firstPublishedAt?: any | null;
                };
                language?: {
                  __typename?: "Locale";
                  code?: string | null;
                } | null;
                image?: {
                  __typename?: "Asset";
                  url?: string | null;
                  title?: string | null;
                  width?: number | null;
                  height?: number | null;
                } | null;
                category?:
                  | { __typename?: "Author" }
                  | { __typename?: "Blog" }
                  | { __typename?: "BlogFeatured" }
                  | {
                      __typename?: "Category";
                      title?: string | null;
                      slug?: string | null;
                      language?: {
                        __typename?: "Locale";
                        code?: string | null;
                      } | null;
                    }
                  | { __typename?: "Cta" }
                  | { __typename?: "FaqItem" }
                  | { __typename?: "Locale" }
                  | { __typename?: "Tag" }
                  | null;
                author?: { __typename?: "Author"; name?: string | null } | null;
              }
            | { __typename?: "BlogFeatured" }
            | { __typename?: "Category" }
            | { __typename?: "Cta" }
            | { __typename?: "FaqItem" }
            | { __typename?: "Locale" }
            | { __typename?: "Tag" }
            | null
          >;
        } | null;
      } | null;
    } | null>;
  } | null;
};

export type GetCategoryBySlugQueryVariables = Exact<{
  slug: Scalars["String"]["input"];
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
}>;

export type GetCategoryBySlugQuery = {
  __typename?: "Query";
  categoryCollection?: {
    __typename?: "CategoryCollection";
    items: Array<{
      __typename?: "Category";
      title?: string | null;
      slug?: string | null;
      description?: string | null;
      seoMetaTitle?: string | null;
      seoMetaDescription?: string | null;
      language?: { __typename?: "Locale"; code?: string | null } | null;
      featuredImage?: {
        __typename?: "Asset";
        url?: string | null;
        title?: string | null;
        description?: string | null;
        width?: number | null;
        height?: number | null;
      } | null;
    } | null>;
  } | null;
};

export type GetCategoryCollectionQueryVariables = Exact<{
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  locale: Scalars["String"]["input"];
  skip?: InputMaybe<Scalars["Int"]["input"]>;
}>;

export type GetCategoryCollectionQuery = {
  __typename?: "Query";
  categoryCollection?: {
    __typename?: "CategoryCollection";
    items: Array<{
      __typename?: "Category";
      title?: string | null;
      slug?: string | null;
      description?: string | null;
      sys: { __typename?: "Sys"; id: string };
      language?: { __typename?: "Locale"; code?: string | null } | null;
      featuredImage?: {
        __typename?: "Asset";
        url?: string | null;
        title?: string | null;
        description?: string | null;
        width?: number | null;
        height?: number | null;
      } | null;
      featureIcon?: {
        __typename?: "Asset";
        url?: string | null;
        title?: string | null;
        width?: number | null;
        height?: number | null;
      } | null;
    } | null>;
  } | null;
};

export type GetFeaturedBlogPostsQueryVariables = Exact<{
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  locale: Scalars["String"]["input"];
}>;

export type GetFeaturedBlogPostsQuery = {
  __typename?: "Query";
  blogFeaturedCollection?: {
    __typename?: "BlogFeaturedCollection";
    items: Array<{
      __typename?: "BlogFeatured";
      articlesCollection?: {
        __typename?: "BlogFeaturedArticlesCollection";
        items: Array<{
          __typename?: "Blog";
          title?: string | null;
          description?: string | null;
          slug?: string | null;
          sys: {
            __typename?: "Sys";
            id: string;
            firstPublishedAt?: any | null;
          };
          language?: { __typename?: "Locale"; code?: string | null } | null;
          image?: {
            __typename?: "Asset";
            url?: string | null;
            title?: string | null;
          } | null;
          author?: { __typename?: "Author"; name?: string | null } | null;
        } | null>;
      } | null;
    } | null>;
  } | null;
};

export type GetTagBySlugQueryVariables = Exact<{
  slug: Scalars["String"]["input"];
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  locale?: InputMaybe<Scalars["String"]["input"]>;
}>;

export type GetTagBySlugQuery = {
  __typename?: "Query";
  tagCollection?: {
    __typename?: "TagCollection";
    items: Array<{
      __typename?: "Tag";
      title?: string | null;
      slug?: string | null;
      description?: string | null;
      language?: { __typename?: "Locale"; code?: string | null } | null;
      featuredImage?: {
        __typename?: "Asset";
        url?: string | null;
        title?: string | null;
        description?: string | null;
        width?: number | null;
        height?: number | null;
      } | null;
    } | null>;
  } | null;
};

export type GetTagCollectionQueryVariables = Exact<{
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  preview?: InputMaybe<Scalars["Boolean"]["input"]>;
  locale: Scalars["String"]["input"];
  skip?: InputMaybe<Scalars["Int"]["input"]>;
}>;

export type GetTagCollectionQuery = {
  __typename?: "Query";
  tagCollection?: {
    __typename?: "TagCollection";
    items: Array<{
      __typename?: "Tag";
      title?: string | null;
      slug?: string | null;
      description?: string | null;
      sys: { __typename?: "Sys"; id: string };
      language?: { __typename?: "Locale"; code?: string | null } | null;
    } | null>;
  } | null;
};

export const GetAuthorCollectionDocument = gql`
    query GetAuthorCollection($locale: String!, $preview: Boolean) {
  authorCollection(preview: $preview, where: {language: {code: $locale}}) {
    items {
      name
      language {
        code
      }
      bio
      jobTitle
      seoMetaTitle
      seoMetaDescription
      socialLinks
      profileImage {
        url
        title
        description
      }
    }
  }
}
    `;
export const GetBlogByIdDocument = gql`
    query GetBlogById($id: String!) {
  blogCollection(where: {sys: {id: $id}}, limit: 1) {
    items {
      ... on Blog {
        title
        slug
        description
        language {
          code
        }
        image {
          url
          title
          description
          width
          height
        }
      }
    }
  }
}
    `;
export const GetBlogPostBySlugDocument = gql`
    query GetBlogPostBySlug($slug: String!, $preview: Boolean, $locale: String!, $alternatesLimit: Int!) {
  blogCollection(
    where: {slug: $slug, language: {code: $locale}}
    preview: $preview
    limit: 1
    order: sys_firstPublishedAt_DESC
  ) {
    items {
      sys {
        id
        firstPublishedAt
        publishedAt
      }
      ... on Blog {
        title
        description
        summary
        slug
        language {
          code
        }
        body {
          json
          links {
            assets {
              block {
                sys {
                  id
                }
                url
                title
                description
                width
                height
              }
            }
            entries {
              block {
                __typename
                sys {
                  id
                }
                ... on Cta {
                  title
                  description
                  buttonLabel
                  url
                  cmpid
                  image {
                    url
                    title
                    width
                    height
                  }
                }
              }
              inline {
                __typename
                sys {
                  id
                }
                ... on Cta {
                  title
                  description
                  buttonLabel
                  url
                  cmpid
                  image {
                    url
                    title
                    width
                    height
                  }
                }
              }
            }
          }
        }
        image {
          url
          title
          width
          height
          description
        }
        author {
          name
          jobTitle
          bio
          socialLinks
          profileImage {
            url
            title
            description
          }
        }
        category {
          ... on Category {
            title
            slug
            description
            featuredImage {
              url
              title
              description
              width
              height
            }
            seoMetaTitle
            seoMetaDescription
          }
        }
        tagsCollection(limit: 10) {
          items {
            ... on Tag {
              sys {
                id
              }
              title
              slug
              language {
                code
              }
            }
          }
        }
        faqCollection(limit: 20) {
          items {
            ... on FaqItem {
              sys {
                id
              }
              question
              answer {
                json
              }
            }
          }
        }
        alternatesCollection(limit: $alternatesLimit) {
          items {
            ... on Blog {
              sys {
                id
              }
              slug
              language {
                code
              }
            }
          }
        }
      }
    }
  }
}
    `;
export const GetBlogPostCollectionDocument = gql`
    query GetBlogPostCollection($limit: Int, $preview: Boolean, $locale: String!, $skip: Int) {
  blogCollection(
    limit: $limit
    preview: $preview
    order: sys_firstPublishedAt_DESC
    skip: $skip
    where: {language: {code: $locale}}
  ) {
    items {
      sys {
        id
        firstPublishedAt
        publishedAt
      }
      title
      description
      slug
      language {
        code
      }
      category {
        ... on Category {
          title
          slug
        }
      }
      image {
        url
        title
        width
        height
        description
      }
      author {
        name
        bio
        jobTitle
        socialLinks
        profileImage {
          url
          title
          description
        }
      }
    }
  }
}
    `;
export const GetBlogPostsByCategoryDocument = gql`
    query GetBlogPostsByCategory($categorySlug: String!, $preview: Boolean, $limit: Int, $skip: Int, $locale: String) {
  categoryCollection(
    where: {slug: $categorySlug, language: {code: $locale}}
    limit: 1
    preview: $preview
  ) {
    items {
      sys {
        id
      }
      title
      slug
      language {
        code
      }
      linkedFrom {
        entryCollection(preview: $preview, limit: $limit, skip: $skip) {
          items {
            ... on Blog {
              sys {
                id
                firstPublishedAt
              }
              title
              slug
              description
              language {
                code
              }
              image {
                url
                title
                width
                height
              }
              category {
                ... on Category {
                  title
                  slug
                  language {
                    code
                  }
                }
              }
              author {
                name
              }
            }
          }
        }
      }
    }
  }
}
    `;
export const GetBlogPostsByTagDocument = gql`
    query GetBlogPostsByTag($tagSlug: String!, $preview: Boolean, $limit: Int, $skip: Int, $locale: String) {
  tagCollection(
    where: {slug: $tagSlug, language: {code: $locale}}
    limit: 1
    preview: $preview
  ) {
    items {
      sys {
        id
      }
      title
      slug
      language {
        code
      }
      linkedFrom {
        entryCollection(preview: $preview, limit: $limit, skip: $skip) {
          items {
            ... on Blog {
              sys {
                id
                firstPublishedAt
              }
              title
              slug
              description
              language {
                code
              }
              image {
                url
                title
                width
                height
              }
              category {
                ... on Category {
                  title
                  slug
                  language {
                    code
                  }
                }
              }
              author {
                name
              }
            }
          }
        }
      }
    }
  }
}
    `;
export const GetCategoryBySlugDocument = gql`
    query GetCategoryBySlug($slug: String!, $preview: Boolean, $locale: String) {
  categoryCollection(
    where: {slug: $slug, language: {code: $locale}}
    limit: 1
    preview: $preview
  ) {
    items {
      ... on Category {
        title
        slug
        description
        language {
          code
        }
        featuredImage {
          url
          title
          description
          width
          height
        }
        seoMetaTitle
        seoMetaDescription
      }
    }
  }
}
    `;
export const GetCategoryCollectionDocument = gql`
    query GetCategoryCollection($limit: Int, $preview: Boolean, $locale: String!, $skip: Int) {
  categoryCollection(
    limit: $limit
    preview: $preview
    where: {language: {code: $locale}}
    skip: $skip
  ) {
    items {
      sys {
        id
      }
      title
      slug
      language {
        code
      }
      description
      featuredImage {
        url
        title
        description
        width
        height
      }
      featureIcon {
        url
        title
        width
        height
      }
    }
  }
}
    `;
export const GetFeaturedBlogPostsDocument = gql`
    query GetFeaturedBlogPosts($limit: Int, $preview: Boolean, $locale: String!) {
  blogFeaturedCollection(
    limit: 1
    preview: $preview
    where: {language: {code: $locale}}
  ) {
    items {
      articlesCollection(limit: $limit, preview: $preview) {
        items {
          sys {
            id
            firstPublishedAt
          }
          title
          description
          slug
          language {
            code
          }
          image {
            url
            title
          }
          author {
            name
          }
        }
      }
    }
  }
}
    `;
export const GetTagBySlugDocument = gql`
    query GetTagBySlug($slug: String!, $preview: Boolean, $locale: String) {
  tagCollection(
    where: {slug: $slug, language: {code: $locale}}
    limit: 1
    preview: $preview
  ) {
    items {
      ... on Tag {
        title
        slug
        description
        language {
          code
        }
        featuredImage {
          url
          title
          description
          width
          height
        }
      }
    }
  }
}
    `;
export const GetTagCollectionDocument = gql`
    query GetTagCollection($limit: Int, $preview: Boolean, $locale: String!, $skip: Int) {
  tagCollection(
    limit: $limit
    preview: $preview
    where: {language: {code: $locale}}
    skip: $skip
    order: title_ASC
  ) {
    items {
      sys {
        id
      }
      title
      slug
      description
      language {
        code
      }
    }
  }
}
    `;

export type SdkFunctionWrapper = <T>(
  action: (requestHeaders?: Record<string, string>) => Promise<T>,
  operationName: string,
  operationType?: string,
  variables?: any,
) => Promise<T>;

const defaultWrapper: SdkFunctionWrapper = (
  action,
  _operationName,
  _operationType,
  _variables,
) => action();

export function getSdk(
  client: GraphQLClient,
  withWrapper: SdkFunctionWrapper = defaultWrapper,
) {
  return {
    GetAuthorCollection(
      variables: GetAuthorCollectionQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetAuthorCollectionQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetAuthorCollectionQuery>(
            GetAuthorCollectionDocument,
            variables,
            { ...requestHeaders, ...wrappedRequestHeaders },
          ),
        "GetAuthorCollection",
        "query",
        variables,
      );
    },
    GetBlogById(
      variables: GetBlogByIdQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetBlogByIdQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetBlogByIdQuery>(GetBlogByIdDocument, variables, {
            ...requestHeaders,
            ...wrappedRequestHeaders,
          }),
        "GetBlogById",
        "query",
        variables,
      );
    },
    GetBlogPostBySlug(
      variables: GetBlogPostBySlugQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetBlogPostBySlugQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetBlogPostBySlugQuery>(
            GetBlogPostBySlugDocument,
            variables,
            { ...requestHeaders, ...wrappedRequestHeaders },
          ),
        "GetBlogPostBySlug",
        "query",
        variables,
      );
    },
    GetBlogPostCollection(
      variables: GetBlogPostCollectionQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetBlogPostCollectionQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetBlogPostCollectionQuery>(
            GetBlogPostCollectionDocument,
            variables,
            { ...requestHeaders, ...wrappedRequestHeaders },
          ),
        "GetBlogPostCollection",
        "query",
        variables,
      );
    },
    GetBlogPostsByCategory(
      variables: GetBlogPostsByCategoryQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetBlogPostsByCategoryQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetBlogPostsByCategoryQuery>(
            GetBlogPostsByCategoryDocument,
            variables,
            { ...requestHeaders, ...wrappedRequestHeaders },
          ),
        "GetBlogPostsByCategory",
        "query",
        variables,
      );
    },
    GetBlogPostsByTag(
      variables: GetBlogPostsByTagQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetBlogPostsByTagQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetBlogPostsByTagQuery>(
            GetBlogPostsByTagDocument,
            variables,
            { ...requestHeaders, ...wrappedRequestHeaders },
          ),
        "GetBlogPostsByTag",
        "query",
        variables,
      );
    },
    GetCategoryBySlug(
      variables: GetCategoryBySlugQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetCategoryBySlugQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetCategoryBySlugQuery>(
            GetCategoryBySlugDocument,
            variables,
            { ...requestHeaders, ...wrappedRequestHeaders },
          ),
        "GetCategoryBySlug",
        "query",
        variables,
      );
    },
    GetCategoryCollection(
      variables: GetCategoryCollectionQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetCategoryCollectionQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetCategoryCollectionQuery>(
            GetCategoryCollectionDocument,
            variables,
            { ...requestHeaders, ...wrappedRequestHeaders },
          ),
        "GetCategoryCollection",
        "query",
        variables,
      );
    },
    GetFeaturedBlogPosts(
      variables: GetFeaturedBlogPostsQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetFeaturedBlogPostsQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetFeaturedBlogPostsQuery>(
            GetFeaturedBlogPostsDocument,
            variables,
            { ...requestHeaders, ...wrappedRequestHeaders },
          ),
        "GetFeaturedBlogPosts",
        "query",
        variables,
      );
    },
    GetTagBySlug(
      variables: GetTagBySlugQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetTagBySlugQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetTagBySlugQuery>(GetTagBySlugDocument, variables, {
            ...requestHeaders,
            ...wrappedRequestHeaders,
          }),
        "GetTagBySlug",
        "query",
        variables,
      );
    },
    GetTagCollection(
      variables: GetTagCollectionQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
    ): Promise<GetTagCollectionQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<GetTagCollectionQuery>(
            GetTagCollectionDocument,
            variables,
            { ...requestHeaders, ...wrappedRequestHeaders },
          ),
        "GetTagCollection",
        "query",
        variables,
      );
    },
  };
}
export type Sdk = ReturnType<typeof getSdk>;
