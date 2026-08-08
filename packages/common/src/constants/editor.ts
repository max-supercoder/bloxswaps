/**
 * Layout options an editor can set on an image. Shared because the admin writes them onto the
 * Tiptap node and the public renderer reads them back — a value added on one side only would
 * silently fall through to the default.
 */
export const IMAGE_SIZES = ["small", "medium", "full"] as const;
export const IMAGE_ALIGNMENTS = ["left", "center", "right"] as const;

export type ImageSize = (typeof IMAGE_SIZES)[number];
export type ImageAlignment = (typeof IMAGE_ALIGNMENTS)[number];

export const DEFAULT_IMAGE_SIZE: ImageSize = "full";
export const DEFAULT_IMAGE_ALIGNMENT: ImageAlignment = "center";
