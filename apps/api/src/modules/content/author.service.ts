import { type Author, Prisma } from "@bloxswaps/database";
import type {
  AuthorSocialLinkDto,
  CreateAuthorRequestDto,
  UpdateAuthorRequestDto,
} from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ContentRevalidateService } from "./content-revalidate.service";

@Injectable()
export class AuthorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly revalidateService: ContentRevalidateService,
  ) {}

  async getAuthorBySlug(slug: Author["slug"]) {
    const author = await this.prisma.author.findUnique({ where: { slug } });
    if (!author) throw new NotFoundException(`Author ${slug} not found`);
    return author;
  }

  /**
   * `socialLinks` is a validated class array on the DTO but a Json column in Prisma, so it is
   * adapted here rather than typed loosely on the DTO — that keeps the shape validated at the
   * edge instead of letting any JSON through.
   */
  private static toWriteData<T extends { socialLinks?: AuthorSocialLinkDto[] }>(
    data: T,
  ) {
    const { socialLinks, ...rest } = data;
    return socialLinks
      ? {
          ...rest,
          socialLinks: socialLinks as unknown as Prisma.InputJsonValue,
        }
      : rest;
  }

  // The byline and avatar are on every post card and post page, so an author edit reaches far
  // more pages than the author's own profile.
  async updateAuthor(authorId: Author["id"], data: UpdateAuthorRequestDto) {
    const author = await this.prisma.author.update({
      where: { id: authorId },
      data: AuthorService.toWriteData(data),
    });

    await this.revalidateService.revalidateAll();
    return author;
  }

  async deleteAuthor(authorId: Author["id"]) {
    // The join rows cascade on delete, so without this an author's removal would silently strip
    // them from every byline — and leave any post they were the only writer on with none at all.
    const postCount = await this.prisma.post.count({
      where: { authors: { some: { id: authorId } } },
    });
    if (postCount > 0)
      throw new NotFoundException(
        `Author ${authorId} is still credited on ${postCount} posts — remove them from those bylines first`,
      );

    return this.prisma.author.delete({ where: { id: authorId } });
  }

  listAuthors() {
    return this.prisma.author.findMany({ orderBy: { name: "asc" } });
  }

  async createAuthor(data: CreateAuthorRequestDto) {
    try {
      return await this.prisma.author.create({
        data: AuthorService.toWriteData(data),
      });
    } catch (error) {
      // Two authors sharing a slug is the ordinary mistake here, not a server fault — without
      // this it surfaces to the editor as "Internal server error".
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ConflictException(
          `An author with the slug "${data.slug}" already exists`,
        );
      throw error;
    }
  }
}
