'use client';

import { Accordion, AccordionItem } from '@nextui-org/react';
import { useTranslations } from 'next-intl';

export default function FAQ() {
  const t = useTranslations();
  const content = [
    {
      question: t('FAQ.Q1'),
      answer: t.rich('FAQ.A1'),
    },
    {
      question: t('FAQ.Q2'),
      answer: t.rich('FAQ.A2'),
    },
    {
      question: t('FAQ.Q3'),
      answer: t.rich('FAQ.A3'),
    },
    {
      question: t('FAQ.Q4'),
      answer: t.rich('FAQ.A4'),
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
            <p
              className="text-white/70 text-lg whitespace-pre-line"
              dangerouslySetInnerHTML={{ __html: t.raw(c.answer as any) }}
              itemProp="text"
            />
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
