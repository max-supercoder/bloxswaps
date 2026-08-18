"use client";

import type { BannerResponseDto } from "@bloxswaps/dto";
import { Button, Card, cn, Spinner, toast } from "@heroui/react";
import { PlusIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import {
  useBannerMutations,
  useBannersQuery,
  usePostsQuery,
} from "@web/src/hooks/admin/useContentQueries";
import { motion } from "motion/react";
import { useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import {
  FIELD_INPUT_CLASS,
  FIELD_LABEL_CLASS,
  ImageUploadField,
} from "../fields";

/** A post as the selector shows it — the id is what gets saved, the title is what an editor reads. */
type BannerPostSummary = BannerResponseDto["posts"][number];

/** The editable shape of a banner, shared by the create form and each card's edit mode. */
interface BannerDraft {
  anchorText: BannerResponseDto["anchorText"];
  linkUrl: BannerResponseDto["linkUrl"];
  imageUrl: NonNullable<BannerResponseDto["imageUrl"]>;
  heading: NonNullable<BannerResponseDto["heading"]>;
  body: NonNullable<BannerResponseDto["body"]>;
  // Whole summaries rather than ids: the chips need titles, and carrying only ids would mean
  // looking each one up again in a list the picker has already thrown away.
  posts: BannerPostSummary[];
}

const EMPTY_DRAFT: BannerDraft = {
  anchorText: "",
  linkUrl: "",
  imageUrl: "",
  heading: "",
  body: "",
  posts: [],
};

const toDraft = (banner: BannerResponseDto): BannerDraft => ({
  anchorText: banner.anchorText,
  linkUrl: banner.linkUrl,
  imageUrl: banner.imageUrl ?? "",
  heading: banner.heading ?? "",
  body: banner.body ?? "",
  posts: banner.posts,
});

// Blank strings are stored as null, so "no heading" is a real absence rather than an empty line
// the renderer would still lay out.
const orNull = (value: string) => value.trim() || null;

/**
 * Picks the posts a banner runs in. The list is searched server-side rather than loaded whole —
 * there are hundreds of posts and this is a picker, not a catalogue.
 */
function PostSelector({
  selected,
  onChange,
}: {
  selected: BannerPostSummary[];
  onChange: (posts: BannerPostSummary[]) => void;
}) {
  const [search, setSearch] = useState("");
  const { data: results } = usePostsQuery({
    search: search.trim() || undefined,
    pageSize: 8,
  });

  const selectedIds = selected.map((post) => post.id);
  const matches = (results?.items ?? []).filter(
    (post) => !selectedIds.includes(post.id),
  );

  return (
    <div>
      <div className={FIELD_LABEL_CLASS}>Runs in</div>

      {selected.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {selected.map((post) => (
            <span
              key={post.id}
              className="flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent"
            >
              {post.title}
              <button
                aria-label={`Remove ${post.title}`}
                className="transition-colors hover:text-white"
                type="button"
                onClick={() =>
                  onChange(selected.filter((item) => item.id !== post.id))
                }
              >
                <XIcon size={11} weight="bold" />
              </button>
            </span>
          ))}
        </div>
      )}

      <input
        aria-label="Search posts"
        className={FIELD_INPUT_CLASS}
        placeholder="Search posts to add"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {search.trim() && (
        <div className="mt-1.5 flex flex-col gap-1">
          {matches.map((post) => {
            const source = post.translations[0];
            const summary = {
              id: post.id,
              title: source?.title ?? "Untitled",
              slug: source?.slug ?? "",
            };

            return (
              <button
                key={post.id}
                className="rounded-md border border-border/50 px-2 py-1 text-left text-[11px] text-white/70 transition-colors hover:border-accent/40 hover:text-white"
                type="button"
                onClick={() => {
                  onChange([...selected, summary]);
                  setSearch("");
                }}
              >
                {summary.title}
              </button>
            );
          })}
          {matches.length === 0 && (
            <span className="text-[11px] text-white/30">No posts match.</span>
          )}
        </div>
      )}
    </div>
  );
}

function BannerFields({
  draft,
  onChange,
}: {
  draft: BannerDraft;
  onChange: (patch: Partial<BannerDraft>) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className={FIELD_LABEL_CLASS}>Anchor text</div>
        <input
          aria-label="Anchor text"
          className={FIELD_INPUT_CLASS}
          placeholder="Trade MM2 Items"
          value={draft.anchorText}
          onChange={(event) => onChange({ anchorText: event.target.value })}
        />
      </div>

      <div>
        <div className={FIELD_LABEL_CLASS}>Link URL</div>
        <input
          aria-label="Link URL"
          className={cn(FIELD_INPUT_CLASS, "font-mono")}
          placeholder="/trade-mm2"
          value={draft.linkUrl}
          onChange={(event) => onChange({ linkUrl: event.target.value })}
        />
      </div>

      <ImageUploadField
        label="Background image"
        value={draft.imageUrl}
        onChange={(imageUrl) => onChange({ imageUrl })}
      />

      {/* Not in the written brief, but both appear in the design the issue links to. Optional, so
          a banner that only wants a button still works. */}
      <div>
        <div className={FIELD_LABEL_CLASS}>Heading (optional)</div>
        <input
          aria-label="Heading"
          className={FIELD_INPUT_CLASS}
          placeholder="Trade MM2 items instantly"
          value={draft.heading}
          onChange={(event) => onChange({ heading: event.target.value })}
        />
      </div>

      <div>
        <div className={FIELD_LABEL_CLASS}>Body (optional)</div>
        <input
          aria-label="Body"
          className={FIELD_INPUT_CLASS}
          placeholder="No middleman, no scams. Bot trades in seconds."
          value={draft.body}
          onChange={(event) => onChange({ body: event.target.value })}
        />
      </div>

      <PostSelector
        selected={draft.posts}
        onChange={(posts) => onChange({ posts })}
      />
    </div>
  );
}

/**
 * The request body every save sends. Cleared copy goes as `null`, which the API persists as a
 * clear — `?? undefined` used to drop the field instead, so clearing silently kept the old value.
 */
const toRequest = (draft: BannerDraft) => ({
  anchorText: draft.anchorText.trim(),
  linkUrl: draft.linkUrl.trim(),
  imageUrl: orNull(draft.imageUrl),
  heading: orNull(draft.heading),
  body: orNull(draft.body),
  postIds: draft.posts.map((post) => post.id),
});

function NewBannerForm({ onDone }: { onDone: () => void }) {
  const { createBanner } = useBannerMutations();
  const [draft, setDraft] = useState<BannerDraft>(EMPTY_DRAFT);

  const canCreate = !!draft.anchorText.trim() && !!draft.linkUrl.trim();

  const onCreate = () =>
    createBanner.mutate(toRequest(draft), {
      onSuccess: () => {
        toast.success("Banner created");
        onDone();
      },
    });

  return (
    <Card className="flex flex-col gap-3 border border-accent/40 bg-overlay p-4">
      <div className={FIELD_LABEL_CLASS}>New banner</div>

      <BannerFields
        draft={draft}
        onChange={(patch) => setDraft({ ...draft, ...patch })}
      />

      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onPress={onDone}>
          Cancel
        </Button>
        <Button
          className="bg-btn-grad border border-accent text-white"
          isDisabled={!canCreate}
          isPending={createBanner.isPending}
          size="sm"
          onPress={onCreate}
        >
          Create banner
        </Button>
      </div>
    </Card>
  );
}

function BannerCard({ banner }: { banner: BannerResponseDto }) {
  const { updateBanner, deleteBanner } = useBannerMutations();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<BannerDraft>(toDraft(banner));

  const onCancel = () => {
    setDraft(toDraft(banner));
    setIsEditing(false);
  };

  const onSave = () =>
    updateBanner.mutate(
      { bannerId: banner.id, ...toRequest(draft) },
      {
        onSuccess: () => {
          toast.success("Banner saved");
          setIsEditing(false);
        },
      },
    );

  return (
    <Card className="flex flex-col gap-3 border border-border/30 bg-overlay p-4">
      {isEditing ? (
        <>
          <BannerFields
            draft={draft}
            onChange={(patch) => setDraft({ ...draft, ...patch })}
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onPress={onCancel}>
              Cancel
            </Button>
            <Button
              className="bg-btn-grad border border-accent text-white"
              isPending={updateBanner.isPending}
              size="sm"
              onPress={onSave}
            >
              Save
            </Button>
          </div>
        </>
      ) : (
        <div className="flex items-center gap-4">
          {/* A plain img, not next/image: this is a 56px admin thumbnail of an editor-supplied
              URL, and the optimiser is off for this project anyway. */}
          {banner.imageUrl ? (
            // biome-ignore lint/performance/noImgElement: admin thumbnail of an arbitrary URL
            <img
              alt=""
              className="h-14 w-24 shrink-0 rounded-md object-cover"
              src={banner.imageUrl}
            />
          ) : (
            <div className="h-14 w-24 shrink-0 rounded-md bg-white/5" />
          )}

          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-white">
              {banner.heading || banner.anchorText}
            </div>
            <div className="truncate font-mono text-[11px] text-white/30">
              {banner.linkUrl}
            </div>
            <div className="mt-1 text-[11px] text-white/50">
              {banner.posts.length === 0
                ? "Not running in any post yet"
                : `Runs in ${banner.posts.length} post${banner.posts.length === 1 ? "" : "s"}`}
            </div>
          </div>

          <Button size="sm" variant="ghost" onPress={() => setIsEditing(true)}>
            Manage
          </Button>
          <button
            aria-label="Delete banner"
            className="shrink-0 text-white/40 transition-colors hover:text-danger"
            type="button"
            onClick={() =>
              deleteBanner.mutate(banner.id, {
                onSuccess: () => toast.success("Banner deleted"),
              })
            }
          >
            <TrashIcon size={15} />
          </button>
        </div>
      )}
    </Card>
  );
}

export default function ManageBanners() {
  const { data: banners, isPending } = useBannersQuery();
  const [isCreating, setIsCreating] = useState(false);

  if (isPending)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button
          className="bg-btn-grad border border-accent text-white"
          isDisabled={isCreating}
          size="sm"
          onPress={() => setIsCreating(true)}
        >
          <PlusIcon size={13} weight="bold" />
          New banner
        </Button>
      </div>

      {isCreating && <NewBannerForm onDone={() => setIsCreating(false)} />}

      {banners?.length ? (
        <motion.div
          animate="show"
          className="flex flex-col gap-3"
          initial="hidden"
          variants={ADMIN_ANIMATION_VARIANTS.container}
        >
          {banners.map((banner) => (
            <motion.div
              key={banner.id}
              variants={ADMIN_ANIMATION_VARIANTS.cardLift}
            >
              <BannerCard banner={banner} />
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <Card className="border border-border/30 bg-overlay py-10 text-center text-sm text-white/50">
          No banners yet. A banner is a CTA card rendered inside the posts you
          assign it to.
        </Card>
      )}
    </div>
  );
}
