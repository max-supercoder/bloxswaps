import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import {
  isMediaImageMimeType,
  MEDIA_EXTENSIONS,
  MEDIA_MAX_UPLOAD_BYTES,
  type MediaImageMimeType,
  slugifyName,
} from "@bloxswaps/common";
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MEDIA_CACHE_CONTROL, MEDIA_KEY_PREFIX } from "./media.constants";

// Every accepted format has a fixed signature, so the buffer can be checked against the type the
// client claimed. Without this the MIME header alone decides what gets stored, and it is trivially
// spoofable — an HTML document announced as image/png would be written behind an image URL.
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
  // anywhere in compatible_brands, so the whole ftyp box is read rather than just offset 8 —
  // a file branded "isom" that lists "avif" as compatible is still a valid AVIF.
  "image/avif": (b) => {
    if (b.length < 12 || b.subarray(4, 8).toString("ascii") !== "ftyp")
      return false;

    // major_brand at 8, minor_version at 12, compatible_brands from 16 to the end of the box.
    const boxEnd = Math.min(b.readUInt32BE(0), b.length);
    const brands = [b.subarray(8, 12).toString("ascii")];
    for (let offset = 16; offset + 4 <= boxEnd; offset += 4)
      brands.push(b.subarray(offset, offset + 4).toString("ascii"));

    return brands.some((brand) => brand === "avif" || brand === "avis");
  },
};

/**
 * Uploads editor images to the same bucket the Contentful re-host script writes to, so blog media
 * has one home. The file goes through the API rather than straight from the browser: a presigned
 * PUT would need CORS and a public write policy on the bucket, and these files are small.
 */
@Injectable()
export class MediaService {
  constructor(private readonly configService: ConfigService) {}

  /** Built on first upload, not at boot — an API with no AWS credentials still starts. */
  private client: S3Client | null = null;

  private requireConfig(key: string) {
    const value = this.configService.get<string>(key);
    if (!value)
      throw new InternalServerErrorException(
        `${key} is not configured — image upload is unavailable`,
      );
    return value;
  }

  private get s3() {
    this.client ??= new S3Client({
      region: this.requireConfig("AWS_REGION"),
      credentials: {
        accessKeyId: this.requireConfig("AWS_ACCESS_KEY_ID"),
        secretAccessKey: this.requireConfig("AWS_SECRET_ACCESS_KEY"),
      },
    });

    return this.client;
  }

  /**
   * Keyed by a uuid rather than the original filename: two editors uploading `chart.png` a week
   * apart must not overwrite each other, and an immutable key is what makes the year-long cache
   * header safe. The slugified name is kept only so the URL stays readable.
   */
  private objectKey(filename: string, mimeType: string) {
    const extension = isMediaImageMimeType(mimeType)
      ? MEDIA_EXTENSIONS[mimeType]
      : "bin";
    const name =
      slugifyName(filename.replace(/\.[^.]+$/, "")).slice(0, 60) || "image";

    return `${MEDIA_KEY_PREFIX}/${randomUUID()}-${name}.${extension}`;
  }

  async uploadImage(file: Express.Multer.File) {
    if (!file) throw new BadRequestException("No file was uploaded");

    // Multer's own limit rejects an oversized upload first, but that limit lives on the route and
    // this is the service's own contract.
    if (file.size > MEDIA_MAX_UPLOAD_BYTES)
      throw new BadRequestException(
        `Image is larger than ${Math.round(MEDIA_MAX_UPLOAD_BYTES / 1024 / 1024)}MB`,
      );

    if (!isMediaImageMimeType(file.mimetype))
      throw new BadRequestException(`${file.mimetype} is not an image type`);

    if (!MAGIC_BYTES[file.mimetype](file.buffer))
      throw new BadRequestException(
        `File contents are not a valid ${file.mimetype} image`,
      );

    const key = this.objectKey(file.originalname, file.mimetype);
    const publicUrl = this.requireConfig("S3_PUBLIC_URL").replace(/\/+$/, "");

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.requireConfig("S3_BUCKET"),
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        CacheControl: MEDIA_CACHE_CONTROL,
      }),
    );

    return { url: `${publicUrl}/${key}` };
  }
}
