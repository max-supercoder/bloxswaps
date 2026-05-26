export type ValueSheetFaqItem = {
  question: string;
  paragraphs: string[];
  plainParagraphs: string[];
};

type TFn = (key: string) => string;

export const buildValueSheetFaqContent = (t: TFn): ValueSheetFaqItem[] => [
  {
    question: t("FAQ_ITEMS.ITEM_1.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_1.ANSWER")],
    plainParagraphs: [t("FAQ_ITEMS.ITEM_1.ANSWER")],
  },
  {
    question: t("FAQ_ITEMS.ITEM_2.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_2.ANSWER")],
    plainParagraphs: [t("FAQ_ITEMS.ITEM_2.ANSWER")],
  },
  {
    question: t("FAQ_ITEMS.ITEM_3.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_3.ANSWER")],
    plainParagraphs: [t("FAQ_ITEMS.ITEM_3.ANSWER")],
  },
  {
    question: t("FAQ_ITEMS.ITEM_4.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_4.ANSWER")],
    plainParagraphs: [t("FAQ_ITEMS.ITEM_4.ANSWER")],
  },
];
