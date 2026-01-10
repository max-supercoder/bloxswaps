import type { Document } from "@contentful/rich-text-types";
import type { Asset, Entry, EntrySkeletonType } from "contentful";
import type { AuthorEntry } from "./Author";
import type { TagEntry } from "./Tag";

export interface PostFields {
  title: string;
  slug: string;
  coverImage?: Asset;
  author?: AuthorEntry;
  tags?: TagEntry[];
  shortDescription?: string;
  body?: Document; // Using Document for rich text
  game?: string;
  // conclusions field will be handled after clarification
}

export interface PostSkeleton extends EntrySkeletonType {
  contentTypeId: "post";
  fields: PostFields;
}

export type PostEntry = Entry<PostSkeleton, undefined, string>;
