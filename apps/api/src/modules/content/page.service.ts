import { defaultLocale } from "@bloxswaps/common";
import type { Faq, Page, PageTranslation } from "@bloxswaps/database";
import { TranslationStatus } from "@bloxswaps/database";
import type {
  CreatePageRequestDto,
  ReorderFaqsRequestDto,
  UpsertFaqRequestDto,
  UpsertPageTranslationRequestDto,
} from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ContentRevalidateService } from "./content-revalidate.service";

@Injectable()
export class PageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly revalidateService: ContentRevalidateService,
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

  async getPageByPath(path: Page["path"]) {
    const page = await this.prisma.page.findUnique({
      where: { path },
      include: {
        translations: true,
        faqs: { orderBy: { order: "asc" }, include: { translations: true } },
      },
    });
    if (!page) throw new NotFoundException(`No page registered at ${path}`);
    return page;
  }

  async upsertTranslation(
    pageId: Page["id"],
    { locale, ...data }: UpsertPageTranslationRequestDto,
  ) {
    const exists = await this.prisma.page.count({ where: { id: pageId } });
    if (!exists) throw new NotFoundException(`Page ${pageId} not found`);

    const translation = await this.prisma.pageTranslation.upsert({
      where: { pageId_locale: { pageId, locale } },
      create: {
        pageId,
        locale,
        ...data,
        status: TranslationStatus.APPROVED,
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
      create: { faqId, locale, ...data, status: TranslationStatus.APPROVED },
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

  /** Page content flattened to one locale, falling back to the source. */
  async getPublicPage(path: Page["path"], locale: PageTranslation["locale"]) {
    const page = await this.prisma.page.findUnique({
      where: { path },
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

  deletePage(pageId: Page["id"]) {
    return this.prisma.page.delete({ where: { id: pageId } });
  }

  async deleteFaq(faqId: Faq["id"]) {
    const deleted = await this.prisma.faq.delete({ where: { id: faqId } });

    await this.revalidatePageById(deleted.pageId);
    return deleted;
  }
}
