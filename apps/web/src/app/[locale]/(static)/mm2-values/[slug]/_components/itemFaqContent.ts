import { itemDisplayName } from "@bloxswaps/common";
import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { formatValue } from "@web/src/components/value-sheet/utils";

export type ItemFaqItem = {
  question: string;
  paragraphs: string[];
  plainParagraphs: string[];
};

type DemandKey = "NONE" | "LOW" | "MEDIUM" | "HIGH" | "VERY_HIGH";

type TFn = (key: string, params?: Record<string, string | number>) => string;

function demandLabelKey(demand?: number | null): DemandKey {
  if (typeof demand !== "number" || Number.isNaN(demand)) return "NONE";
  if (demand < 3) return "LOW";
  if (demand < 6) return "MEDIUM";
  if (demand < 8) return "HIGH";
  return "VERY_HIGH";
}

function rarityDisplay(item: ItemDetailsQuantityResponseDto): string {
  if (item.chroma) return "Chroma";
  if (!item.rarity) return "—";
  return (
    item.rarity.charAt(0).toUpperCase() + item.rarity.slice(1).toLowerCase()
  );
}

export function buildItemFaqContent(
  t: TFn,
  item: ItemDetailsQuantityResponseDto,
): ItemFaqItem[] {
  const name = itemDisplayName(item);
  const value = formatValue(item.currentPrices?.marketPrice);
  const rarity = rarityDisplay(item);
  const demandKey = demandLabelKey(item.currentPrices?.demand ?? null);

  const wrap = (text: string): ItemFaqItem["paragraphs"] => [text];

  return [
    {
      question: t("FAQ_ITEMS.ITEM_1.QUESTION", { name }),
      paragraphs: wrap(t("FAQ_ITEMS.ITEM_1.ANSWER", { name, value })),
      plainParagraphs: [t("FAQ_ITEMS.ITEM_1.ANSWER", { name, value })],
    },
    {
      question: t("FAQ_ITEMS.ITEM_2.QUESTION", { name }),
      paragraphs: wrap(t("FAQ_ITEMS.ITEM_2.ANSWER", { name, rarity })),
      plainParagraphs: [t("FAQ_ITEMS.ITEM_2.ANSWER", { name, rarity })],
    },
    {
      question: t("FAQ_ITEMS.ITEM_3.QUESTION", { name }),
      paragraphs: wrap(t(`FAQ_ITEMS.ITEM_3.ANSWER_${demandKey}`, { name })),
      plainParagraphs: [t(`FAQ_ITEMS.ITEM_3.ANSWER_${demandKey}`, { name })],
    },
    {
      question: t("FAQ_ITEMS.ITEM_4.QUESTION"),
      paragraphs: wrap(t("FAQ_ITEMS.ITEM_4.ANSWER")),
      plainParagraphs: [t("FAQ_ITEMS.ITEM_4.ANSWER")],
    },
    {
      question: t("FAQ_ITEMS.ITEM_5.QUESTION", { name }),
      paragraphs: wrap(t("FAQ_ITEMS.ITEM_5.ANSWER", { name })),
      plainParagraphs: [t("FAQ_ITEMS.ITEM_5.ANSWER", { name })],
    },
  ];
}
