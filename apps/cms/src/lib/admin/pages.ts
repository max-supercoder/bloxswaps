import { defaultLocale, locales } from "@bloxswaps/common";
import { CMS_PAGE_PATTERNS, type CmsPagePattern } from "@cms/constants/pages";
import type {
  Faq,
  FaqTranslation,
  Page,
  PageTranslation,
  Prisma,
} from "@cms/generated/client";
import { ContentStatus, TranslationStatus } from "@cms/generated/client";
import { revalidatePages } from "@cms/lib/content/revalidate";
import { prisma } from "@cms/lib/db";

export interface ResolvedCmsPage {
  path: Page["path"];
  locale: PageTranslation["locale"] | null;
  label: CmsPagePattern["label"];
  supportsFaqs: boolean;
}

const matchesPattern = (pattern: string, path: string) => {
  const patternParts = pattern.split("/");
  const pathParts = path.split("/");
  if (patternParts.length !== pathParts.length) return false;

  return patternParts.every(
    (part, index) => part.startsWith(":") || part === pathParts[index],
  );
};

/**
 * Turns whatever an editor pasted — a full URL, a path, a path with a locale prefix — into the
 * page it names. Returns null for anything not on the registry, which is the whole point: a typo
 * must not create an orphan page whose copy nothing renders.
 *
 * The locale comes back separately because `/pt/mm2-values` names both a page and which
 * translation of it the editor wants; `Page.path` itself is locale-agnostic.
 */
export function resolveCmsPage(input: string): ResolvedCmsPage | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Accepts a bare path as readily as a pasted address bar, so `new URL` needs a base to fall
  // back on. The base is discarded either way — only the pathname is read.
  let pathname: string;
  try {
    pathname = new URL(trimmed, "https://bloxswaps.com").pathname;
  } catch {
    return null;
  }

  pathname = pathname.replace(/\/+$/, "") || "/";

  const [, first, ...rest] = pathname.split("/");
  const isLocalePrefix = (locales as readonly string[]).includes(first ?? "");
  const locale = isLocalePrefix ? (first ?? null) : null;
  const path = isLocalePrefix ? `/${rest.join("/")}` : pathname;

  const matched = CMS_PAGE_PATTERNS.find((page) =>
    matchesPattern(page.pattern, path),
  );
  if (!matched) return null;

  return {
    path,
    locale,
    label: matched.label,
    supportsFaqs: matched.supportsFaqs,
  };
}

/**
 * Everything the editor needs for one path in one locale. Null when nothing has been written for
 * that path yet — a page row is created on first save, not on first look.
 */
export async function getPageForEditor(
  path: Page["path"],
  locale: PageTranslation["locale"],
) {
  return prisma.page.findUnique({
    where: { path },
    include: {
      translations: { where: { locale } },
      faqs: {
        orderBy: { order: "asc" },
        include: { translations: { where: { locale } } },
      },
    },
  });
}

export type AdminPage = NonNullable<
  Awaited<ReturnType<typeof getPageForEditor>>
>;

export interface PageTranslationInput {
  body: Prisma.InputJsonValue | null;
  metaTitle: PageTranslation["metaTitle"];
  metaDescription: PageTranslation["metaDescription"];
}

/**
 * Writes the copy and metadata for one locale, creating the page row on first save.
 *
 * Both halves go together on purpose: the screen saves from two buttons but sends the whole
 * translation each time, so saving metadata cannot blank a body written moments earlier.
 */
export async function savePageTranslation(
  path: Page["path"],
  locale: PageTranslation["locale"],
  input: PageTranslationInput,
) {
  const page = await prisma.page.upsert({
    where: { path },
    create: { path },
    update: {},
  });

  const data = {
    body: input.body ?? undefined,
    metaTitle: input.metaTitle,
    metaDescription: input.metaDescription,
    // The editor is the human in "human-approved", so a save lands as APPROVED and clears the
    // machine-translated flag.
    status: TranslationStatus.APPROVED,
    isMachineTranslated: false,
  };

  await prisma.pageTranslation.upsert({
    where: { pageId_locale: { pageId: page.id, locale } },
    create: { pageId: page.id, locale, ...data },
    update: data,
  });

  if (page.status === ContentStatus.PUBLISHED) await revalidatePages([path]);

  return page;
}

/// Publishing is what makes a page override the copy its route ships with; a draft changes nothing.
export async function setPageStatus(
  pageId: Page["id"],
  status: Page["status"],
) {
  const page = await prisma.page.update({
    where: { id: pageId },
    data: {
      status,
      publishedAt: status === ContentStatus.PUBLISHED ? new Date() : null,
    },
  });

  // Both directions purge: going live swaps the shipped copy for the CMS's, and unpublishing has
  // to swap it back.
  await revalidatePages([page.path]);

  return page;
}

/// Appended to the end of the list. Order is 0-based and dense, which `reorderFaqs` maintains.
export async function createFaq(pageId: Page["id"]) {
  const last = await prisma.faq.findFirst({
    where: { pageId },
    orderBy: { order: "desc" },
    select: { order: true },
  });

  return prisma.faq.create({
    data: { pageId, order: (last?.order ?? -1) + 1 },
    include: { page: true },
  });
}

/**
 * Tiptap represents an empty document as a doc holding one empty paragraph, not as null, so a
 * blank answer cannot be detected by a falsy check — the tree has to be walked for actual text.
 */
const hasText = (node: unknown): boolean => {
  if (!node || typeof node !== "object") return false;

  const candidate = node as { text?: unknown; content?: unknown };
  if (typeof candidate.text === "string" && candidate.text.trim()) return true;

  return Array.isArray(candidate.content) && candidate.content.some(hasText);
};

export interface FaqTranslationInput {
  question: FaqTranslation["question"];
  answer: Prisma.InputJsonValue;
}

export async function saveFaq(
  faqId: Faq["id"],
  locale: FaqTranslation["locale"],
  input: FaqTranslationInput,
) {
  // Both halves are required: an entry with either side missing renders an empty row on the page
  // and emits a FAQPage item with no question or no acceptedAnswer, which is invalid structured
  // data rather than merely untidy. The screen disables the button too; this is the real guard,
  // because a server action is a public endpoint.
  if (!input.question.trim())
    throw new Error("A FAQ needs a question before it can be saved");
  if (!hasText(input.answer))
    throw new Error("A FAQ needs an answer before it can be saved");

  const data = {
    ...input,
    status: TranslationStatus.APPROVED,
    isMachineTranslated: false,
  };

  const translation = await prisma.faqTranslation.upsert({
    where: { faqId_locale: { faqId, locale } },
    create: { faqId, locale, ...data },
    update: data,
    include: { faq: { include: { page: true } } },
  });

  await revalidatePages([translation.faq.page.path]);
}

export async function deleteFaq(faqId: Faq["id"]) {
  // Read before delete: the path is needed to purge, the source question to say what went, and
  // the row is gone afterwards.
  const faq = await prisma.faq.findUnique({
    where: { id: faqId },
    include: { page: true, translations: { where: { locale: defaultLocale } } },
  });
  if (!faq) throw new Error(`FAQ ${faqId} not found`);

  await prisma.faq.delete({ where: { id: faqId } });
  await revalidatePages([faq.page.path]);

  return faq;
}

/**
 * Rewrites the whole ordering from the list the screen hands back, rather than swapping a pair.
 * One statement per row, in a transaction, so a half-applied reorder cannot leave two rows
 * claiming the same position.
 */
export async function reorderFaqs(pageId: Page["id"], faqIds: Faq["id"][]) {
  const page = await prisma.page.findUnique({ where: { id: pageId } });
  if (!page) throw new Error(`Page ${pageId} not found`);

  await prisma.$transaction(
    faqIds.map((faqId, order) =>
      prisma.faq.update({ where: { id: faqId }, data: { order } }),
    ),
  );

  await revalidatePages([page.path]);
}
