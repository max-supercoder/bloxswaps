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
 */
export function ImageUploadField({
  onChange,
  value,
}: {
  onChange: (url: string) => void;
  value: string;
}) {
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
        <div className="relative mb-2">
          {/* biome-ignore lint/performance/noImgElement: an arbitrary editor-supplied URL */}
          <img
            alt=""
            className="aspect-video w-full rounded-md border border-border/40 object-cover"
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
            "mb-2 flex aspect-video w-full flex-col items-center justify-center gap-1.5 rounded-md border border-border/50 border-dashed transition-colors",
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
            {isUploading ? "Uploading…" : "Drop image or browse"}
          </span>
          <span className="text-[10px] text-foreground/25">
            1920×1080 recommended
          </span>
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
