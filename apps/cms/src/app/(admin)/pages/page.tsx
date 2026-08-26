import { defaultLocale, locales } from "@bloxswaps/common";
import { EMPTY_DOC } from "@cms/constants/pages";
import { getPageForEditor, resolveCmsPage } from "@cms/lib/admin/pages";
import {
  type EditorFaq,
  type EditorPage,
  PageContentEditor,
} from "./_components/PageContentEditor";
import { PageLookup } from "./_components/PageLookup";

interface PagesPageProps {
  searchParams: Promise<{ url?: string; locale?: string }>;
}

export default async function PagesPage({ searchParams }: PagesPageProps) {
  const { url, locale: localeParam } = await searchParams;

  const resolved = url ? resolveCmsPage(url) : null;

  // The locale a switcher put in the URL wins over the one the pasted address implied, so an
  // editor can move between locales without retyping the address.
  const requested = localeParam ?? resolved?.locale ?? defaultLocale;
  const locale = (locales as readonly string[]).includes(requested)
    ? requested
    : defaultLocale;

  const stored = resolved
    ? await getPageForEditor(resolved.path, locale)
    : null;

  const translation = stored?.translations[0];

  const page: EditorPage | null = resolved && {
    id: stored?.id ?? null,
    path: resolved.path,
    label: resolved.label,
    supportsFaqs: resolved.supportsFaqs,
    status: stored?.status ?? "DRAFT",
    locale,
    body: translation?.body ?? EMPTY_DOC,
    metaTitle: translation?.metaTitle ?? "",
    metaDescription: translation?.metaDescription ?? "",
  };

  const faqs: EditorFaq[] =
    stored?.faqs.map((faq) => ({
      id: faq.id,
      question: faq.translations[0]?.question ?? "",
      answer: faq.translations[0]?.answer ?? EMPTY_DOC,
    })) ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-bold text-2xl">Page Content</h1>
        <p className="mt-1 text-foreground/50 text-xs">
          Look up any page on bloxswaps.com to edit its content, meta and FAQs.
          Every other route ships its own copy.
        </p>
      </div>

      <PageLookup url={url ?? ""} />

      {url && !resolved && (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2.5 text-danger text-xs">
          Nothing renders CMS content at that address, so copy written for it
          would never appear. Pick one of the pages above.
        </p>
      )}

      {page && (
        // Every field below is seeded into state once. Keyed on what was looked up so switching
        // page or locale remounts the editor against the new copy instead of keeping the old.
        <PageContentEditor
          faqs={faqs}
          key={`${page.path}:${locale}`}
          page={page}
        />
      )}
    </div>
  );
}
