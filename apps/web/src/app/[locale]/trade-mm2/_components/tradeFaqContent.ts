export type AnswerBlock =
  | { type: "paragraph"; text: string }
  | { type: "list"; style: "unordered" | "ordered"; items: string[] };

export type TradeFaqItem = {
  question: string;
  blocks: AnswerBlock[];
};

export const TRADE_FAQ_CONTENT: TradeFaqItem[] = [
  {
    question: "What is the rarest item in MM2?",
    blocks: [
      {
        type: "paragraph",
        text: "The rarest item in MM2 is Nik's Scythe, an Ancient rarity knife reserved for the game's creator, Nikilis, and a handful of trusted users. It has never been obtainable from crates, events, or crafting.",
      },
      {
        type: "paragraph",
        text: "Because only a few copies exist, it appears on trading sites like BloxSwaps only when an owner chooses to trade it, so availability is unpredictable.",
      },
    ],
  },
  {
    question: "What are MM2 item rarities?",
    blocks: [
      {
        type: "paragraph",
        text: "MM2 items are sorted into eight rarity tiers that dictate how hard they are to find and how much they trade for.",
      },
      {
        type: "list",
        style: "unordered",
        items: [
          "Common",
          "Uncommon",
          "Rare",
          "Legendary",
          "Godly",
          "Ancient",
          "Vintage",
          "Unique",
        ],
      },
      {
        type: "paragraph",
        text: "Common items are plentiful and low value. Godly and Ancient items are the standard top rarities, while Unique covers one-off developer gifts.",
      },
    ],
  },
  {
    question: "How to Trade in MM2?",
    blocks: [
      {
        type: "paragraph",
        text: "You must reach level 10 before the trade button unlocks. Once you can trade, follow these steps:",
      },
      {
        type: "list",
        style: "ordered",
        items: [
          "Launch Roblox and join any MM2 server.",
          "Open the player list (top right) and click the user you want to trade with.",
          "Choose 'Trade' and wait for them to accept.",
          "Add up to four items to the window and review their offer.",
          "Click 'Accept' after the countdown if the trade looks fair.",
        ],
      },
      {
        type: "paragraph",
        text: "MM2 caps trades at four items, so bigger swaps require multiple trade windows or an automated service like BloxSwaps.",
      },
    ],
  },
  {
    question: "What are the most common Murder Mystery 2 scams to look out for?",
    blocks: [
      {
        type: "paragraph",
        text: "Stay alert for scams that exploit rushed trades or misinformation.",
      },
      {
        type: "list",
        style: "unordered",
        items: [
          "Fake value lists (sharking) that convince you your item is worth less than it is.",
          "Last-second item switching just before the accept timer finishes.",
          "Phishing links or 'duplication' software that steal your Roblox cookie.",
        ],
      },
      {
        type: "paragraph",
        text: "Use trusted platforms and double-check every offer to avoid these traps.",
      },
    ],
  },
  {
    question: "How to get Godlys in Murder Mystery 2 (MM2)?",
    blocks: [
      {
        type: "paragraph",
        text: "Godly items are rare, so most players combine several methods to obtain them:",
      },
      {
        type: "list",
        style: "unordered",
        items: [
          "Unboxing specific weapon crates, though odds are below 1%.",
          "Crafting recipes that consume salvageable materials.",
          "Holiday or limited-time events that drop exclusive Godlys.",
          "Player trading to target a specific item you want.",
          "Trading through BloxSwaps to upgrade unwanted items into a Godly instantly.",
        ],
      },
      {
        type: "paragraph",
        text: "Mix these approaches to grow your collection efficiently.",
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
