import type { Author } from "@bloxswaps/database";
import type {
  CreateAuthorRequestDto,
  UpdateAuthorRequestDto,
} from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, NotFoundException } from "@nestjs/common";

@Injectable()
export class AuthorService {
  constructor(private readonly prisma: PrismaService) {}

  async getAuthorBySlug(slug: Author["slug"]) {
    const author = await this.prisma.author.findUnique({ where: { slug } });
    if (!author) throw new NotFoundException(`Author ${slug} not found`);
    return author;
  }

  async updateAuthor(authorId: Author["id"], data: UpdateAuthorRequestDto) {
    const author = await this.prisma.author.update({
      where: { id: authorId },
      data,
    });
    if (!author) throw new NotFoundException(`Author ${authorId} not found`);
    return author;
  }

  async deleteAuthor(authorId: Author["id"]) {
    const postCount = await this.prisma.post.count({ where: { authorId } });
    if (postCount > 0)
      throw new NotFoundException(
        `Author ${authorId} still has ${postCount} posts — reassign them first`,
      );

    return this.prisma.author.delete({ where: { id: authorId } });
  }

  listAuthors() {
    return this.prisma.author.findMany({ orderBy: { name: "asc" } });
  }

  createAuthor(data: CreateAuthorRequestDto) {
    return this.prisma.author.create({ data });
  }
}
