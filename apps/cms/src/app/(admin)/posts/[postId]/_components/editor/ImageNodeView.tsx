"use client";

import {
  IMAGE_ALIGNMENTS,
  IMAGE_SIZES,
  type ImageAlignment,
  type ImageSize,
} from "@cms/constants/editor";
import { cn } from "@heroui/react";
import type { ReactNodeViewProps } from "@tiptap/react";
import { NodeViewWrapper } from "@tiptap/react";
import { useEffect, useRef } from "react";

/**
 * An image as it will publish: the picture at the width and alignment chosen for it, with its
 * caption editable in place. The controls live in the editor's own toolbar rather than floating
 * here — two toolbars competing for the same corner of the screen is what this replaced.
 *
 * The caption is not the alt text. Alt describes the image to someone who cannot see it and is
 * never rendered; the caption is a line of copy printed under the image for everyone. Labelled
 * below, because a bare text field under an image does not say which of the two it is.
 */
export function ImageNodeView({
  node,
  selected,
  updateAttributes,
}: ReactNodeViewProps) {
  const alt = String(node.attrs.alt ?? "");
  // Null and "" mean different things here: null is a caption nobody has touched, "" is one
  // somebody deliberately emptied. Collapsing them would make a cleared caption refill itself on
  // the next reload.
  const storedCaption = node.attrs.caption as string | null | undefined;
  const caption = storedCaption ?? "";
  const hasFilledFromAlt = useRef(false);

  /**
   * A migrated image arrives with alt written and no caption at all. Opening it fills the caption
   * from the alt once, so the two do not have to be typed twice — the editor's unsaved-changes
   * marker shows it happened, and clearing it afterwards sticks.
   */
  useEffect(() => {
    if (!selected || hasFilledFromAlt.current) return;
    if (storedCaption != null || !alt) return;

    hasFilledFromAlt.current = true;
    updateAttributes({ caption: alt });
  }, [alt, selected, storedCaption, updateAttributes]);
  const size = (node.attrs.size ?? "full") as ImageSize;
  const align = (node.attrs.align ?? "center") as ImageAlignment;

  const width =
    IMAGE_SIZES.find((option) => option.id === size)?.width ?? "w-full";
  const justify =
    IMAGE_ALIGNMENTS.find((option) => option.id === align)?.justify ??
    "justify-center";

  return (
    <NodeViewWrapper className={cn("my-6 flex", justify)}>
      <figure
        className={cn(
          "overflow-hidden rounded-xl border transition-colors",
          width,
          selected ? "border-accent" : "border-border/30",
        )}
      >
        {/* biome-ignore lint/performance/noImgElement: an editor-supplied URL of unknown
            dimensions, inside a contenteditable — next/image needs both and owns the DOM node. */}
        <img
          alt={alt}
          className="h-auto w-full"
          draggable={false}
          src={String(node.attrs.src ?? "")}
        />

        {/* Drawn the way it publishes — centred, quiet, under the picture — so the editor shows
            the caption rather than a form field that happens to hold one. `contentEditable={false}`
            or ProseMirror treats typing in here as document edits. */}
        <figcaption
          className="bg-background/40 px-5 py-3"
          contentEditable={false}
        >
          <input
            aria-label="Image caption"
            className="w-full bg-transparent text-center text-foreground/55 text-xs leading-relaxed outline-none transition-colors placeholder:text-foreground/20 hover:text-foreground/75 focus:text-foreground"
            // The raw value, empty string included — see `storedCaption` above.
            onChange={(event) =>
              updateAttributes({ caption: event.target.value })
            }
            placeholder="Add a caption…"
            value={caption}
          />
        </figcaption>
      </figure>
    </NodeViewWrapper>
  );
}
