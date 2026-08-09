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

// Shared by the contents rail and the rendered heading, so both must agree.
// \p{L} keeps Cyrillic and Arabic headings from collapsing to an empty id.
function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

function nodeText(node: Block | Inline): string {
  return (node.content ?? [])
    .map((child) => ("value" in child ? child.value : ""))
    .join("");
}

function extractHeadings(richTextJson: Document): ArticleHeading[] {
  if (!richTextJson?.content) return [];

  const headings: ArticleHeading[] = [];

  for (const node of richTextJson.content) {
    const nodeType = String(node.nodeType);
    if (!nodeType.startsWith("heading-") || !("content" in node)) continue;

    const level = Number.parseInt(nodeType.split("-")[1] || "0", 10);
    const text = nodeText(node);
    headings.push({ id: headingId(text), text, level });
  }

  return headings;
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

export { documentToPlainText, extractHeadings, headingId, nodeText };
