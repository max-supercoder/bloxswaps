"use client";

import type { PublicPageResponseDto } from "@bloxswaps/dto";
import { Accordion } from "@heroui/react";

// Mirrors ValueSheetFAQAccordion's chrome so a page reads identically whether its FAQs come from
// the CMS or from the i18n copy it shipped with.
export default function CmsFaqAccordion({
  items,
}: {
  items: PublicPageResponseDto["faqs"];
}) {
  return (
    <Accordion className="space-y-3 sm:space-y-4" hideSeparator>
      {items.map((item) => (
        <Accordion.Item
          key={item.id}
          id={item.id}
          className="rounded-lg border border-grey/20 bg-dark-blue-two"
        >
          <Accordion.Heading>
            <Accordion.Trigger
              aria-label={item.question}
              className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4"
            >
              <p className="text-base font-medium text-white/90 sm:text-lg md:text-xl">
                {item.question}
              </p>
              <Accordion.Indicator className="text-white/40" />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="px-4 pb-3 sm:px-6 sm:pb-4">
              <div className="space-y-3 pt-3 text-sm leading-relaxed text-zinc-300 sm:space-y-4 sm:pt-4 sm:text-base">
                {item.answer
                  .split("\n")
                  .filter(Boolean)
                  .map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
              </div>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}
