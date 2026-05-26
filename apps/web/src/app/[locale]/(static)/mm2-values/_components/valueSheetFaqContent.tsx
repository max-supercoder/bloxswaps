import { Link } from "@web/src/i18n/navigation";
import type { ReactNode } from "react";

export type ValueSheetFaqItem = {
  question: string;
  paragraphs: ReactNode[];
  plainParagraphs: string[];
  list?: ReactNode[];
  plainList?: string[];
};

type TFn = {
  (key: string): string;
  raw: (key: string) => string;
  rich: (
    key: string,
    values?: Record<string, (chunks: ReactNode) => ReactNode>,
  ) => ReactNode;
};

const stripRichTags = (s: string) => s.replace(/<\/?[a-z][a-z0-9]*>/gi, "");

const boldTags = { b: (chunks: ReactNode) => <strong>{chunks}</strong> };

export const buildValueSheetFaqContent = (t: TFn): ValueSheetFaqItem[] => [
  {
    question: t("FAQ_ITEMS.ITEM_1.QUESTION"),
    paragraphs: [
      t("FAQ_ITEMS.ITEM_1.PARAGRAPH_1"),
      t("FAQ_ITEMS.ITEM_1.PARAGRAPH_2"),
    ],
    plainParagraphs: [
      t("FAQ_ITEMS.ITEM_1.PARAGRAPH_1"),
      t("FAQ_ITEMS.ITEM_1.PARAGRAPH_2"),
    ],
  },
  {
    question: t("FAQ_ITEMS.ITEM_2.QUESTION"),
    paragraphs: [t("FAQ_ITEMS.ITEM_2.PARAGRAPH_1")],
    plainParagraphs: [t("FAQ_ITEMS.ITEM_2.PARAGRAPH_1")],
    list: [
      t.rich("FAQ_ITEMS.ITEM_2.LIST_ITEMS.1", boldTags),
      t.rich("FAQ_ITEMS.ITEM_2.LIST_ITEMS.2", boldTags),
      t.rich("FAQ_ITEMS.ITEM_2.LIST_ITEMS.3", boldTags),
      t.rich("FAQ_ITEMS.ITEM_2.LIST_ITEMS.4", boldTags),
      t.rich("FAQ_ITEMS.ITEM_2.LIST_ITEMS.5", boldTags),
      t.rich("FAQ_ITEMS.ITEM_2.LIST_ITEMS.6", boldTags),
      t.rich("FAQ_ITEMS.ITEM_2.LIST_ITEMS.7", boldTags),
      t.rich("FAQ_ITEMS.ITEM_2.LIST_ITEMS.8", boldTags),
    ],
    plainList: [
      stripRichTags(t.raw("FAQ_ITEMS.ITEM_2.LIST_ITEMS.1")),
      stripRichTags(t.raw("FAQ_ITEMS.ITEM_2.LIST_ITEMS.2")),
      stripRichTags(t.raw("FAQ_ITEMS.ITEM_2.LIST_ITEMS.3")),
      stripRichTags(t.raw("FAQ_ITEMS.ITEM_2.LIST_ITEMS.4")),
      stripRichTags(t.raw("FAQ_ITEMS.ITEM_2.LIST_ITEMS.5")),
      stripRichTags(t.raw("FAQ_ITEMS.ITEM_2.LIST_ITEMS.6")),
      stripRichTags(t.raw("FAQ_ITEMS.ITEM_2.LIST_ITEMS.7")),
      stripRichTags(t.raw("FAQ_ITEMS.ITEM_2.LIST_ITEMS.8")),
    ],
  },
  {
    question: t("FAQ_ITEMS.ITEM_3.QUESTION"),
    paragraphs: [
      t("FAQ_ITEMS.ITEM_3.PARAGRAPH_1"),
      t("FAQ_ITEMS.ITEM_3.PARAGRAPH_2"),
      t("FAQ_ITEMS.ITEM_3.PARAGRAPH_3"),
    ],
    plainParagraphs: [
      t("FAQ_ITEMS.ITEM_3.PARAGRAPH_1"),
      t("FAQ_ITEMS.ITEM_3.PARAGRAPH_2"),
      t("FAQ_ITEMS.ITEM_3.PARAGRAPH_3"),
    ],
  },
  {
    question: t("FAQ_ITEMS.ITEM_4.QUESTION"),
    paragraphs: [
      t("FAQ_ITEMS.ITEM_4.PARAGRAPH_1"),
      t.rich("FAQ_ITEMS.ITEM_4.PARAGRAPH_2", {
        link: (chunks) => (
          <Link
            href="/mm2-trade-checker"
            className="font-bold underline text-accent"
            target="_blank"
          >
            {chunks}
          </Link>
        ),
      }),
    ],
    plainParagraphs: [
      t("FAQ_ITEMS.ITEM_4.PARAGRAPH_1"),
      stripRichTags(t.raw("FAQ_ITEMS.ITEM_4.PARAGRAPH_2")),
    ],
  },
];
