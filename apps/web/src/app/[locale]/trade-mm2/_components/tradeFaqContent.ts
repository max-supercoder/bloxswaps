export type AnswerBlock =
  | { type: "paragraph"; text: string }
  | { type: "list"; style: "unordered" | "ordered"; items: string[] };

export type TradeFaqItem = {
  question: string;
  blocks: AnswerBlock[];
};

type Translator = (key: string) => string;

export const buildTradeFaqContent = (t: Translator): TradeFaqItem[] => [
  {
    question: t("FAQ_ITEMS.ITEM_1.QUESTION"),
    blocks: [
      {
        type: "paragraph",
        text: t("FAQ_ITEMS.ITEM_1.PARAGRAPH_1"),
      },
      {
        type: "paragraph",
        text: t("FAQ_ITEMS.ITEM_1.PARAGRAPH_2"),
      },
    ],
  },
  {
    question: t("FAQ_ITEMS.ITEM_2.QUESTION"),
    blocks: [
      {
        type: "paragraph",
        text: t("FAQ_ITEMS.ITEM_2.PARAGRAPH_1"),
      },
      {
        type: "list",
        style: "unordered",
        items: [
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
        type: "paragraph",
        text: t("FAQ_ITEMS.ITEM_2.PARAGRAPH_2"),
      },
    ],
  },
  {
    question: t("FAQ_ITEMS.ITEM_3.QUESTION"),
    blocks: [
      {
        type: "paragraph",
        text: t("FAQ_ITEMS.ITEM_3.PARAGRAPH_1"),
      },
      {
        type: "list",
        style: "ordered",
        items: [
          t("FAQ_ITEMS.ITEM_3.STEP_ITEMS.1"),
          t("FAQ_ITEMS.ITEM_3.STEP_ITEMS.2"),
          t("FAQ_ITEMS.ITEM_3.STEP_ITEMS.3"),
          t("FAQ_ITEMS.ITEM_3.STEP_ITEMS.4"),
          t("FAQ_ITEMS.ITEM_3.STEP_ITEMS.5"),
        ],
      },
      {
        type: "paragraph",
        text: t("FAQ_ITEMS.ITEM_3.PARAGRAPH_2"),
      },
    ],
  },
  {
    question: t("FAQ_ITEMS.ITEM_4.QUESTION"),
    blocks: [
      {
        type: "paragraph",
        text: t("FAQ_ITEMS.ITEM_4.PARAGRAPH_1"),
      },
      {
        type: "list",
        style: "unordered",
        items: [
          t("FAQ_ITEMS.ITEM_4.LIST_ITEMS.1"),
          t("FAQ_ITEMS.ITEM_4.LIST_ITEMS.2"),
          t("FAQ_ITEMS.ITEM_4.LIST_ITEMS.3"),
        ],
      },
      {
        type: "paragraph",
        text: t("FAQ_ITEMS.ITEM_4.PARAGRAPH_2"),
      },
    ],
  },
  {
    question: t("FAQ_ITEMS.ITEM_5.QUESTION"),
    blocks: [
      {
        type: "paragraph",
        text: t("FAQ_ITEMS.ITEM_5.PARAGRAPH_1"),
      },
      {
        type: "list",
        style: "unordered",
        items: [
          t("FAQ_ITEMS.ITEM_5.LIST_ITEMS.1"),
          t("FAQ_ITEMS.ITEM_5.LIST_ITEMS.2"),
          t("FAQ_ITEMS.ITEM_5.LIST_ITEMS.3"),
          t("FAQ_ITEMS.ITEM_5.LIST_ITEMS.4"),
          t("FAQ_ITEMS.ITEM_5.LIST_ITEMS.5"),
        ],
      },
      {
        type: "paragraph",
        text: t("FAQ_ITEMS.ITEM_5.PARAGRAPH_2"),
      },
    ],
  },
];

export const blocksToPlainText = (blocks: AnswerBlock[]): string =>
  blocks
    .map((block) => {
      if (block.type === "paragraph") {
        return block.text;
      }

      const joinedItems = block.items.join("; ");

      return block.style === "ordered" ? `Steps: ${joinedItems}` : joinedItems;
    })
    .join(" ");
