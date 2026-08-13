import { defaultLocale } from "@bloxswaps/common";
import type { Banner } from "@bloxswaps/database";
import type {
  CreateBannerRequestDto,
  UpdateBannerRequestDto,
} from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, NotFoundException } from "@nestjs/common";
import { ContentRevalidateService } from "./content-revalidate.service";

@Injectable()
export class BannerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly revalidateService: ContentRevalidateService,
  ) {}

  /**
   * Only the source translation is joined: the admin lists a banner's posts by their English
   * title, and pulling all 21 would load a Tiptap document per post to print a name.
   */
  private readonly withPosts = {
    posts: {
      select: {
        id: true,
        translations: {
          where: { locale: defaultLocale },
          select: { title: true, slug: true },
        },
      },
    },
  };

  listBanners() {
    return this.prisma.banner.findMany({
      orderBy: { createdAt: "desc" },
      include: this.withPosts,
    });
  }

  async createBanner({ postIds, ...data }: CreateBannerRequestDto) {
    const banner = await this.prisma.banner.create({
      data: {
        ...data,
        ...(postIds?.length
          ? { posts: { connect: postIds.map((id) => ({ id })) } }
          : {}),
      },
      include: this.withPosts,
    });

    await this.revalidatePosts(postIds ?? []);
    return banner;
  }

  async updateBanner(
    bannerId: Banner["id"],
    { postIds, ...data }: UpdateBannerRequestDto,
  ) {
    const existing = await this.prisma.banner.findUnique({
      where: { id: bannerId },
      select: { posts: { select: { id: true } } },
    });
    if (!existing) throw new NotFoundException(`Banner ${bannerId} not found`);

    const banner = await this.prisma.banner.update({
      where: { id: bannerId },
      data: {
        ...data,
        // `set`, not `connect`: the request carries the whole list, so a post the editor removed
        // has to be detached too.
        ...(postIds ? { posts: { set: postIds.map((id) => ({ id })) } } : {}),
      },
      include: this.withPosts,
    });

    // Posts that lost the banner need refreshing as much as the ones that gained it — otherwise
    // an article keeps serving a banner that is no longer assigned to it.
    await this.revalidatePosts([
      ...existing.posts.map((post) => post.id),
      ...(postIds ?? []),
    ]);
    return banner;
  }

  async deleteBanner(bannerId: Banner["id"]) {
    const banner = await this.prisma.banner.findUnique({
      where: { id: bannerId },
      select: { posts: { select: { id: true } } },
    });
    if (!banner) throw new NotFoundException(`Banner ${bannerId} not found`);

    await this.prisma.banner.delete({ where: { id: bannerId } });
    await this.revalidatePosts(banner.posts.map((post) => post.id));
  }

  /**
   * A banner renders inside its posts' pages, so a change to one has to purge those pages in
   * every locale they are published in — the banner itself is locale-independent.
   */
  private async revalidatePosts(postIds: string[]) {
    const unique = [...new Set(postIds)];
    if (!unique.length) return;

    const translations = await this.prisma.postTranslation.findMany({
      where: { postId: { in: unique } },
      select: { locale: true, slug: true },
    });

    await this.revalidateService.revalidatePosts(translations);
  }
}
