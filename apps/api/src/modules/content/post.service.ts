import { blogPath, defaultLocale, locales } from "@bloxswaps/common";
import {
  ContentStatus,
  type Post,
  type PostTranslation,
  type Prisma,
  TranslationStatus,
  type User,
} from "@bloxswaps/database";
import type {
  CreatePostRequestDto,
  PostListQueryDto,
  UpdatePostRequestDto,
  UpdatePostStatusRequestDto,
  UpsertPostTranslationRequestDto,
} from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  ALLOWED_STATUS_TRANSITIONS,
  isTranslatableLocale,
} from "./content.constants";
import { RedirectService } from "./redirect.service";

// Translations safe to serve publicly — machine output must be approved first.
const PUBLIC_TRANSLATION_STATUS = TranslationStatus.APPROVED;

@Injectable()
export class PostService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redirectService: RedirectService,
  ) {}

  async listPosts({
    page,
    pageSize,
    search,
    authorId,
    categoryId,
    locale,
    status,
  }: PostListQueryDto) {
    const translationFilter: Prisma.PostTranslationWhereInput = {
      ...(locale ? { locale } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { slug: { contains: search } },
            ],
          }
        : {}),
    };

    const where: Prisma.PostWhereInput = {
      ...(authorId ? { authorId } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(status ? { status } : {}),
      ...(locale || search
        ? { translations: { some: translationFilter } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.post.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          author: true,
          category: true,
          translations: {
            select: {
              locale: true,
              slug: true,
              title: true,
              status: true,
              isMachineTranslated: true,
              updatedAt: true,
            },
          },
        },
      }),
      this.prisma.post.count({ where }),
    ]);

    return {
      items,
      meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async getPost(postId: Post["id"]) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      include: { author: true, category: true, translations: true },
    });
    if (!post) throw new NotFoundException(`Post ${postId} not found`);
    return post;
  }

  async createPost({ translation, ...data }: CreatePostRequestDto) {
    if (translation.locale !== defaultLocale)
      throw new BadRequestException(
        `A post's first translation must be the ${defaultLocale} source`,
      );

    return this.prisma.post.create({
      data: {
        ...data,
        translations: {
          create: { ...translation, status: TranslationStatus.APPROVED },
        },
      },
      include: { author: true, category: true, translations: true },
    });
  }

  async updatePost(postId: Post["id"], data: UpdatePostRequestDto) {
    return this.prisma.post.update({
      where: { id: postId },
      data,
      include: { author: true, category: true, translations: true },
    });
  }

  /**
   * Writes a translation, snapshotting the previous version first. A slug change
   * on a live post leaves a redirect behind so the old URL keeps resolving.
   */
  async upsertTranslation(
    postId: Post["id"],
    { locale, ...data }: UpsertPostTranslationRequestDto,
    userId: User["id"],
  ) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      include: { translations: { where: { locale } } },
    });
    if (!post) throw new NotFoundException(`Post ${postId} not found`);

    const existing = post.translations[0];

    if (existing) {
      await this.prisma.postRevision.create({
        data: {
          postId,
          locale,
          snapshot: JSON.parse(JSON.stringify(existing)),
          createdById: userId,
        },
      });
    }

    if (
      existing &&
      existing.slug !== data.slug &&
      post.status === ContentStatus.PUBLISHED
    ) {
      await this.redirectService.createRedirect({
        fromPath: blogPath(locale, existing.slug),
        toPath: blogPath(locale, data.slug),
        statusCode: 301,
      });
    }

    // A human editing a machine translation makes it theirs.
    return this.prisma.postTranslation.upsert({
      where: { postId_locale: { postId, locale } },
      create: {
        postId,
        locale,
        ...data,
        status: TranslationStatus.APPROVED,
        isMachineTranslated: false,
        reviewedById: userId,
        reviewedAt: new Date(),
      },
      update: {
        ...data,
        status: TranslationStatus.APPROVED,
        isMachineTranslated: false,
        reviewedById: userId,
        reviewedAt: new Date(),
      },
    });
  }

  async approveTranslation(
    postId: Post["id"],
    locale: PostTranslation["locale"],
    userId: User["id"],
  ) {
    const translation = await this.prisma.postTranslation.findUnique({
      where: { postId_locale: { postId, locale } },
    });
    if (!translation)
      throw new NotFoundException(
        `Post ${postId} has no ${locale} translation`,
      );

    return this.prisma.postTranslation.update({
      where: { postId_locale: { postId, locale } },
      data: {
        status: TranslationStatus.APPROVED,
        reviewedById: userId,
        reviewedAt: new Date(),
      },
    });
  }

  async updateStatus(
    postId: Post["id"],
    { status, scheduledFor }: UpdatePostStatusRequestDto,
  ) {
    const post = await this.getPost(postId);

    if (post.status === status) return post;

    if (!ALLOWED_STATUS_TRANSITIONS[post.status].includes(status))
      throw new BadRequestException(
        `Cannot move a post from ${post.status} to ${status}`,
      );

    if (status === ContentStatus.SCHEDULED) {
      if (!scheduledFor)
        throw new BadRequestException(
          "scheduledFor is required to schedule a post",
        );
      if (scheduledFor.getTime() <= Date.now())
        throw new BadRequestException("scheduledFor must be in the future");
    }

    const hasSource = post.translations.some(
      (translation) => translation.locale === defaultLocale,
    );
    if (!hasSource && status !== ContentStatus.DRAFT)
      throw new BadRequestException(
        `Post ${postId} has no ${defaultLocale} translation to publish`,
      );

    return this.prisma.post.update({
      where: { id: postId },
      data: {
        status,
        scheduledFor: status === ContentStatus.SCHEDULED ? scheduledFor : null,
        publishedAt:
          status === ContentStatus.PUBLISHED
            ? (post.publishedAt ?? new Date())
            : post.publishedAt,
      },
      include: { author: true, category: true, translations: true },
    });
  }

  /** Per-locale coverage for the editor's locale switcher. */
  async getTranslationStatuses(postId: Post["id"]) {
    const translations = await this.prisma.postTranslation.findMany({
      where: { postId },
      select: {
        locale: true,
        slug: true,
        status: true,
        isMachineTranslated: true,
      },
    });

    const byLocale = new Map<
      PostTranslation["locale"],
      (typeof translations)[number]
    >(translations.map((translation) => [translation.locale, translation]));

    return locales.map((locale) => {
      const translation = byLocale.get(locale);
      return {
        locale,
        exists: Boolean(translation),
        isSource: locale === defaultLocale,
        isTranslatable: isTranslatableLocale(locale),
        slug: translation?.slug ?? null,
        status: translation?.status ?? null,
        isMachineTranslated: translation?.isMachineTranslated ?? false,
      };
    });
  }

  listRevisions(postId: Post["id"]) {
    return this.prisma.postRevision.findMany({
      where: { postId },
      orderBy: { createdAt: "desc" },
      include: { createdBy: true },
    });
  }

  deletePost(postId: Post["id"]) {
    return this.prisma.post.delete({ where: { id: postId } });
  }

  deleteTranslation(postId: Post["id"], locale: PostTranslation["locale"]) {
    if (locale === defaultLocale)
      throw new BadRequestException(
        `The ${defaultLocale} source translation cannot be deleted`,
      );

    return this.prisma.postTranslation.delete({
      where: { postId_locale: { postId, locale } },
    });
  }

  // =========================================
  // Public reads — published + approved only
  // =========================================

  private publicWhere(
    locale: PostTranslation["locale"],
  ): Prisma.PostWhereInput {
    return {
      status: ContentStatus.PUBLISHED,
      translations: { some: { locale, status: PUBLIC_TRANSLATION_STATUS } },
    };
  }

  private publicInclude(locale: PostTranslation["locale"]) {
    return {
      author: true,
      category: true,
      translations: {
        where: { locale, status: PUBLIC_TRANSLATION_STATUS },
      },
    };
  }

  async listPublishedPosts(
    locale: PostTranslation["locale"],
    { page, pageSize }: { page: number; pageSize: number },
    categorySlug?: string,
  ) {
    const where: Prisma.PostWhereInput = {
      ...this.publicWhere(locale),
      ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.post.findMany({
        where,
        orderBy: { publishedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: this.publicInclude(locale),
      }),
      this.prisma.post.count({ where }),
    ]);

    return {
      items,
      meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
    };
  }

  listFeaturedPosts(locale: PostTranslation["locale"], take: number) {
    return this.prisma.post.findMany({
      where: { ...this.publicWhere(locale), isFeatured: true },
      orderBy: { publishedAt: "desc" },
      take,
      include: this.publicInclude(locale),
    });
  }

  async getPublishedPost(
    locale: PostTranslation["locale"],
    slug: PostTranslation["slug"],
  ) {
    const post = await this.prisma.post.findFirst({
      where: {
        status: ContentStatus.PUBLISHED,
        translations: {
          some: { locale, slug, status: PUBLIC_TRANSLATION_STATUS },
        },
      },
      include: {
        author: true,
        category: true,
        translations: { where: { status: PUBLIC_TRANSLATION_STATUS } },
      },
    });
    if (!post)
      throw new NotFoundException(`Post ${slug} not found in ${locale}`);

    return post;
  }

  /** Publishes SCHEDULED posts whose time has passed. Driven by the cron. */
  async publishDuePosts() {
    const now = new Date();

    const { count } = await this.prisma.post.updateMany({
      where: {
        status: ContentStatus.SCHEDULED,
        scheduledFor: { lte: now },
      },
      data: {
        status: ContentStatus.PUBLISHED,
        publishedAt: now,
        scheduledFor: null,
      },
    });

    return count;
  }
}
