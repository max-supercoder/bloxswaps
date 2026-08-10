import {
  BLOCKS,
  type Block,
  type Document,
  type Inline,
  type Text,
} from "@contentful/rich-text-types";

export interface ArticleHeading {
  id: string;
  text: string;
  level: number;
}

export interface ExtractedHeadings {
  headings: ArticleHeading[];
  idByNode: Map<Block | Inline, string>;
}

export type HeadingIdAllocator = (text: string) => string;

function createHeadingIdAllocator(reserved: string[]): HeadingIdAllocator {
  const used = new Set(reserved);

  return (text) => {
    // \p{L} keeps Cyrillic and Arabic headings from collapsing to an empty id.
    const base =
      text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, "")
        .trim()
        .replace(/\s+/g, "-") || "section";

    let id = base;
    for (let suffix = 2; used.has(id); suffix++) id = `${base}-${suffix}`;
    used.add(id);

    return id;
  };
}

function nodeText(node: Block | Inline): string {
  return (node.content ?? [])
    .map((child) => ("value" in child ? child.value : nodeText(child)))
    .join("");
}

function extractHeadings(
  richTextJson: Document,
  allocateId: HeadingIdAllocator,
): ExtractedHeadings {
  const headings: ArticleHeading[] = [];
  const idByNode = new Map<Block | Inline, string>();

  for (const node of richTextJson.content) {
    const nodeType = String(node.nodeType);
    if (!nodeType.startsWith("heading-") || !("content" in node)) continue;

    const level = Number.parseInt(nodeType.split("-")[1] || "0", 10);
    const text = nodeText(node);
    const id = allocateId(text);

    idByNode.set(node, id);
    headings.push({ id, text, level });
  }

  return { headings, idByNode };
}

// Flattens a rich text document to prose. Schema.org answers carry no markup,
// so only the text values survive — paragraphs and list items become newlines.
function documentToPlainText(richTextJson: Document): string {
  const collect = (node: Block | Inline | Text): string => {
    if ("value" in node) return node.value;
    if (!("content" in node) || !Array.isArray(node.content)) return "";

    const text = node.content.map(collect).join("");
    return node.nodeType === BLOCKS.PARAGRAPH ||
      node.nodeType === BLOCKS.LIST_ITEM
      ? `${text}\n`
      : text;
  };

  return richTextJson.content
    .map(collect)
    .join("")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

export { createHeadingIdAllocator, documentToPlainText, extractHeadings };
