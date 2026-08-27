import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import {
  isMediaImageMimeType,
  MEDIA_CACHE_CONTROL,
  MEDIA_EXTENSIONS,
  MEDIA_KEY_PREFIX,
  MEDIA_MAX_UPLOAD_BYTES,
  type MediaImageMimeType,
} from "@cms/constants/media";
import { env } from "@cms/env";

// Every accepted format has a fixed signature, so the bytes can be checked against the type the
// client claimed. Without this the declared MIME type alone decides what gets stored, and it is
// trivially spoofable — an HTML document announced as image/png would be written behind an image
// URL.
const MAGIC_BYTES: Record<MediaImageMimeType, (buffer: Buffer) => boolean> = {
  "image/png": (b) =>
    b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/gif": (b) => b.subarray(0, 6).toString("ascii").startsWith("GIF8"),
  // RIFF container with a WEBP fourCC at offset 8.
  "image/webp": (b) =>
    b.subarray(0, 4).toString("ascii") === "RIFF" &&
    b.subarray(8, 12).toString("ascii") === "WEBP",
  // ISO base media file. "avif" (still) or "avis" (sequence) may be the major brand or appear
  // anywhere in compatible_brands, so the whole ftyp box is read rather than just offset 8 — a
  // file branded "isom" that lists "avif" as compatible is still a valid AVIF.
  "image/avif": (b) => {
    if (b.length < 12 || b.subarray(4, 8).toString("ascii") !== "ftyp")
      return false;

    const boxEnd = Math.min(b.readUInt32BE(0), b.length);
    const brands = [b.subarray(8, 12).toString("ascii")];
    for (let offset = 16; offset + 4 <= boxEnd; offset += 4)
      brands.push(b.subarray(offset, offset + 4).toString("ascii"));

    return brands.some((brand) => brand === "avif" || brand === "avis");
  },
};

/** Built on first upload, not at module load — a CMS with no AWS credentials still starts. */
let client: S3Client | null = null;

const requireConfig = (key: string, value: string | undefined) => {
  if (!value)
    throw new Error(`${key} is not configured — image upload is unavailable`);

  return value;
};

const s3 = () => {
  client ??= new S3Client({
    region: requireConfig("AWS_REGION", env.AWS_REGION),
    // Static keys are a local-development convenience. Deployed, the task role supplies credentials
    // and the SDK's default chain finds them — passing a half-filled pair here would shadow it.
    credentials:
      env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
        ? {
            accessKeyId: env.AWS_ACCESS_KEY_ID,
            secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
          }
        : undefined,
  });

  return client;
};

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * Keyed by a uuid rather than the original filename: two editors uploading `chart.png` a week
 * apart must not overwrite each other, and an immutable key is what makes the year-long cache
 * header safe. The slugified name is kept only so the URL stays readable.
 */
const objectKey = (filename: string, mimeType: MediaImageMimeType) => {
  const name =
    slugify(filename.replace(/\.[^.]+$/, "")).slice(0, 60) || "image";

  return `${MEDIA_KEY_PREFIX}/${randomUUID()}-${name}.${MEDIA_EXTENSIONS[mimeType]}`;
};

/**
 * Uploads editor images to the same bucket the Contentful re-host script writes to, so blog media
 * has one home. The file goes through the server rather than straight from the browser: a
 * presigned PUT would need a CORS rule and a public write policy on the bucket, and these files
 * are small.
 */
export async function uploadImage(file: File) {
  if (file.size > MEDIA_MAX_UPLOAD_BYTES)
    throw new Error(
      `Image is larger than ${Math.round(MEDIA_MAX_UPLOAD_BYTES / 1024 / 1024)}MB`,
    );

  if (!isMediaImageMimeType(file.type))
    throw new Error(`${file.type || "This file"} is not an image type`);

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!MAGIC_BYTES[file.type](buffer))
    throw new Error(`File contents are not a valid ${file.type} image`);

  const key = objectKey(file.name, file.type);
  const publicUrl = requireConfig("S3_PUBLIC_URL", env.S3_PUBLIC_URL).replace(
    /\/+$/,
    "",
  );

  await s3().send(
    new PutObjectCommand({
      Bucket: requireConfig("S3_BUCKET", env.S3_BUCKET),
      Key: key,
      Body: buffer,
      ContentType: file.type,
      CacheControl: MEDIA_CACHE_CONTROL,
    }),
  );

  return `${publicUrl}/${key}`;
}
