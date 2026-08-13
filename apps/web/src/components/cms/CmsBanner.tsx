import { safeImageUrl, safeLinkUrl } from "@bloxswaps/common";
import type { PostBannerResponseDto } from "@bloxswaps/dto";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";

// Fills the card without the source needing a fixed aspect ratio; the card's own height wins.
const BANNER_IMAGE_SIZES = "(max-width: 768px) 100vw, 720px";

/**
 * A CTA card assigned to a post in the CMS — the replacement for Contentful's embedded `Cta`.
 * A server component with no client boundary, so the anchor is in the delivered HTML and crawlers
 * follow it, which is the whole point of the feature.
 */
export default function CmsBanner({
  banner,
}: {
  banner: PostBannerResponseDto;
}) {
  // Editor-supplied, so both go through the same guards the Tiptap renderer uses. An unusable
  // link means there is no CTA left to render, and the card is dropped rather than shown dead.
  const href = safeLinkUrl(banner.linkUrl);
  if (!href) return null;

  const image = banner.imageUrl ? safeImageUrl(banner.imageUrl) : null;
  const isInternal = href.startsWith("/");

  const content = (
    <>
      {image && (
        <Image
          fill
          alt=""
          className="object-cover"
          sizes={BANNER_IMAGE_SIZES}
          src={image}
        />
      )}
      {/* Sits over the art so the copy stays legible whatever the editor uploaded. Without an
          image the same layer is the card's background. */}
      <div className="absolute inset-0 bg-linear-to-r from-dark/95 via-dark/80 to-dark/40" />

      <div className="relative flex flex-col items-start gap-3 p-7 sm:p-9">
        {banner.heading && (
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            {banner.heading}
          </h2>
        )}
        {banner.body && (
          <p className="max-w-md text-base text-white/70">{banner.body}</p>
        )}
        <span className="mt-2 rounded-lg bg-accent px-6 py-3 font-bold text-white transition-colors group-hover:bg-accent-hover">
          {banner.anchorText}
        </span>
      </div>
    </>
  );

  const className =
    "group relative my-10 block overflow-hidden rounded-xl border border-blueGrey/30";

  // Same split as the Tiptap renderer's links: internal ones stay client-side navigations.
  return isInternal ? (
    <Link className={className} href={href as Route}>
      {content}
    </Link>
  ) : (
    <a
      className={className}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {content}
    </a>
  );
}
