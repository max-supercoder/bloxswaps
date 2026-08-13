import { defaultLocale, locales, slugifyName } from "@bloxswaps/common";
import type {
  Category,
  CategoryTranslation,
  Faq,
  FaqTranslation,
  Page,
  PageTranslation,
  Post,
  PostTranslation,
} from "@bloxswaps/database";
import { Prisma, TranslationStatus } from "@bloxswaps/database";
import {
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
  type TranslateCategoryRequestDto,
  type TranslatePageRequestDto,
  type TranslatePostRequestDto,
} from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import { DEEPL_TARGET_LANG, isTranslatableLocale } from "./content.constants";
import { ContentRevalidateService } from "./content-revalidate.service";
import { DEEPL_BATCH_SIZE, SEGMENT_SEPARATOR } from "./deepl.constants";
import { DeeplService } from "./deepl.service";
import {
  chunk,
  collectImageNodes,
  collectTextGroups,
  type TiptapNode,
} from "./tiptap";

@Injectable()
export class TranslationService {
  private readonly logger = new Logger(TranslationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly deeplService: DeeplService,
    private readonly revalidateService: ContentRevalidateService,
  ) {}

  /**
   * Machine-translates a post's English source into the requested locales.
   * Output always lands as MACHINE_TRANSLATED — never APPROVED — so nothing
   * reaches the public site until a human signs it off.
   */
  async translatePost(
    postId: Post["id"],
    { targetLocales, overwriteApproved = false }: TranslatePostRequestDto,
  ) {
    const source = await this.prisma.postTranslation.findUnique({
      where: { postId_locale: { postId, locale: defaultLocale } },
    });
    if (!source)
      throw new BadRequestException(
        `Post ${postId} has no ${defaultLocale} source to translate from`,
      );

    const requested = targetLocales?.length
      ? targetLocales
      : locales.filter((locale) => locale !== defaultLocale);

    const existing = await this.prisma.postTranslation.findMany({
      where: { postId, locale: { in: [...requested] } },
      select: { locale: true, status: true },
    });
    const statusByLocale = new Map(
      existing.map((row) => [row.locale, row.status]),
    );

    const translated: PostTranslation["locale"][] = [];
    const skipped: PostTranslation["locale"][] = [];
    const failed: { locale: PostTranslation["locale"]; reason: string }[] = [];

    for (const locale of requested) {
      const targetLang =
        DEEPL_TARGET_LANG[locale as keyof typeof DEEPL_TARGET_LANG];

      if (!isTranslatableLocale(locale) || !targetLang) {
        skipped.push(locale);
        continue;
      }

      if (
        !overwriteApproved &&
        statusByLocale.get(locale) === TranslationStatus.APPROVED
      ) {
        skipped.push(locale);
        continue;
      }

      try {
        await this.translateInto(postId, source, locale, targetLang);
        translated.push(locale);
      } catch (error) {
        this.logger.error(
          `Failed to translate post ${postId} into ${locale}: ${(error as Error).message}`,
        );
        failed.push({ locale, reason: (error as Error).message });
      }
    }

    return { translated, skipped, failed };
  }

  /**
   * Machine-translates a category's English copy. A category has no body and no per-locale slug,
   * so this is the four short fields the category page renders and nothing else.
   *
   * Returns the category with every translation, because the admin edits one card in place and
   * needs the new copy back. A locale that fails is logged and left behind; only a run where
   * nothing at all landed throws, since that means DeepL is down rather than one language being
   * awkward.
   */
  async translateCategory(
    categoryId: Category["id"],
    { targetLocales, overwriteApproved = false }: TranslateCategoryRequestDto,
  ) {
    const source = await this.prisma.categoryTranslation.findUnique({
      where: { categoryId_locale: { categoryId, locale: defaultLocale } },
    });
    if (!source)
      throw new BadRequestException(
        `Category ${categoryId} has no ${defaultLocale} source to translate from`,
      );

    const requested = targetLocales?.length
      ? targetLocales
      : locales.filter((locale) => locale !== defaultLocale);

    const existing = await this.prisma.categoryTranslation.findMany({
      where: { categoryId, locale: { in: [...requested] } },
      select: { locale: true, isMachineTranslated: true },
    });
    // Anything a person wrote or the Contentful migration imported is protected, not just what
    // was formally approved — categories have no review queue, so `status` alone would leave
    // every hand-written locale open to being overwritten by DeepL.
    const humanWritten = new Set(
      existing
        .filter((row) => !row.isMachineTranslated)
        .map((row) => row.locale),
    );

    let translated = 0;
    let attempted = 0;

    for (const locale of requested) {
      const targetLang =
        DEEPL_TARGET_LANG[locale as keyof typeof DEEPL_TARGET_LANG];

      if (!isTranslatableLocale(locale) || !targetLang) continue;

      if (!overwriteApproved && humanWritten.has(locale)) continue;

      attempted++;

      try {
        await this.translateCategoryInto(
          categoryId,
          source,
          locale,
          targetLang,
        );
        translated++;
      } catch (error) {
        this.logger.error(
          `Failed to translate category ${categoryId} into ${locale}: ${(error as Error).message}`,
        );
      }
    }

    if (attempted && !translated)
      throw new InternalServerErrorException(
        `Could not translate category ${categoryId} into any of the ${attempted} requested locales`,
      );

    return this.prisma.category.findUniqueOrThrow({
      where: { id: categoryId },
      include: { translations: true, _count: { select: { posts: true } } },
    });
  }

  /**
   * Machine-translates a page's English copy and every FAQ hanging off it. Unlike a post, a page
   * has no slug and no review queue — its translations are what a non-English visitor sees the
   * moment they land, so they are written straight out rather than waiting for approval.
   */
  async translatePage(
    pageId: Page["id"],
    { targetLocales, overwriteApproved = false }: TranslatePageRequestDto = {},
  ) {
    const source = await this.prisma.pageTranslation.findUnique({
      where: { pageId_locale: { pageId, locale: defaultLocale } },
    });
    if (!source)
      throw new BadRequestException(
        `Page ${pageId} has no ${defaultLocale} source to translate from`,
      );

    const faqs = await this.prisma.faq.findMany({
      where: { pageId },
      include: {
        translations: { where: { locale: defaultLocale } },
      },
    });

    const requested = targetLocales?.length
      ? targetLocales
      : locales.filter((locale) => locale !== defaultLocale);

    const [pageRows, faqRows] = await Promise.all([
      this.prisma.pageTranslation.findMany({
        where: { pageId, locale: { in: [...requested] } },
        select: { locale: true, isMachineTranslated: true },
      }),
      this.prisma.faqTranslation.findMany({
        where: { faq: { pageId }, locale: { in: [...requested] } },
        select: { faqId: true, locale: true, isMachineTranslated: true },
      }),
    ]);

    // Same rule as categories: anything a person wrote is protected, because a page has no
    // `status` review flow that would otherwise mark it as theirs.
    const humanWritten = new Set(
      pageRows
        .filter((row) => !row.isMachineTranslated)
        .map((row) => row.locale),
    );
    const humanWrittenFaqs = new Set(
      faqRows
        .filter((row) => !row.isMachineTranslated)
        .map((row) => `${row.faqId}:${row.locale}`),
    );

    const translated: PageTranslation["locale"][] = [];
    const skipped: PageTranslation["locale"][] = [];
    const failed: { locale: PageTranslation["locale"]; reason: string }[] = [];

    for (const locale of requested) {
      const targetLang =
        DEEPL_TARGET_LANG[locale as keyof typeof DEEPL_TARGET_LANG];

      if (!isTranslatableLocale(locale) || !targetLang) {
        skipped.push(locale);
        continue;
      }

      if (!overwriteApproved && humanWritten.has(locale)) {
        skipped.push(locale);
        continue;
      }

      try {
        await this.translatePageInto(pageId, source, locale, targetLang);

        for (const faq of faqs) {
          const faqSource = faq.translations[0];
          if (!faqSource) continue;
          if (!overwriteApproved && humanWrittenFaqs.has(`${faq.id}:${locale}`))
            continue;

          await this.translateFaqInto(faq.id, faqSource, locale, targetLang);
        }

        translated.push(locale);
      } catch (error) {
        this.logger.error(
          `Failed to translate page ${pageId} into ${locale}: ${(error as Error).message}`,
        );
        failed.push({ locale, reason: (error as Error).message });
      }
    }

    // Page translations are served the moment they exist — unlike a post's, they wait for no
    // approval — so the cached route has to be dropped or the new languages stay invisible.
    if (translated.length) {
      const page = await this.prisma.page.findUnique({
        where: { id: pageId },
        select: { path: true },
      });
      if (page) await this.revalidateService.revalidatePages([page.path]);
    }

    return { translated, skipped, failed };
  }

  private async translatePageInto(
    pageId: Page["id"],
    source: PageTranslation,
    locale: PageTranslation["locale"],
    targetLang: string,
  ) {
    // A page can override metadata only, so a null body stays null rather than becoming an empty
    // document the renderer would treat as "copy exists".
    const body = source.body
      ? ((await this.translateDocument(
          source.body,
          targetLang,
        )) as Prisma.InputJsonValue)
      : Prisma.DbNull;

    const metaTitle = source.metaTitle
      ? await this.deeplService.translateConstrained(
          source.metaTitle,
          targetLang,
          META_TITLE_MAX_LENGTH,
          "meta title",
        )
      : null;

    const metaDescription = source.metaDescription
      ? await this.deeplService.translateConstrained(
          source.metaDescription,
          targetLang,
          META_DESCRIPTION_MAX_LENGTH,
          "meta description",
        )
      : null;

    const data = {
      body,
      metaTitle,
      metaDescription,
      status: TranslationStatus.MACHINE_TRANSLATED,
      isMachineTranslated: true,
    };

    return this.prisma.pageTranslation.upsert({
      where: { pageId_locale: { pageId, locale } },
      create: { pageId, locale, ...data },
      update: data,
    });
  }

  private async translateFaqInto(
    faqId: Faq["id"],
    source: FaqTranslation,
    locale: FaqTranslation["locale"],
    targetLang: string,
  ) {
    const [question, answer] = await Promise.all([
      this.deeplService
        .translateBatch([source.question], targetLang)
        .then(([value]) => value ?? source.question),
      this.translateDocument(source.answer, targetLang),
    ]);

    const data = {
      question,
      answer: answer as Prisma.InputJsonValue,
      status: TranslationStatus.MACHINE_TRANSLATED,
      isMachineTranslated: true,
    };

    return this.prisma.faqTranslation.upsert({
      where: { faqId_locale: { faqId, locale } },
      create: { faqId, locale, ...data },
      update: data,
    });
  }

  private async translateCategoryInto(
    categoryId: Category["id"],
    source: CategoryTranslation,
    locale: CategoryTranslation["locale"],
    targetLang: string,
  ) {
    const [name] = await this.deeplService.translateBatch(
      [source.name],
      targetLang,
    );

    const pageDescription = source.pageDescription
      ? await this.deeplService.translateConstrained(
          source.pageDescription,
          targetLang,
          source.pageDescription.length * 2,
          "blog category description",
        )
      : null;

    const metaTitle = source.metaTitle
      ? await this.deeplService.translateConstrained(
          source.metaTitle,
          targetLang,
          META_TITLE_MAX_LENGTH,
          "meta title",
        )
      : null;

    const metaDescription = source.metaDescription
      ? await this.deeplService.translateConstrained(
          source.metaDescription,
          targetLang,
          META_DESCRIPTION_MAX_LENGTH,
          "meta description",
        )
      : null;

    const data = {
      name: name ?? source.name,
      pageDescription,
      metaTitle,
      metaDescription,
      status: TranslationStatus.MACHINE_TRANSLATED,
      isMachineTranslated: true,
    };

    return this.prisma.categoryTranslation.upsert({
      where: { categoryId_locale: { categoryId, locale } },
      create: { categoryId, locale, ...data },
      update: data,
    });
  }

  private async translateInto(
    postId: Post["id"],
    source: PostTranslation,
    locale: PostTranslation["locale"],
    targetLang: string,
  ) {
    const [title, body] = await Promise.all([
      this.deeplService
        .translateBatch([source.title], targetLang)
        .then(([value]) => value ?? source.title),
      this.translateDocument(source.body, targetLang),
    ]);

    const excerpt = source.excerpt
      ? await this.deeplService.translateConstrained(
          source.excerpt,
          targetLang,
          source.excerpt.length * 2,
          "blog excerpt",
        )
      : null;

    const metaTitle = source.metaTitle
      ? await this.deeplService.translateConstrained(
          source.metaTitle,
          targetLang,
          META_TITLE_MAX_LENGTH,
          "meta title",
        )
      : null;

    const metaDescription = source.metaDescription
      ? await this.deeplService.translateConstrained(
          source.metaDescription,
          targetLang,
          META_DESCRIPTION_MAX_LENGTH,
          "meta description",
        )
      : null;

    // Taken from the English slug, never from the translated title: a title picks up things like
    // "[June 2026]" and changes often, and a slug generated from it would carry that into the URL.
    const slug = await this.uniqueSlug(locale, source.slug, postId);

    const data = {
      title,
      excerpt,
      body: body as Prisma.InputJsonValue,
      metaTitle,
      metaDescription,
      status: TranslationStatus.MACHINE_TRANSLATED,
      isMachineTranslated: true,
      reviewedById: null,
      reviewedAt: null,
    };

    // `slug` is only in `create`. Re-translating must leave a locale's URL exactly as it was,
    // however much the English title has moved on — a title picks up things like "[June 2026]",
    // and moving an indexed page loses its ranking and every backlink pointing at it.
    return this.prisma.postTranslation.upsert({
      where: { postId_locale: { postId, locale } },
      create: { postId, locale, slug, ...data },
      update: data,
    });
  }

  /** Walks a Tiptap document translating text nodes and image alt text in place. */
  private async translateDocument(
    document: PostTranslation["body"],
    targetLang: string,
  ) {
    const cloned = JSON.parse(JSON.stringify(document)) as TiptapNode;

    const groups = collectTextGroups(cloned);
    const joined = groups.map((nodes) =>
      nodes.map((node) => node.text ?? "").join(SEGMENT_SEPARATOR),
    );

    let offset = 0;
    for (const batch of chunk(joined, DEEPL_BATCH_SIZE)) {
      const results = await this.deeplService.translateBatch(batch, targetLang);

      results.forEach((result, i) => {
        const nodes = groups[offset + i];
        if (!nodes) return;
        const parts = result.split(SEGMENT_SEPARATOR);
        nodes.forEach((node, j) => {
          node.text = parts[j] ?? node.text;
        });
      });

      offset += batch.length;
    }

    await this.translateImageAttr(
      cloned,
      "alt",
      targetLang,
      "Image alt text for a blog post. Keep it concise and descriptive.",
    );
    await this.translateImageAttr(
      cloned,
      "caption",
      targetLang,
      "Image caption shown under a picture in a blog post.",
    );

    return cloned;
  }

  /**
   * Alt text and captions sit in an image node's attributes, so the text walk above never reaches
   * them and they would otherwise stay English in every locale. Only these two attributes are
   * rewritten — the image itself is reused across languages untouched.
   */
  private async translateImageAttr(
    document: TiptapNode,
    attr: "alt" | "caption",
    targetLang: string,
    context: string,
  ) {
    const images = collectImageNodes(document, attr);
    if (!images.length) return;

    const translations = await this.deeplService.translateBatch(
      images.map((image) => String(image.attrs?.[attr] ?? "")),
      targetLang,
      context,
    );

    images.forEach((image, i) => {
      const value = translations[i];
      if (image.attrs && value) image.attrs[attr] = value;
    });
  }

  /**
   * Slugs are unique per locale, so the English slug can be reused verbatim in each one and only
   * a genuine clash with a different post takes a numeric suffix.
   */
  private async uniqueSlug(
    locale: PostTranslation["locale"],
    sourceSlug: PostTranslation["slug"],
    postId: Post["id"],
  ) {
    const base = slugifyName(sourceSlug) || slugifyName(postId);

    for (let suffix = 0; suffix < 50; suffix++) {
      const candidate = suffix === 0 ? base : `${base}-${suffix}`;
      const clash = await this.prisma.postTranslation.findUnique({
        where: { locale_slug: { locale, slug: candidate } },
        select: { postId: true },
      });
      if (!clash || clash.postId === postId) return candidate;
    }

    return `${base}-${Date.now()}`;
  }
}
