"use client";

import { uploadImageAction } from "@cms/app/(admin)/posts/[postId]/media-actions";
import { FIELD_INPUT_CLASS } from "@cms/constants/admin";
import { MEDIA_ACCEPT_ATTRIBUTE } from "@cms/constants/media";
import { cn } from "@heroui/react";
import {
  SpinnerIcon,
  TrashIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { useRef, useState } from "react";

/**
 * Uploads a file and writes the resulting URL back, with the URL itself left editable so an image
 * already hosted elsewhere can still be pasted in — which is how every migrated cover got here.
 *
 * `shape` exists because the callers want genuinely different pictures: a post cover is a 16:9
 * hero, an author avatar is a face, a category icon is a small game logo. Previewing either of the
 * last two in a letterbox crops them and tells the editor to upload 1920x1080, which is the wrong
 * advice for both.
 */
export function ImageUploadField({
  onChange,
  shape = "wide",
  value,
}: {
  onChange: (url: string) => void;
  shape?: "wide" | "avatar" | "square";
  value: string;
}) {
  /// Everything that is not a hero behaves alike — a small fixed box, sized to its content, with
  /// no aspect ratio to fill and no hero dimensions to recommend. Only the corners differ.
  const isCompact = shape !== "wide";
  const frame = {
    wide: "aspect-video w-full rounded-md",
    avatar: "size-28 rounded-full",
    square: "size-28 rounded-md",
  }[shape];
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setError(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.set("file", file);
      onChange(await uploadImageAction(formData));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div>
      {value ? (
        <div className={cn("relative mb-2", isCompact && "w-fit")}>
          {/* `contain` everywhere but the avatar: this preview exists to confirm the file that was
              picked, and cropping hides part of it. A square logo dropped into a 16:9 slot was
              being blown up and centre-cropped, which looked like the upload had gone wrong rather
              than like the image being the wrong shape for the slot; the backdrop makes the
              letterboxing read as deliberate. An avatar is the exception — a face in a circle with
              bars either side looks broken, and a headshot is meant to fill its frame. */}
          {/* biome-ignore lint/performance/noImgElement: an arbitrary editor-supplied URL */}
          <img
            alt=""
            className={cn(
              frame,
              "border border-border/40",
              shape === "avatar"
                ? "object-cover"
                : "bg-background object-contain",
            )}
            src={value}
          />
          <button
            aria-label="Remove image"
            className="absolute top-1.5 right-1.5 rounded-md bg-black/70 p-1.5 text-foreground/80 transition-colors hover:text-danger"
            onClick={() => onChange("")}
            type="button"
          >
            <TrashIcon size={14} />
          </button>
        </div>
      ) : (
        <button
          className={cn(
            "mb-2 flex flex-col items-center justify-center gap-1.5 border border-border/50 border-dashed transition-colors",
            frame,
            isUploading ? "opacity-60" : "hover:border-accent/50",
          )}
          onClick={() => inputRef.current?.click()}
          type="button"
        >
          {isUploading ? (
            <SpinnerIcon className="animate-spin" size={20} />
          ) : (
            <UploadSimpleIcon size={20} />
          )}
          <span className="text-foreground/50 text-xs">
            {isUploading
              ? "Uploading…"
              : isCompact
                ? "Upload"
                : "Drop image or browse"}
          </span>
          {!isCompact && (
            <span className="text-[10px] text-foreground/25">
              1920×1080 recommended
            </span>
          )}
        </button>
      )}

      <input
        accept={MEDIA_ACCEPT_ATTRIBUTE}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) upload(file);
          // Cleared so re-picking the same file fires change again.
          event.target.value = "";
        }}
        ref={inputRef}
        type="file"
      />

      <input
        aria-label="Image URL"
        className={FIELD_INPUT_CLASS}
        onChange={(event) => onChange(event.target.value)}
        placeholder="https://…"
        value={value}
      />

      {error && <p className="mt-1.5 text-[11px] text-danger">{error}</p>}
    </div>
  );
}
