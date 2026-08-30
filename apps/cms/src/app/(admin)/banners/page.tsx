import { listBanners } from "@cms/lib/admin/banners";
import { BannerList } from "./_components/BannerList";

/**
 * A banner is one call to action printed inside the posts it is attached to. It carries no
 * translations: the same anchor text runs in every language, which is why there is no locale
 * switcher here and why the copy is worth keeping short.
 */
export default async function BannersPage() {
  const banners = await listBanners();
  const placed = banners.filter((banner) => banner.posts.length > 0).length;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-bold text-2xl">Banners</h1>
        <p className="mt-1 max-w-xl text-foreground/50 text-xs">
          A call to action shown inside a post. Pick which posts each one runs
          in — a banner attached to nothing is never shown.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs">
        <span className="font-bold text-foreground tabular-nums">
          {banners.length}
        </span>
        <span className="text-foreground/50">
          banner{banners.length === 1 ? "" : "s"}
        </span>
        <span aria-hidden className="mx-1.5 text-foreground/20">
          ·
        </span>
        <span className="font-bold text-foreground/80 tabular-nums">
          {placed}
        </span>
        <span className="text-foreground/50">running in a post</span>
      </div>

      <BannerList banners={banners} />
    </div>
  );
}
