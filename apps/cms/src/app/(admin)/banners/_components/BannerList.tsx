"use client";

import { ImageUploadField } from "@cms/app/(admin)/_components/ImageUploadField";
import {
  createBannerAction,
  deleteBannerAction,
  updateBannerAction,
} from "@cms/app/(admin)/banners/actions";
import {
  FIELD_INPUT_CLASS,
  PANEL_CLASS,
  PRIMARY_ACTION_CLASS,
} from "@cms/constants/admin";
import type { AdminBanner, BannerInput } from "@cms/lib/admin/banners";
import { Card, cn } from "@heroui/react";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { type PickedPost, PostPicker } from "./PostPicker";

interface Draft {
  anchorText: string;
  linkUrl: string;
  imageUrl: string;
  heading: string;
  body: string;
  posts: PickedPost[];
}

const EMPTY: Draft = {
  anchorText: "",
  linkUrl: "",
  imageUrl: "",
  heading: "",
  body: "",
  posts: [],
};

/// The optional columns are stored null rather than "", so an untouched field does not read as one
/// somebody deliberately emptied.
const toInput = (draft: Draft): BannerInput => ({
  anchorText: draft.anchorText.trim(),
  linkUrl: draft.linkUrl.trim(),
  imageUrl: draft.imageUrl.trim() || null,
  heading: draft.heading.trim() || null,
  body: draft.body.trim() || null,
  postIds: draft.posts.map((post) => post.id),
});

const toDraft = (banner: AdminBanner): Draft => ({
  anchorText: banner.anchorText,
  linkUrl: banner.linkUrl,
  imageUrl: banner.imageUrl ?? "",
  heading: banner.heading ?? "",
  body: banner.body ?? "",
  posts: banner.posts.map((post) => ({
    id: post.id,
    title: post.translations[0]?.title ?? "Untitled",
  })),
});

export function BannerList({ banners }: { banners: AdminBanner[] }) {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        {!isCreating && (
          <button
            className={PRIMARY_ACTION_CLASS}
            onClick={() => setIsCreating(true)}
            type="button"
          >
            <PlusIcon size={13} weight="bold" />
            New banner
          </button>
        )}
      </div>

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-4 py-2.5 text-danger text-xs">
          {error}
        </p>
      )}

      {isCreating && (
        <BannerCard
          onCancel={() => setIsCreating(false)}
          onError={setError}
          onSave={createBannerAction}
        />
      )}

      {banners.length === 0 && !isCreating && (
        <Card className={cn(PANEL_CLASS, "px-4 py-12 text-center")}>
          <p className="font-semibold text-foreground text-sm">
            No banners yet
          </p>
          <p className="mx-auto mt-1 max-w-sm text-foreground/50 text-xs">
            A banner is a call to action printed inside a post. Add one and
            choose which posts it runs in.
          </p>
        </Card>
      )}

      {banners.map((banner) => (
        <BannerCard banner={banner} key={banner.id} onError={setError} />
      ))}
    </div>
  );
}

function BannerCard({
  banner,
  onCancel,
  onError,
  onSave,
}: {
  /// Absent while creating — the same card serves both, because a new banner and an existing one
  /// need exactly the same fields.
  banner?: AdminBanner;
  onCancel?: () => void;
  onError: (message: string | null) => void;
  onSave?: (input: BannerInput) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Draft>(banner ? toDraft(banner) : EMPTY);
  const [isPending, startTransition] = useTransition();

  const set = (values: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...values }));

  const canSave = Boolean(draft.anchorText.trim() && draft.linkUrl.trim());

  const run = (action: () => Promise<void>) =>
    startTransition(async () => {
      onError(null);
      try {
        await action();
        onCancel?.();
      } catch (caught) {
        onError((caught as Error).message);
      }
    });

  const save = () =>
    run(async () => {
      if (onSave) return onSave(toInput(draft));
      if (banner) return updateBannerAction(banner.id, toInput(draft));
    });

  return (
    <Card
      className={cn(
        PANEL_CLASS,
        "flex flex-col gap-3.5 p-4",
        !banner && "border-accent/40",
      )}
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Labelled label="Anchor text">
          <input
            aria-label="Anchor text"
            className={FIELD_INPUT_CLASS}
            onChange={(event) => set({ anchorText: event.target.value })}
            placeholder="Trade MM2 Items"
            value={draft.anchorText}
          />
        </Labelled>

        <Labelled label="Link URL">
          <input
            aria-label="Link URL"
            className={cn(FIELD_INPUT_CLASS, "font-mono")}
            onChange={(event) => set({ linkUrl: event.target.value })}
            placeholder="/trade-mm2"
            value={draft.linkUrl}
          />
        </Labelled>

        <Labelled label="Heading (optional)">
          <input
            aria-label="Heading"
            className={FIELD_INPUT_CLASS}
            onChange={(event) => set({ heading: event.target.value })}
            placeholder="Trade MM2 items instantly"
            value={draft.heading}
          />
        </Labelled>

        <Labelled label="Body (optional)">
          <input
            aria-label="Body"
            className={FIELD_INPUT_CLASS}
            onChange={(event) => set({ body: event.target.value })}
            placeholder="No middleman, no scams. Bot trades in seconds."
            value={draft.body}
          />
        </Labelled>
      </div>

      <Labelled label="Background image (optional)">
        {/* Capped here rather than in the field: it renders 16:9 at full width, which is right in
            the post editor’s narrow rail and a half-screen hero in a card this wide. */}
        <div className="max-w-sm">
          <ImageUploadField
            onChange={(url) => set({ imageUrl: url })}
            value={draft.imageUrl}
          />
        </div>
      </Labelled>

      <PostPicker onChange={(posts) => set({ posts })} selected={draft.posts} />

      <div className="flex items-center justify-between gap-3 border-border/40 border-t pt-3">
        {banner ? (
          <button
            aria-label={`Delete ${banner.anchorText}`}
            className="flex items-center gap-1.5 rounded-md px-2 py-1.5 font-bold text-foreground/40 text-xs transition-colors hover:bg-danger/10 hover:text-danger"
            disabled={isPending}
            onClick={() => run(() => deleteBannerAction(banner.id))}
            type="button"
          >
            <TrashIcon size={14} />
            Delete
          </button>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              className="rounded-md px-3 py-1.5 font-bold text-foreground/60 text-xs transition-colors hover:text-foreground"
              onClick={onCancel}
              type="button"
            >
              Cancel
            </button>
          )}
          <button
            className={cn(PRIMARY_ACTION_CLASS, "disabled:opacity-40")}
            disabled={!canSave || isPending}
            onClick={save}
            type="button"
          >
            {isPending ? "Saving…" : banner ? "Save banner" : "Create banner"}
          </button>
        </div>
      </div>
    </Card>
  );
}

function Labelled({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="font-bold text-[11px] text-foreground/50 uppercase tracking-wider">
        {label}
      </span>
      {children}
    </div>
  );
}
