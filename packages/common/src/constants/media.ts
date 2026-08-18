/**
 * Limits for CMS image uploads. Shared because the browser rejects an oversized or wrong-typed
 * file before it is sent and the API rejects it again on arrival — a limit that only existed on
 * one side would either waste an upload or let one through.
 */
export const MEDIA_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
  // SVG is deliberately absent: it is XML that can carry inline script, and `file.mimetype` is
  // client-declared, so accepting it would store an executable document behind an image URL.
] as const;

export type MediaImageMimeType = (typeof MEDIA_IMAGE_MIME_TYPES)[number];

/** 8MB — comfortably above a 1920px hero JPEG, well below the proxy's body limit. */
export const MEDIA_MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

/** `accept` attribute for a file input, so the OS picker filters to what the API will take. */
export const MEDIA_ACCEPT_ATTRIBUTE = MEDIA_IMAGE_MIME_TYPES.join(",");

export const MEDIA_EXTENSIONS: Record<MediaImageMimeType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

export const isMediaImageMimeType = (
  value: string,
): value is MediaImageMimeType =>
  MEDIA_IMAGE_MIME_TYPES.includes(value as MediaImageMimeType);
