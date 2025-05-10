import { Chip } from '@heroui/react';
import FrequentlyQuestions from '@web/src/components/home/faq';

export const FAQSection = () => {
  return (
    <section className="container mx-auto px-4 py-8 sm:py-12 md:py-16 lg:py-24" id="faq">
      <div className="text-center mb-8 sm:mb-12">
        <Chip className="mb-4 bg-[#EA384D]/10 text-[#EA384D]">FAQ</Chip>
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-4">
          Frequently Asked Questions
        </h2>
        <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto">
          Find answers to common questions about trading on BloxSwaps
        </p>
      </div>
      <FrequentlyQuestions />
    </section>
  );
};
