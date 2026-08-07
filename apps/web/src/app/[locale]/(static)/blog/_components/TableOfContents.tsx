import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr";
import type { getTranslations } from "next-intl/server";

export interface TocHeading {
  id: string;
  text: string;
  level: number;
}

// Written out in full because Tailwind can't see classes built by interpolation.
const HEADING_INDENT: Record<number, string> = {
  2: "ps-3",
  3: "ps-6",
  4: "ps-9",
  5: "ps-12",
  6: "ps-16",
};

function TocList({ headings }: { headings: TocHeading[] }) {
  return (
    <ul className="space-y-2 text-start">
      {headings.map((heading) => (
        <li key={heading.id} className={HEADING_INDENT[heading.level]}>
          <a
            className="text-white/70 hover:text-accent-hover transition-colors block py-1 text-sm font-medium"
            href={`#${heading.id}`}
          >
            {heading.text}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function TableOfContents({
  headings,
  translations,
}: {
  headings: TocHeading[];
  translations: Awaited<
    ReturnType<typeof getTranslations<"PAGES.BLOG_POST.TABLE_OF_CONTENTS">>
  >;
}) {
  if (headings.length === 0) {
    return null;
  }

  return (
    <>
      {/* Below xl there's no rail, so collapse the TOC instead of pushing the article down */}
      <details className="group xl:hidden bg-dark-blue-two border border-blueGrey/10 rounded-xl">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 text-lg font-bold text-white [&::-webkit-details-marker]:hidden">
          {translations("TITLE")}
          <CaretDownIcon
            className="shrink-0 text-white/60 transition-transform duration-300 group-open:rotate-180"
            size={18}
            weight="bold"
          />
        </summary>
        <div className="px-5 pb-5">
          <TocList headings={headings} />
        </div>
      </details>

      <div className="hidden xl:block shrink-0 bg-dark-blue-two border border-blueGrey/10 rounded-xl p-6">
        <div className="text-xl font-bold mb-4 text-white">
          {translations("TITLE")}
        </div>
        <TocList headings={headings} />
      </div>
    </>
  );
}
