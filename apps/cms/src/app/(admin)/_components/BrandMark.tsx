import Image from "next/image";
import brandMark from "./brand-mark.png";

/**
 * The BloxSwaps swap mark, the same artwork the public site serves as its touch icon — shaded
 * rather than the flat single-colour glyph this used to inline, which read as a plain red shape at
 * sidebar size.
 *
 * A raster rather than `apps/web/public/svg/Logo.svg`: that file is the flat wordmark, and no
 * vector of the shaded mark exists. Statically imported so Next knows its intrinsic size and can
 * serve it at whatever the caller renders.
 *
 * `alt` is empty on purpose; the wordmark sits beside this inside the same link, so describing it
 * again would announce BloxSwaps twice.
 */
export function BrandMark({ className }: { className?: string }) {
  return <Image alt="" className={className} priority src={brandMark} />;
}
