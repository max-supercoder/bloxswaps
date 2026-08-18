import { defaultLocale } from "@bloxswaps/common";
import type { Faq, Page, PageTranslation } from "@bloxswaps/database";
import { ContentStatus, TranslationStatus } from "@bloxswaps/database";
import type {
  CreatePageRequestDto,
  ReorderFaqsRequestDto,
  UpsertFaqRequestDto,
  UpsertPageTranslationRequestDto,
} from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import { InjectQueue } from "@nestjs/bullmq";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Queue } from "bullmq";
import {
  TRANSLATE_JOB_ATTEMPTS,
  TRANSLATE_JOB_BACKOFF_MS,
} from "./content.constants";
import type { TranslatePageJobData } from "./content.types";
import { ContentRevalidateService } from "./content-revalidate.service";

@Injectable()
export class PageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly revalidateService: ContentRevalidateService,
    @InjectQueue("content") private readonly contentQueue: Queue,
  ) {}

  /**
   * Page copy, meta and FAQs all render on the page's own route, so every write here refreshes
   * it. Looked up by id because only `deleteFaq` and the FAQ routes know the id, not the path.
   */
  private async revalidatePageById(pageId: Page["id"]) {
    const page = await this.prisma.page.findUnique({
      where: { id: pageId },
      select: { path: true },
    });
    if (page) await this.revalidateService.revalidatePages([page.path]);
  }

  /** Null when the CMS has no entry yet — an ordinary state the lookup reports as "Not added". */
  findPageByPath(path: Page["path"]) {
    return this.prisma.page.findUnique({
      where: { path },
      include: {
        translations: true,
        faqs: { orderBy: { order: "asc" }, include: { translations: true } },
      },
    });
  }

  async getPageByPath(path: Page["path"]) {
    const page = await this.findPageByPath(path);
    if (!page) throw new NotFoundException(`No page registered at ${path}`);
    return page;
  }

  async upsertTranslation(
    pageId: Page["id"],
    { locale, ...data }: UpsertPageTranslationRequestDto,
  ) {
    const exists = await this.prisma.page.count({ where: { id: pageId } });
    if (!exists) throw new NotFoundException(`Page ${pageId} not found`);

    // A human writing or editing a translation makes it theirs, on either branch.
    const translation = await this.prisma.pageTranslation.upsert({
      where: { pageId_locale: { pageId, locale } },
      create: {
        pageId,
        locale,
        ...data,
        status: TranslationStatus.APPROVED,
        isMachineTranslated: false,
      },
      update: {
        ...data,
        status: TranslationStatus.APPROVED,
        isMachineTranslated: false,
      },
    });

    await this.revalidatePageById(pageId);
    return translation;
  }

  async createFaq(
    pageId: Page["id"],
    { locale, ...data }: UpsertFaqRequestDto,
  ) {
    const exists = await this.prisma.page.count({ where: { id: pageId } });
    if (!exists) throw new NotFoundException(`Page ${pageId} not found`);

    const last = await this.prisma.faq.findFirst({
      where: { pageId },
      orderBy: { order: "desc" },
      select: { order: true },
    });

    const faq = await this.prisma.faq.create({
      data: {
        pageId,
        order: (last?.order ?? -1) + 1,
        translations: {
          create: { locale, ...data, status: TranslationStatus.APPROVED },
        },
      },
      include: { translations: true },
    });

    await this.revalidatePageById(pageId);
    return faq;
  }

  async upsertFaqTranslation(
    faqId: Faq["id"],
    { locale, ...data }: UpsertFaqRequestDto,
  ) {
    const faq = await this.prisma.faq.findUnique({
      where: { id: faqId },
      select: { pageId: true },
    });
    if (!faq) throw new NotFoundException(`FAQ ${faqId} not found`);

    const translation = await this.prisma.faqTranslation.upsert({
      where: { faqId_locale: { faqId, locale } },
      create: {
        faqId,
        locale,
        ...data,
        status: TranslationStatus.APPROVED,
        isMachineTranslated: false,
      },
      update: {
        ...data,
        status: TranslationStatus.APPROVED,
        isMachineTranslated: false,
      },
    });

    await this.revalidatePageById(faq.pageId);
    return translation;
  }

  /** Rewrites Faq.order from the given id sequence. */
  async reorderFaqs(pageId: Page["id"], { faqIds }: ReorderFaqsRequestDto) {
    const owned = await this.prisma.faq.findMany({
      where: { pageId },
      select: { id: true },
    });

    if (owned.length !== faqIds.length)
      throw new BadRequestException(
        `Expected ${owned.length} FAQ ids for this page, received ${faqIds.length}`,
      );

    const ownedIds = new Set(owned.map((faq) => faq.id));
    const unknown = faqIds.filter((faqId) => !ownedIds.has(faqId));
    if (unknown.length)
      throw new BadRequestException(
        `FAQ ids do not belong to page ${pageId}: ${unknown.join(", ")}`,
      );

    await this.prisma.$transaction(
      faqIds.map((faqId, order) =>
        this.prisma.faq.update({ where: { id: faqId }, data: { order } }),
      ),
    );

    await this.revalidatePageById(pageId);

    return this.prisma.faq.findMany({
      where: { pageId },
      orderBy: { order: "asc" },
      include: { translations: true },
    });
  }

  /**
   * Page content flattened to one locale, falling back to the source. Draft pages are invisible
   * here — that is the whole point of the status, so it is filtered in the query rather than
   * left to a caller to remember.
   */
  async getPublicPage(path: Page["path"], locale: PageTranslation["locale"]) {
    // findFirst, not findUnique: `status` is not part of a unique index, and the filter has to
    // be in the query so a draft can never be returned by accident.
    const page = await this.prisma.page.findFirst({
      where: { path, status: ContentStatus.PUBLISHED },
      include: {
        translations: { where: { locale: { in: [locale, defaultLocale] } } },
        faqs: {
          orderBy: { order: "asc" },
          include: {
            translations: {
              where: { locale: { in: [locale, defaultLocale] } },
            },
          },
        },
      },
    });
    if (!page) throw new NotFoundException(`No page registered at ${path}`);

    return page;
  }

  listPages() {
    return this.prisma.page.findMany({ orderBy: { path: "asc" } });
  }

  createPage(data: CreatePageRequestDto) {
    return this.prisma.page.create({
      data,
      include: {
        translations: true,
        faqs: { include: { translations: true } },
      },
    });
  }

  async deletePage(pageId: Page["id"]) {
    // The path has to come from the delete itself — looking it up afterwards finds nothing, and
    // the public route would keep serving the removed copy until its ISR window expired.
    const deleted = await this.prisma.page.delete({ where: { id: pageId } });
    await this.revalidateService.revalidatePages([deleted.path]);

    return deleted;
  }

  /**
   * A page has no review or scheduling flow, so this is a straight toggle. `publishedAt` is set
   * once and kept, matching Post — it records when the page first went live, not the last edit.
   */
  async updateStatus(pageId: Page["id"], status: Page["status"]) {
    const page = await this.prisma.page.findUnique({ where: { id: pageId } });
    if (!page) throw new NotFoundException(`Page ${pageId} not found`);

    const updated = await this.prisma.page.update({
      where: { id: pageId },
      data: {
        status,
        publishedAt:
          status === ContentStatus.PUBLISHED
            ? (page.publishedAt ?? new Date())
            : page.publishedAt,
      },
      include: {
        translations: true,
        faqs: { orderBy: { order: "asc" }, include: { translations: true } },
      },
    });

    // Both directions matter: publishing has to make the copy appear, unpublishing has to stop
    // it being served from cache.
    await this.revalidateService.revalidatePages([updated.path]);

    // Publishing fans the English copy out to every other locale, off the request — the same
    // contract as publishing a post. Locales a human has written are left alone.
    if (status === ContentStatus.PUBLISHED)
      await this.contentQueue.add(
        "translate-page",
        { pageId } satisfies TranslatePageJobData,
        {
          // One in-flight job per page: publishing twice queues one fan-out, not two.
          jobId: `translate-page-${pageId}`,
          attempts: TRANSLATE_JOB_ATTEMPTS,
          backoff: TRANSLATE_JOB_BACKOFF_MS,
          removeOnComplete: true,
        },
      );

    return updated;
  }

  async deleteFaq(faqId: Faq["id"]) {
    const deleted = await this.prisma.faq.delete({ where: { id: faqId } });

    await this.revalidatePageById(deleted.pageId);
    return deleted;
  }
}
