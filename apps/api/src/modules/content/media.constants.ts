/** Key prefix inside the bucket, alongside the `blog/` prefix the re-host script writes to. */
export const MEDIA_KEY_PREFIX = "cms";

/** Keys carry a uuid, so an object never changes and can be cached for a year. */
export const MEDIA_CACHE_CONTROL = "public, max-age=31536000, immutable";
