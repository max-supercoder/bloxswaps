import type { Entry, EntrySkeletonType } from 'contentful';

export interface TagFields {
  title: string;
  description?: string;
}

export interface TagSkeleton extends EntrySkeletonType {
  contentTypeId: 'tag';
  fields: TagFields;
}

export type TagEntry = Entry<TagSkeleton, undefined, string>;
