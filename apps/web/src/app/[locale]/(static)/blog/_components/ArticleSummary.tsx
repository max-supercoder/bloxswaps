import { Accordion } from "@heroui/react";

interface ArticleSummaryProps {
  headingId: string;
  label: string;
  text: string;
}

export function ArticleSummary({
  headingId,
  label,
  text,
}: ArticleSummaryProps) {
  return (
    <Accordion className="mt-9" defaultExpandedKeys={["summary"]} hideSeparator>
      <Accordion.Item
        className="relative rounded-xl border border-white/8 bg-[#131521]"
        id="summary"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-4 start-5 w-0.75 rounded-full bg-accent sm:inset-y-5 sm:start-6"
        />

        <Accordion.Heading className="scroll-mt-28" id={headingId} level={2}>
          <Accordion.Trigger className="flex w-full items-center justify-between gap-3 py-4 pe-5 ps-10 text-start text-xs font-semibold uppercase tracking-[0.12em] text-accent sm:pointer-events-none sm:py-5 sm:pe-6 sm:ps-11">
            {label}
            <Accordion.Indicator className="shrink-0 text-muted sm:hidden" />
          </Accordion.Trigger>
        </Accordion.Heading>

        <Accordion.Panel>
          <Accordion.Body className="pb-4 pe-5 ps-10 text-[0.9375rem] leading-[1.75] text-foreground/75 sm:pb-5 sm:pe-6 sm:ps-11 sm:text-base">
            {text}
          </Accordion.Body>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}
