import type { Asset, Entry, EntrySkeletonType } from "contentful";

export interface AuthorFields {
  name: string;
  image?: Asset;
}

export interface AuthorSkeleton extends EntrySkeletonType {
  contentTypeId: "author"; // Assuming 'author' is the content type ID
  fields: AuthorFields;
}

export type AuthorEntry = Entry<AuthorSkeleton, undefined, string>;
