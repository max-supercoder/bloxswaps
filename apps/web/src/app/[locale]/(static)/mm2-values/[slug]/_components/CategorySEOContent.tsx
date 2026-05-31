import { getMessages } from "next-intl/server";

type Section = { HEADING: string; PARAGRAPH: string };

type Props = {
  category: "rarity" | "type";
  slug: string;
};

export default async function CategorySEOContent({ category, slug }: Props) {
  const messages = await getMessages();
  const pageKey = category === "rarity" ? "RARITY_PAGE" : "TYPE_PAGE";
  const pageContent: Record<string, Section> | undefined =
    messages?.PAGES?.VALUE_SHEET?.[pageKey]?.BY_SLUG?.[slug]?.PAGE_CONTENT;

  if (!pageContent) return null;

  const sections = Object.entries(pageContent).sort(([a], [b]) =>
    a.localeCompare(b),
  );

  return (
    <section className="w-full bg-[#0F1219] px-9 sm:px-16 xl:px-56 2xl:px-72 py-16">
      <div className="mx-auto max-w-7xl font-rubik text-base leading-relaxed space-y-10">
        {sections.map(([key, section]) => (
          <div key={key} className="space-y-4">
            <h2 className="font-semibold text-white text-2xl">
              {section.HEADING}
            </h2>
            <p className="text-gray-400">{section.PARAGRAPH}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
