import { defaultLocale } from "@bloxswaps/common";
import { EMPTY_DOC } from "@cms/constants/editor";
import type {
  Faq,
  FaqTranslation,
  Page,
  Post,
  PostTranslation,
  Prisma,
} from "@cms/generated/client";
import { ContentStatus, TranslationStatus } from "@cms/generated/client";
import { revalidatePages, revalidatePosts } from "@cms/lib/content/revalidate";
import { prisma } from "@cms/lib/db";

/**
 * A FAQ hangs off a page or a post, never both. One shape for both owners keeps the list, its
 * ordering and its server actions identical on either screen, and makes the impossible pair
 * unrepresentable in the code the way the check constraint makes it unrepresentable in the table.
 */
export type FaqOwner =
  | { kind: "page"; id: Page["id"] }
  | { kind: "post"; id: Post["id"] };

const ownerWhere = ({ id, kind }: FaqOwner) =>
  kind === "page" ? { pageId: id } : { postId: id };

/// The owner rows a purge needs, read alongside the write rather than in a second round trip.
const OWNER_INCLUDE = {
  page: true,
  post: { include: { translations: true } },
} as const;

export type FaqWithOwner = Faq & {
  page: Page | null;
  post: (Post & { translations: PostTranslation[] }) | null;
};

/**
 * Purges whatever renders the block. A page is a single path; a post is every locale it is live
 * in, because the same FAQ list sits under the article in each of them.
 */
async function revalidateOwner({ page, post }: FaqWithOwner) {
  if (page) return revalidatePages([page.path]);
  if (post?.status !== ContentStatus.PUBLISHED) return;

  await revalidatePosts(
    post.translations
      .filter(
        (translation) => translation.status === TranslationStatus.APPROVED,
      )
      .map(({ locale, slug }) => ({ locale, slug })),
  );
}

/// Appended to the end of its owner's list. Order is 0-based and dense, which `reorderFaqs` keeps.
export async function createFaq(owner: FaqOwner) {
  const last = await prisma.faq.findFirst({
    where: ownerWhere(owner),
    orderBy: { order: "desc" },
    select: { order: true },
  });

  return prisma.faq.create({
    data: { ...ownerWhere(owner), order: (last?.order ?? -1) + 1 },
    include: OWNER_INCLUDE,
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
  // Both halves are required: an entry with either side missing renders an empty row and emits a
  // FAQPage item with no question or no acceptedAnswer, which is invalid structured data rather
  // than merely untidy. The screen disables the button too; this is the real guard, because a
  // server action is a public endpoint.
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
    include: { faq: { include: OWNER_INCLUDE } },
  });

  await revalidateOwner(translation.faq);
}

export async function deleteFaq(faqId: Faq["id"]) {
  // Read before delete: the owner is needed to purge, the source question to say what went, and
  // the row is gone afterwards.
  const faq = await prisma.faq.findUnique({
    where: { id: faqId },
    include: {
      ...OWNER_INCLUDE,
      translations: { where: { locale: defaultLocale } },
    },
  });
  if (!faq) throw new Error(`FAQ ${faqId} not found`);

  await prisma.faq.delete({ where: { id: faqId } });
  await revalidateOwner(faq);

  return faq;
}

/**
 * Rewrites the whole ordering from the list the screen hands back, rather than swapping a pair.
 * One statement per row, in a transaction, so a half-applied reorder cannot leave two rows
 * claiming the same position.
 */
export async function reorderFaqs(owner: FaqOwner, faqIds: Faq["id"][]) {
  const [first] = await prisma.$transaction(
    faqIds.map((faqId, order) =>
      prisma.faq.update({
        // The owner is in the filter as well as the id, so a reorder posted with ids from another
        // page or post renumbers nothing instead of a list the editor cannot even see.
        where: { id: faqId, ...ownerWhere(owner) },
        data: { order },
        include: OWNER_INCLUDE,
      }),
    ),
  );
  if (!first) return;

  await revalidateOwner(first);
}

/// One FAQ as the editor screen sees it: the row, plus its copy in the locale being edited.
export interface EditorFaq {
  id: Faq["id"];
  question: FaqTranslation["question"];
  answer: FaqTranslation["answer"];
}

/**
 * No fallback to another locale: an untranslated entry opens blank, because pre-filling it with
 * English would save that English as the translation the moment anything else on the row changed.
 */
export const toEditorFaqs = (
  faqs: (Faq & { translations: FaqTranslation[] })[],
): EditorFaq[] =>
  faqs.map((faq) => ({
    id: faq.id,
    question: faq.translations[0]?.question ?? "",
    answer: faq.translations[0]?.answer ?? EMPTY_DOC,
  }));
