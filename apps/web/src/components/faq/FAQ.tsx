'use client';

import { Accordion, AccordionItem } from '@nextui-org/react';
import { useTranslations } from 'next-intl';

export default function FAQ() {
  const t = useTranslations();
  const content = [
    {
      question: t('FAQ.Q1'),
      answer: t('FAQ.A1')
    },
    {
      question: t('FAQ.Q2'),
      answer: t('FAQ.A2')
    },
    {
      question: t('FAQ.Q3'),
      answer: t('FAQ.A3')
    },
    {
      question: t('FAQ.Q4'),
      answer: t('FAQ.A4')
    },
    {
      question: t('FAQ.Q5'),
      answer: t('FAQ.A5')
    },
  ];

  return (

    <div className='my-3'>
      {/* <div style={{ marginTop: '-100px', paddingTop: '100px' }} /> */}
      <Accordion className='p-0' isCompact={true} showDivider={false} defaultSelectedKeys={['0']}>
        {content.map((c, index) => (
          <AccordionItem
            key={index}
            className='py-2 px-6 mb-2 bg-white/5 rounded-lg border-1 border-white/5'
            aria-label={c.question}
            title={
              <p itemProp='name' className='text-white/90 text-xl font-medium'>
                {c.question}
              </p>
            }
          >
            <p
              itemProp='text'
              className='text-white/70 text-lg whitespace-pre-line'
            >
              {c.answer}
            </p>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
