import type {
  PublicPageResponseDto,
  PublicPostResponseDto,
} from "@bloxswaps/dto";
import {
  type TiptapNode,
  TiptapRenderer,
  tiptapToPlainText,
} from "@web/src/app/[locale]/(static)/blog/_components/TiptapRenderer";
import JsonLd from "@web/src/components/JsonLd";
import { getPageContent } from "@web/src/lib/api/public-content";
import type { ReactNode } from "react";
import CmsFaqAccordion from "./CmsFaqAccordion";

/**
 * Renders the copy and FAQs an editor wrote for a page in the CMS. Falls back to `children` —
 * the hardcoded, i18n-translated copy the page shipped with — whenever the CMS has nothing for
 * this path, so registering a page in the admin is what switches a route over, not a deploy.
 */
export default async function CmsPageContent({
  path,
  locale,
  faqHeading,
  children,
}: {
  path: PublicPageResponseDto["path"];
  locale: PublicPostResponseDto["locale"];
  /** Omitted on pages marked `supportsFaqs: false`, which take copy from the CMS but not FAQs. */
  faqHeading?: string;
  /** The copy the route ships with, shown until an editor writes something in the CMS. Omitted
   *  on pages that have no such section — there the CMS block simply isn't rendered. */
  children?: ReactNode;
}) {
  const page = await getPageContent(path, locale);
  const hasBody = Boolean(
    (page?.body as { content?: unknown[] })?.content?.length,
  );
  // Without a heading there is nowhere to put a FAQ list, so those pages render copy only.
  const faqs = faqHeading ? (page?.faqs ?? []) : [];

  if (!page || (!hasBody && faqs.length === 0)) return <>{children}</>;

  return (
    <section className="w-full bg-[#0F1219] px-9 sm:px-16 xl:px-56 2xl:px-72 py-16">
      {page.faqSchema && faqs.length > 0 && (
        <JsonLd data={faqPageSchema(faqs)} />
      )}

      <div className="mx-auto max-w-7xl font-rubik text-base leading-relaxed space-y-12">
        {hasBody && (
          <div className="prose-lg max-w-none">
            <TiptapRenderer doc={page.body} />
          </div>
        )}

        {faqs.length > 0 && (
          <div className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">{faqHeading}</h2>
            <CmsFaqAccordion items={faqs} />
          </div>
        )}
      </div>
    </section>
  );
}

function faqPageSchema(faqs: PublicPageResponseDto["faqs"]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    // Schema.org answers carry no markup, so the rich-text answer is flattened to its text.
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: tiptapToPlainText(faq.answer as TiptapNode),
      },
    })),
  };
}
