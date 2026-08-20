"use client";

import { Accordion } from "@heroui/react";
import type { CSSProperties, ReactNode } from "react";

interface FAQDisclosureProps {
  answer: ReactNode;
  question: string;
  style?: CSSProperties;
  headingId?: string;
}

export function FAQDisclosure({
  answer,
  question,
  style,
  headingId,
}: FAQDisclosureProps) {
  return (
    <Accordion.Item className="rounded-lg border border-grey/20 bg-dark-blue-two">
      <Accordion.Heading className="scroll-mt-28" id={headingId}>
        <Accordion.Trigger
          aria-label={question}
          className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4"
        >
          <p
            className="text-base font-medium text-white/90 sm:text-lg md:text-xl"
            style={style}
          >
            {question}
          </p>
          <Accordion.Indicator className="shrink-0 text-white/40" />
        </Accordion.Trigger>
      </Accordion.Heading>
      <Accordion.Panel>
        <Accordion.Body className="px-4 pb-3 sm:px-6 sm:pb-4">
          <div
            className="faq-answer pt-4 text-sm text-zinc-400 sm:text-base"
            style={style}
          >
            {answer}
          </div>
        </Accordion.Body>
      </Accordion.Panel>
    </Accordion.Item>
  );
}
