import { blogPath, defaultLocale, locales } from "@bloxswaps/common";
import {
  type Author,
  type Category,
  ContentStatus,
  type Post,
  type PostRevision,
  type PostTranslation,
  type Prisma,
  type Tag,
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
import { InjectQueue } from "@nestjs/bullmq";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Queue } from "bullmq";
import { SettingService } from "../setting/setting.service";
import {
  ALLOWED_STATUS_TRANSITIONS,
  isTranslatableLocale,
  TRANSLATE_JOB_ATTEMPTS,
  TRANSLATE_JOB_BACKOFF_MS,
} from "./content.constants";
import type { TranslatePostJobData } from "./content.types";
import { ContentRevalidateService } from "./content-revalidate.service";
import { RedirectService } from "./redirect.service";

// Translations safe to serve publicly — machine output must be approved first.
const PUBLIC_TRANSLATION_STATUS = TranslationStatus.APPROVED;

// The byline is ordered by `position`, 0 being the lead author.
const BYLINE_INCLUDE = {
  orderBy: { position: "asc" },
  include: { author: true },
} as const;

/**
 * Callers and every response DTO want the authors themselves, not the join rows that carry their
 * order. Flattening here keeps `position` an implementation detail of the byline rather than
 * something each consumer has to know to unwrap.
 */
function flattenByline<T extends { authors: { author: Author }[] }>(post: T) {
  return { ...post, authors: post.authors.map(({ author }) => author) };
}

/** Narrowing the public blog index. Each filters on the relation, so none needs a join table. */
interface PublicPostFilters {
  categorySlug?: Category["slug"];
  authorSlug?: Author["slug"];
  tagSlug?: Tag["slug"];
}

@Injectable()
export class PostService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redirectService: RedirectService,
    private readonly revalidateService: ContentRevalidateService,
    private readonly settingService: SettingService,
    @InjectQueue("content") private readonly contentQueue: Queue,
  ) {}

  /**
   * Blocks a publish when an approved translation has no meta description, so nothing goes live
   * leaving its search snippet for Google to invent. Switched off in admin settings.
   */
  private async assertMetaDescriptions(
    translations: Pick<
      PostTranslation,
      "locale" | "metaDescription" | "status"
    >[],
  ) {
    if (
      !(await this.settingService.getSetting("content.requireMetaDescription"))
    )
      return;

    const missing = translations
      .filter(
        (translation) =>
          translation.status === PUBLIC_TRANSLATION_STATUS &&
          !translation.metaDescription?.trim(),
      )
      .map((translation) => translation.locale);

    if (missing.length)
      throw new BadRequestException(
        `Add a meta description before publishing — missing for ${missing.join(", ")}`,
      );
  }

  /** Refreshes the public pages for every locale a post has a translation in. */
  private revalidatePost(post: {
    translations: Pick<PostTranslation, "locale" | "slug">[];
  }) {
    return this.revalidateService.revalidatePosts(
      post.translations.map(({ locale, slug }) => ({ locale, slug })),
    );
  }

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
      ...(authorId ? { authors: { some: { authorId } } } : {}),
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
          authors: BYLINE_INCLUDE,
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
      items: items.map(flattenByline),
      meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async getPost(postId: Post["id"]) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      include: {
        authors: BYLINE_INCLUDE,
        category: true,
        tags: true,
        translations: true,
      },
    });
    if (!post) throw new NotFoundException(`Post ${postId} not found`);
    return flattenByline(post);
  }

  async createPost({ translation, authorIds, ...data }: CreatePostRequestDto) {
    if (translation.locale !== defaultLocale)
      throw new BadRequestException(
        `A post's first translation must be the ${defaultLocale} source`,
      );

    const post = await this.prisma.post.create({
      data: {
        ...data,
        // The order sent is the byline order — the first id is the lead author.
        authors: {
          create: authorIds.map((authorId, position) => ({
            authorId,
            position,
          })),
        },
        translations: {
          create: { ...translation, status: TranslationStatus.APPROVED },
        },
      },
      include: {
        authors: BYLINE_INCLUDE,
        category: true,
        tags: true,
        translations: true,
      },
    });

    return flattenByline(post);
  }

  async updatePost(
    postId: Post["id"],
    { tagIds, authorIds, ...data }: UpdatePostRequestDto,
  ) {
    const post = await this.prisma.post.update({
      where: { id: postId },
      data: {
        ...data,
        // `set`, not `connect`: the request carries the post's whole tag list, so a tag the editor
        // removed has to be detached as well. Omitting `tagIds` leaves the existing tags alone.
        ...(tagIds ? { tags: { set: tagIds.map((id) => ({ id })) } } : {}),
        // Same for the byline, except the join rows carry `position`, so it is replaced wholesale
        // rather than `set` — that also renumbers, which is how a reorder is saved.
        ...(authorIds
          ? {
              authors: {
                deleteMany: {},
                create: authorIds.map((authorId, position) => ({
                  authorId,
                  position,
                })),
              },
            }
          : {}),
      },
      include: {
        authors: BYLINE_INCLUDE,
        category: true,
        tags: true,
        translations: true,
      },
    });

    // isFeatured moves a post in and out of the index carousel, and the byline and cover image
    // are rendered on every card, so a live post's pages have to be refreshed.
    if (post.status === ContentStatus.PUBLISHED)
      await this.revalidatePost(post);

    return flattenByline(post);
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
    const translation = await this.prisma.postTranslation.upsert({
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

    // The old slug is refreshed too, so the page it used to serve starts honouring the redirect
    // rather than continuing to render the post from cache under its previous URL.
    if (post.status === ContentStatus.PUBLISHED)
      await this.revalidateService.revalidatePosts(
        existing && existing.slug !== translation.slug
          ? [
              { locale, slug: translation.slug },
              { locale, slug: existing.slug },
            ]
          : [{ locale, slug: translation.slug }],
      );

    return translation;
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

    const approved = await this.prisma.postTranslation.update({
      where: { postId_locale: { postId, locale } },
      data: {
        status: TranslationStatus.APPROVED,
        reviewedById: userId,
        reviewedAt: new Date(),
      },
    });

    // Approval is what makes a machine translation publicly readable, so this locale's pages
    // go from 404 to live and must be refreshed.
    await this.revalidateService.revalidatePosts([
      { locale, slug: approved.slug },
    ]);

    return approved;
  }

  /**
   * Backs both the Publish and Update buttons — Update is the same action on a post that is
   * already live. Either way the English source is what goes out and every locale is re-derived
   * from it, with each translation keeping the URL it was first published under.
   *
   * The fan-out is queued rather than awaited: DeepL across 20 locales takes far longer than an
   * editor should watch a button spin, and the post is already live the moment this returns.
   */
  async publish(postId: Post["id"]) {
    // updateStatus re-reads and returns the post, and short-circuits when the status already
    // matches — so this is the only read either path needs.
    const post = await this.updateStatus(postId, {
      status: ContentStatus.PUBLISHED,
    });

    await this.contentQueue.add(
      "translate",
      { postId } satisfies TranslatePostJobData,
      {
        // One in-flight job per post: hitting Update twice queues one fan-out, not two.
        jobId: `translate-${postId}`,
        attempts: TRANSLATE_JOB_ATTEMPTS,
        backoff: TRANSLATE_JOB_BACKOFF_MS,
        removeOnComplete: true,
      },
    );

    return post;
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

    if (status === ContentStatus.PUBLISHED)
      await this.assertMetaDescriptions(post.translations);

    const updated = await this.prisma.post.update({
      where: { id: postId },
      data: {
        status,
        scheduledFor: status === ContentStatus.SCHEDULED ? scheduledFor : null,
        publishedAt:
          status === ContentStatus.PUBLISHED
            ? (post.publishedAt ?? new Date())
            : post.publishedAt,
      },
      include: {
        authors: BYLINE_INCLUDE,
        category: true,
        tags: true,
        translations: true,
      },
    });

    // Both directions matter: publishing has to make the pages appear, and unpublishing has to
    // make them stop being served from cache.
    if (
      status === ContentStatus.PUBLISHED ||
      post.status === ContentStatus.PUBLISHED
    )
      await this.revalidatePost(updated);

    return flattenByline(updated);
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

  /**
   * Restores a revision by writing its snapshot back through the ordinary translation write. That
   * path already snapshots whatever it replaces, so a restore is itself recorded and undoable, and
   * a slug moving back still leaves a redirect behind — none of which a direct overwrite would do.
   */
  async restoreRevision(
    postId: Post["id"],
    revisionId: PostRevision["id"],
    userId: User["id"],
  ) {
    const revision = await this.prisma.postRevision.findUnique({
      where: { id: revisionId },
    });
    // Checked against the post as well, so a revision id from another post can't be replayed here.
    if (!revision || revision.postId !== postId)
      throw new NotFoundException(
        `Revision ${revisionId} not found on post ${postId}`,
      );

    const snapshot = revision.snapshot as Partial<PostTranslation> | null;
    if (!snapshot?.slug || !snapshot.title)
      throw new BadRequestException(
        `Revision ${revisionId} holds no restorable translation`,
      );

    return this.upsertTranslation(
      postId,
      {
        locale: revision.locale,
        slug: snapshot.slug,
        title: snapshot.title,
        excerpt: snapshot.excerpt ?? undefined,
        body: (snapshot.body ?? {}) as Prisma.InputJsonValue,
        metaTitle: snapshot.metaTitle ?? undefined,
        metaDescription: snapshot.metaDescription ?? undefined,
      },
      userId,
    );
  }

  listRevisions(postId: Post["id"]) {
    return this.prisma.postRevision.findMany({
      where: { postId },
      orderBy: { createdAt: "desc" },
      include: { createdBy: true },
    });
  }

  async deletePost(postId: Post["id"]) {
    const deleted = await this.prisma.post.delete({
      where: { id: postId },
      include: { translations: true },
    });

    if (deleted.status === ContentStatus.PUBLISHED)
      await this.revalidatePost(deleted);

    return deleted;
  }

  async deleteTranslation(
    postId: Post["id"],
    locale: PostTranslation["locale"],
  ) {
    if (locale === defaultLocale)
      throw new BadRequestException(
        `The ${defaultLocale} source translation cannot be deleted`,
      );

    const deleted = await this.prisma.postTranslation.delete({
      where: { postId_locale: { postId, locale } },
    });

    await this.revalidateService.revalidatePosts([
      { locale, slug: deleted.slug },
    ]);

    return deleted;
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

  /**
   * Cards render a title and an excerpt, never an article. Selecting the columns keeps a Tiptap
   * document per post out of the query — the blog index reads the whole catalogue, so including
   * bodies means megabytes off the database that the response DTO then throws away.
   */
  private publicCardInclude(locale: PostTranslation["locale"]) {
    return {
      authors: BYLINE_INCLUDE,
      category: true,
      translations: {
        where: { locale, status: PUBLIC_TRANSLATION_STATUS },
        select: {
          locale: true,
          slug: true,
          title: true,
          excerpt: true,
        },
      },
    };
  }

  async listPublishedPosts(
    locale: PostTranslation["locale"],
    { page, pageSize }: { page: number; pageSize: number },
    { categorySlug, authorSlug, tagSlug }: PublicPostFilters = {},
  ) {
    const where: Prisma.PostWhereInput = {
      ...this.publicWhere(locale),
      ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      ...(authorSlug
        ? { authors: { some: { author: { slug: authorSlug } } } }
        : {}),
      ...(tagSlug ? { tags: { some: { slug: tagSlug } } } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.post.findMany({
        where,
        orderBy: { publishedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: this.publicCardInclude(locale),
      }),
      this.prisma.post.count({ where }),
    ]);

    return {
      items: items.map(flattenByline),
      meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async listFeaturedPosts(locale: PostTranslation["locale"], take: number) {
    const posts = await this.prisma.post.findMany({
      where: { ...this.publicWhere(locale), isFeatured: true },
      orderBy: { publishedAt: "desc" },
      take,
      include: this.publicCardInclude(locale),
    });

    return posts.map(flattenByline);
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
        authors: BYLINE_INCLUDE,
        category: true,
        tags: true,
        banners: true,
        // Only the locale being served — the others are read as slugs below.
        translations: { where: { locale, status: PUBLIC_TRANSLATION_STATUS } },
      },
    });
    if (!post)
      throw new NotFoundException(`Post ${slug} not found in ${locale}`);

    // hreflang needs every locale's slug and none of their bodies. Including the other
    // translations above would load 20 Tiptap documents to print a list of URLs.
    const alternates = await this.prisma.postTranslation.findMany({
      where: { postId: post.id, status: PUBLIC_TRANSLATION_STATUS },
      select: { locale: true, slug: true },
    });

    return { ...flattenByline(post), alternates };
  }

  /** Publishes SCHEDULED posts whose time has passed. Driven by the cron. */
  async publishDuePosts() {
    const now = new Date();
    const where: Prisma.PostWhereInput = {
      status: ContentStatus.SCHEDULED,
      scheduledFor: { lte: now },
    };

    // The rows are read in the same transaction as the update because updateMany returns only a
    // count, and the revalidation needs the exact slugs that just went live.
    const [due] = await this.prisma.$transaction([
      this.prisma.post.findMany({
        where,
        select: { translations: { select: { locale: true, slug: true } } },
      }),
      this.prisma.post.updateMany({
        where,
        data: {
          status: ContentStatus.PUBLISHED,
          publishedAt: now,
          scheduledFor: null,
        },
      }),
    ]);

    await this.revalidateService.revalidatePosts(
      due.flatMap((post) => post.translations),
    );

    return due.length;
  }
}
