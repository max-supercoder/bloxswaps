"use client";

import { Field, TextInput } from "@cms/app/(admin)/_components/fields";
import { ImageUploadField } from "@cms/app/(admin)/_components/ImageUploadField";
import { RichTextEditor } from "@cms/app/(admin)/posts/[postId]/_components/RichTextEditor";
import type { Prisma } from "@cms/generated/client";
import type { SocialLink } from "@cms/lib/admin/authors";
import { SocialLinkRows } from "./SocialLinkRows";

/// The editable fields of an author, shared by the create form and each card's edit mode — the
/// two would otherwise drift, and a field missing from one of them is invisible until someone
/// notices a byline is incomplete.
export interface AuthorDraft {
  name: string;
  title: string;
  avatarUrl: string;
  bio: Prisma.JsonValue;
  socialLinks: SocialLink[];
}

export function AuthorFields({
  draft,
  onChange,
}: {
  draft: AuthorDraft;
  onChange: (patch: Partial<AuthorDraft>) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name">
          <TextInput
            onChange={(name) => onChange({ name })}
            placeholder="Jane Doe"
            value={draft.name}
          />
        </Field>

        <Field label="Job title">
          <TextInput
            onChange={(title) => onChange({ title })}
            placeholder="Senior Content Writer"
            value={draft.title}
          />
        </Field>
      </div>

      <Field label="Profile image">
        <ImageUploadField
          onChange={(avatarUrl) => onChange({ avatarUrl })}
          shape="avatar"
          value={draft.avatarUrl}
        />
      </Field>

      <Field label="Bio">
        <RichTextEditor
          body={draft.bio}
          size="compact"
          // The editor emits InputJsonValue and the draft stores JsonValue: the same document,
          // differing only in readonly-ness, so this crosses the two representations once here
          // rather than splitting bio into a seed and an edit.
          onChange={(bio) => onChange({ bio: bio as Prisma.JsonValue })}
        />
      </Field>

      <Field label="Social links">
        <SocialLinkRows
          links={draft.socialLinks}
          onChange={(socialLinks) => onChange({ socialLinks })}
        />
      </Field>
    </div>
  );
}
