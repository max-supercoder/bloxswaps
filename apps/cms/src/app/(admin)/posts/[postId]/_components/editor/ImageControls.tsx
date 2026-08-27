"use client";

import { uploadImageAction } from "@cms/app/(admin)/posts/[postId]/media-actions";
import {
  IMAGE_ALIGNMENTS,
  IMAGE_SIZES,
  type ImageAlignment,
  type ImageSize,
} from "@cms/constants/editor";
import { MEDIA_ACCEPT_ATTRIBUTE } from "@cms/constants/media";
import { cn } from "@heroui/react";
import {
  SpinnerIcon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import type { Editor } from "@tiptap/react";
import { useRef, useState } from "react";

const ALIGN_ICONS = {
  left: TextAlignLeftIcon,
  center: TextAlignCenterIcon,
  right: TextAlignRightIcon,
} as const;

/**
 * The popup an image gets when it is selected, the same way a text selection gets one. Size,
 * alignment, replace, delete and the alt text — everything about the image that is not the image.
 */
export function ImageControls({ editor }: { editor: Editor }) {
  const replaceRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const attrs = editor.getAttributes("image");
  const alt = String(attrs.alt ?? "");
  // Null is a caption nobody has written; "" is one somebody emptied on purpose. See ImageNodeView.
  const storedCaption = attrs.caption as string | null | undefined;
  const size = (attrs.size ?? "full") as ImageSize;
  const align = (attrs.align ?? "center") as ImageAlignment;

  // No `.focus()`: an attribute change does not move the selection, and focusing the document on
  // every keystroke would pull the caret out of the alt field after each character.
  const update = (values: Record<string, unknown>) =>
    editor.chain().updateAttributes("image", values).run();

  /**
   * Alt drives the caption, the way the post title drives its slug: it follows until someone
   * writes their own, which is the moment the caption stops being a convenience and becomes a
   * decision. Comparing against the *previous* alt is what detects that, so no extra flag has to
   * be stored in the document.
   */
  const setAlt = (next: string) =>
    update({
      alt: next,
      ...(storedCaption == null || storedCaption === alt
        ? { caption: next }
        : {}),
    });

  const replace = async (file: File) => {
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.set("file", file);
      update({ src: await uploadImageAction(formData) });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex w-max max-w-lg flex-col gap-1.5 rounded-lg border border-border/60 bg-overlay p-1.5 shadow-black/50 shadow-xl">
      <div className="flex flex-wrap items-center gap-1">
        {IMAGE_SIZES.map((option) => (
          <Control
            isActive={size === option.id}
            key={option.id}
            label={`Size ${option.label}`}
            onPress={() => update({ size: option.id })}
          >
            {option.label}
          </Control>
        ))}

        <Divider />

        {IMAGE_ALIGNMENTS.map((option) => {
          const Icon = ALIGN_ICONS[option.id];

          return (
            <Control
              isActive={align === option.id}
              key={option.id}
              label={option.label}
              onPress={() => update({ align: option.id })}
            >
              <Icon size={14} />
            </Control>
          );
        })}

        <Divider />

        <Control
          label="Replace image"
          onPress={() => replaceRef.current?.click()}
        >
          {isUploading ? (
            <SpinnerIcon className="animate-spin" size={13} />
          ) : (
            "Replace"
          )}
        </Control>
        <Control
          label="Remove image"
          onPress={() => editor.chain().focus().deleteSelection().run()}
        >
          <TrashIcon size={13} />
        </Control>
      </div>

      <div className="flex items-center gap-2">
        <span className="shrink-0 font-bold text-[10px] text-foreground/40 uppercase tracking-wider">
          Alt
        </span>
        <input
          aria-label="Image alt text"
          className="min-w-0 flex-1 rounded-md border border-border/50 bg-background px-2 py-1 text-foreground text-xs outline-none placeholder:text-foreground/25 focus:border-accent/70"
          onChange={(event) => setAlt(event.target.value)}
          placeholder="Describe this image for screen readers and search"
          value={alt}
        />
        {/* Stated rather than left to be noticed. An image with no alt is invisible to a reader
            using a screen reader and worth nothing in search. */}
        <span
          className={cn(
            "shrink-0 rounded-full border px-2 py-0.5 font-bold text-[10px]",
            alt.trim()
              ? "border-success/30 bg-success/10 text-success"
              : "border-danger/30 bg-danger/10 text-danger",
          )}
        >
          {alt.trim() ? "Alt set" : "Missing alt"}
        </span>
      </div>

      <input
        accept={MEDIA_ACCEPT_ATTRIBUTE}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared first so re-picking the same file fires change again.
          event.target.value = "";
          if (file) void replace(file);
        }}
        ref={replaceRef}
        type="file"
      />
    </div>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px bg-border/60" />;

function Control({
  children,
  isActive,
  label,
  onPress,
}: {
  children: React.ReactNode;
  isActive?: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <button
      aria-label={label}
      className={cn(
        "flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 font-bold text-xs transition-colors",
        isActive
          ? "border-accent/60 bg-accent/15 text-accent"
          : "border-transparent text-foreground/70 hover:bg-surface/70 hover:text-foreground",
      )}
      onClick={onPress}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}
