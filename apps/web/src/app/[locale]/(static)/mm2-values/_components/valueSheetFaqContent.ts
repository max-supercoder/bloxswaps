export type ValueSheetFaqItem = {
  question: string;
  paragraphs: string[];
  list?: string[];
};

export const buildValueSheetFaqContent = (
  t: (key: string) => string,
): ValueSheetFaqItem[] => [
  {
    question: t("FAQ_ITEMS.ITEM_1.QUESTION"),
    paragraphs: [
      t("FAQ_ITEMS.ITEM_1.PARAGRAPH_1"),
      t("FAQ_ITEMS.ITEM_1.PARAGRAPH_2"),
    ],
  },
  {
    question: t("FAQ_ITEMS.ITEM_2.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_2.PARAGRAPH_1")],
    list: [
      t("FAQ_ITEMS.ITEM_2.LIST_ITEMS.1"),
      t("FAQ_ITEMS.ITEM_2.LIST_ITEMS.2"),
      t("FAQ_ITEMS.ITEM_2.LIST_ITEMS.3"),
      t("FAQ_ITEMS.ITEM_2.LIST_ITEMS.4"),
      t("FAQ_ITEMS.ITEM_2.LIST_ITEMS.5"),
      t("FAQ_ITEMS.ITEM_2.LIST_ITEMS.6"),
      t("FAQ_ITEMS.ITEM_2.LIST_ITEMS.7"),
      t("FAQ_ITEMS.ITEM_2.LIST_ITEMS.8"),
    ],
  },
  {
    question: t("FAQ_ITEMS.ITEM_3.QUESTION"),
    paragraphs: [
      t("FAQ_ITEMS.ITEM_3.PARAGRAPH_1"),
      t("FAQ_ITEMS.ITEM_3.PARAGRAPH_2"),
      t("FAQ_ITEMS.ITEM_3.PARAGRAPH_3"),
    ],
  },
  {
    question: t("FAQ_ITEMS.ITEM_4.QUESTION"),
    paragraphs: [
      t("FAQ_ITEMS.ITEM_4.PARAGRAPH_1"),
      t("FAQ_ITEMS.ITEM_4.PARAGRAPH_2"),
    ],
  },
];
