import { slugifyName } from "@bloxswaps/common";
import type { Tag } from "@bloxswaps/database";
import type { CreateTagRequestDto, UpdateTagRequestDto } from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ContentRevalidateService } from "./content-revalidate.service";

@Injectable()
export class TagService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly revalidateService: ContentRevalidateService,
  ) {}

  listTags() {
    return this.prisma.tag.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { posts: true } } },
    });
  }

  async getTagBySlug(slug: Tag["slug"]) {
    const tag = await this.prisma.tag.findUnique({
      where: { slug },
      include: { _count: { select: { posts: true } } },
    });
    if (!tag) throw new NotFoundException(`Tag ${slug} not found`);
    return tag;
  }

  /**
   * The slug is derived from the name — "Murder Mystery 2" becomes `murder-mystery-2` — unless
   * one is sent explicitly. A name that slugifies to nothing (say, only punctuation) has no URL
   * to live at, so it is rejected rather than stored under an empty path.
   */
  async createTag({ name, slug }: CreateTagRequestDto) {
    const path = slug ?? slugifyName(name);
    if (!path)
      throw new BadRequestException(
        `"${name}" has no usable slug — give the tag a name with letters or numbers`,
      );

    const clash = await this.prisma.tag.findUnique({ where: { slug: path } });
    if (clash)
      throw new BadRequestException(
        `A tag already exists at /blog/tag/${path}`,
      );

    const tag = await this.prisma.tag.create({
      data: { name, slug: path },
      include: { _count: { select: { posts: true } } },
    });

    await this.revalidateService.revalidateAll();
    return tag;
  }

  async updateTag(tagId: Tag["id"], data: UpdateTagRequestDto) {
    const exists = await this.prisma.tag.count({ where: { id: tagId } });
    if (!exists) throw new NotFoundException(`Tag ${tagId} not found`);

    if (data.slug) {
      const clash = await this.prisma.tag.findUnique({
        where: { slug: data.slug },
      });
      if (clash && clash.id !== tagId)
        throw new BadRequestException(
          `A tag already exists at /blog/tag/${data.slug}`,
        );
    }

    const tag = await this.prisma.tag.update({
      where: { id: tagId },
      data,
      include: { _count: { select: { posts: true } } },
    });

    await this.revalidateService.revalidateAll();
    return tag;
  }

  /**
   * Deleting a tag only detaches it from its posts — unlike a category, a post needs no tag at
   * all, so there is nothing to reassign and no post is left orphaned.
   */
  async deleteTag(tagId: Tag["id"]) {
    const exists = await this.prisma.tag.count({ where: { id: tagId } });
    if (!exists) throw new NotFoundException(`Tag ${tagId} not found`);

    await this.prisma.tag.delete({ where: { id: tagId } });
    await this.revalidateService.revalidateAll();
  }
}
