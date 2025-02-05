'use client';

import { Accordion, AccordionItem } from '@heroui/react';
import parse from 'html-react-parser';
import { useTranslations } from 'next-intl';

export default function FAQ() {
  const t = useTranslations('FAQ');
  const content = [
    {
      question: t('Q1'),
      answer: t.raw('A1'),
    },
    {
      question: t('Q2'),
      answer: t.raw('A2'),
    },
    {
      question: t('Q3'),
      answer: t.raw('A3'),
    },
    {
      question: t('Q4'),
      answer: t.raw('A4'),
    },
  ];

  return (
    <div className="my-3">
      {/* <div style={{ marginTop: '-100px', paddingTop: '100px' }} /> */}
      <Accordion className="p-0" showDivider={false}>
        {content.map((c, index) => (
          <AccordionItem
            key={`accordion-item-${index}`}
            aria-label={c.question}
            className="py-2 px-6 mb-2 bg-white/5 rounded-lg border-1 border-white/5"
            title={
              <p className="text-white/90 text-xl font-medium" itemProp="name">
                {c.question}
              </p>
            }
          >
            <div className="faq-answer text-white/70 text-lg">{parse(c.answer)}</div>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
