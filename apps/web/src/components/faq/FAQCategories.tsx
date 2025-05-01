'use client';

import { Accordion, AccordionItem, Button, Tab, Tabs } from '@heroui/react';
import { AnimatePresence, motion } from 'framer-motion';
import parse from 'html-react-parser';
import { BarChartHorizontal, HelpCircle, Package, RefreshCw, Search, Shield } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

// Define categories for our FAQ
const categories = [
  { key: 'general', label: 'General', icon: HelpCircle },
  { key: 'trading', label: 'Trading', icon: BarChartHorizontal },
  { key: 'security', label: 'Security', icon: Shield },
  { key: 'items', label: 'MM2 Items', icon: Package },
];

// Define type for a single FAQ item
interface FAQItem {
  question: string;
  answer: string;
  categoryKey: string; // Add category key for icon lookup
}

// Define props for FAQCategories
interface FAQCategoriesProps {
  searchTerm: string;
  setSearchTerm: (searchTerm: string) => void;
}

export const FAQCategories = ({ searchTerm, setSearchTerm }: FAQCategoriesProps) => {
  const t = useTranslations('FAQ');
  const [selectedCategory, setSelectedCategory] = useState('general');

  // Consolidate all FAQ items into a single array with category info
  const allFaqItems: FAQItem[] = useMemo(() => {
    const itemsByCategory = {
      general: [
        { question: t('Q1'), answer: t.raw('A1') },
        { question: t('Q4'), answer: t.raw('A4') },
      ],
      trading: [
        { question: t('Q2'), answer: t.raw('A2') },
        { question: t('Q3'), answer: t.raw('A3') },
        {
          question: 'What items can I trade on BloxSwaps?',
          answer:
            "BloxSwaps specializes in Murder Mystery 2 (MM2) items. You can trade a wide variety of MM2 items including Godlys, Chromas, Ancients, Vintages, and more. Our platform maintains a comprehensive inventory of rare and in-demand items, making it easy to find exactly what you're looking for.",
        },
      ],
      security: [
        {
          question: 'How does BloxSwaps ensure trade security?',
          answer:
            'BloxSwaps implements multiple layers of security to ensure safe trades. Our system uses secure authentication methods, transparent transaction processes, and real-time verification. Every trade is monitored to prevent fraud, and our trading system is designed to execute trades only when both parties fulfill their part of the agreement.',
        },
        {
          question: 'What happens if a trade fails?',
          answer:
            "In the rare event that a trade fails due to technical issues, BloxSwaps ensures you won't lose your items. Our system automatically returns items to their owners if a trade cannot be completed. Additionally, our customer support team is available to assist with any trade-related issues and will work quickly to resolve any problems.",
        },
      ],
      items: [
        {
          question: 'How are MM2 items valued on BloxSwaps?',
          answer:
            'BloxSwaps values MM2 items based on rarity, demand, and market trends. Our pricing system is regularly updated to reflect current market values, ensuring you always get fair trade offers. For special items like Godlys and Chromas, we consider additional factors such as age, limited availability, and collector demand.',
        },
        {
          question: 'Can I find limited edition MM2 items on BloxSwaps?',
          answer:
            'Yes! BloxSwaps often has limited edition and event-exclusive MM2 items available for trade. These include seasonal Godlys from Halloween and Christmas events, as well as other rare promotional items. Our inventory is constantly updated as new items become available or as users add their rare finds to the trading pool.',
        },
      ],
    };

    // Flatten the structure and add category key
    return Object.entries(itemsByCategory).flatMap(([categoryKey, items]) =>
      items.map((item) => ({ ...item, categoryKey }))
    );
  }, [t]);

  // Filter items based on search term
  const filteredFaqItems = useMemo(() => {
    if (!searchTerm) return []; // Return empty if no search term
    const lowerCaseSearchTerm = searchTerm.toLowerCase();
    return allFaqItems.filter(
      (item) =>
        item.question.toLowerCase().includes(lowerCaseSearchTerm) ||
        // Simple check on answer string; consider parsing HTML for more robust search
        item.answer.toLowerCase().includes(lowerCaseSearchTerm)
    );
  }, [searchTerm, allFaqItems]);

  // Animation variants
  const contentVariants = {
    hidden: {
      opacity: 0,
      y: 20,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.4,
        ease: 'easeOut',
      },
    },
    exit: {
      opacity: 0,
      y: -20,
      transition: {
        duration: 0.3,
        ease: 'easeIn',
      },
    },
  };

  // Custom accordion item style
  const accordionItemClass =
    'py-3 sm:py-4 px-4 sm:px-6 mb-3 sm:mb-4 bg-dark-blue-two rounded-lg border border-grey/20 relative overflow-hidden';
  const accordionTitleClass =
    'text-white/90 text-base sm:text-lg md:text-xl font-medium relative z-10';
  const accordionContentClass = 'faq-answer text-sm sm:text-base text-zinc-400 relative z-10';

  return (
    <section className="py-8 sm:py-10 md:py-12">
      <AnimatePresence mode="wait">
        {!searchTerm ? (
          <motion.div
            key="categories"
            animate="visible"
            exit="exit"
            initial="hidden"
            variants={contentVariants}
          >
            <div className="mb-6 sm:mb-8 md:mb-10">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-2 sm:mb-3 md:mb-4">
                All Questions
              </h2>
              <p className="text-sm sm:text-base text-zinc-400">
                Browse all frequently asked questions by category
              </p>
            </div>

            <div className="mb-6 sm:mb-8 md:mb-10">
              <Tabs
                classNames={{
                  tab: 'data-[selected=true]:text-accent data-[selected=true]:border-accent text-white text-sm sm:text-base',
                  tabContent: 'group-data-[selected=true]:text-gray-500',
                  tabList:
                    'bg-dark-blue-two p-0 rounded-xl overflow-hidden overflow-x-auto flex-nowrap',
                  cursor: 'bg-accent',
                  panel: 'py-4 sm:py-6',
                }}
                color="primary"
                selectedKey={selectedCategory}
                variant="underlined"
                onSelectionChange={(key) => setSelectedCategory(key as string)}
              >
                {categories.map((category) => (
                  <Tab
                    key={category.key}
                    title={<div className="flex items-center">{category.label}</div>}
                  >
                    <div className="mt-2">
                      <Accordion className="p-0" showDivider={false}>
                        {allFaqItems
                          .filter((item) => item.categoryKey === category.key)
                          .map((item, index) => (
                            <AccordionItem
                              key={`faq-${category.key}-${index}`}
                              aria-label={item.question}
                              className={accordionItemClass}
                              title={<p className={accordionTitleClass}>{item.question}</p>}
                            >
                              <div className={accordionContentClass}>{parse(item.answer)}</div>
                            </AccordionItem>
                          ))}
                      </Accordion>
                    </div>
                  </Tab>
                ))}
              </Tabs>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="search-results"
            animate="visible"
            exit="exit"
            initial="hidden"
            variants={contentVariants}
          >
            <div className="mb-6 sm:mb-8 md:mb-10">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-2 sm:mb-3 md:mb-4">
                <div className="flex items-center">
                  <Search className="mr-3 h-5 w-5 text-accent" />
                  Search Results
                </div>
              </h2>
              <p className="text-sm sm:text-base text-zinc-400">
                Found {filteredFaqItems.length} results for "{searchTerm}"
              </p>
            </div>
            {filteredFaqItems.length > 0 ? (
              <Accordion className="p-0" showDivider={false}>
                {filteredFaqItems.map((item, index) => (
                  <AccordionItem
                    key={`search-result-${index}`}
                    aria-label={item.question}
                    className={accordionItemClass}
                    title={<p className={accordionTitleClass}>{item.question}</p>}
                  >
                    <div className={accordionContentClass}>{parse(item.answer)}</div>
                  </AccordionItem>
                ))}
              </Accordion>
            ) : (
              <div className="text-center py-8 sm:py-10">
                <p className="text-zinc-400 text-sm sm:text-base mb-4">
                  No questions found matching your search.
                </p>
                <Button
                  className="text-accent bg-accent/10 hover:bg-accent/20"
                  color="primary"
                  startContent={<RefreshCw className="h-4 w-4" />}
                  variant="flat"
                  onPress={() => setSearchTerm('')}
                >
                  Clear Search
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contact Support section */}
      <div className="mt-10 sm:mt-12 md:mt-16 p-4 sm:p-6 bg-gradient-to-r from-[#EA384D]/80 to-[#D31027]/80 rounded-xl border border-accent/10 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-4 sm:gap-6">
          <div>
            <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-white mb-1 sm:mb-2 text-center md:text-left">
              Still have questions?
            </h3>
            <p className="text-sm sm:text-base text-zinc-200 text-center md:text-left">
              We're here to help. Contact our support team anytime.
            </p>
          </div>
          <Button
            className="w-full md:w-auto bg-accent hover:bg-accent/90 text-white"
            color="primary"
          >
            Contact Support
          </Button>
        </div>
      </div>
    </section>
  );
};
