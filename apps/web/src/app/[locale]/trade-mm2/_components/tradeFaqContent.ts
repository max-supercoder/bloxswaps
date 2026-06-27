export type TradeFaqItem = {
  question: string;
  paragraphs: string[];
};

type Translator = (key: string) => string;

export const buildTradeFaqContent = (t: Translator): TradeFaqItem[] => [
  {
    question: t("FAQ_ITEMS.ITEM_1.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_1.PARAGRAPH_1")],
  },
  {
    question: t("FAQ_ITEMS.ITEM_2.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_2.PARAGRAPH_1")],
  },
  {
    question: t("FAQ_ITEMS.ITEM_3.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_3.PARAGRAPH_1")],
  },
  {
    question: t("FAQ_ITEMS.ITEM_4.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_4.PARAGRAPH_1")],
  },
  {
    question: t("FAQ_ITEMS.ITEM_5.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_5.PARAGRAPH_1")],
  },
  {
    question: t("FAQ_ITEMS.ITEM_6.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_6.PARAGRAPH_1")],
  },
];

export const faqItemsToPlainText = (paragraphs: string[]): string =>
  paragraphs.join(" ");
