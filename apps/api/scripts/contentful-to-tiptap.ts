import type { TiptapNode } from "../src/modules/content/tiptap";

// Contentful rich-text node types we translate. Anything outside this map is reported by the
// migration rather than silently dropped, so an unhandled block shows up as a warning, not a gap.
const BLOCK_MAP: Record<string, string> = {
  paragraph: "paragraph",
  "unordered-list": "bulletList",
  "ordered-list": "orderedList",
  "list-item": "listItem",
  blockquote: "blockquote",
  hr: "horizontalRule",
  table: "table",
  "table-row": "tableRow",
  "table-cell": "tableCell",
  "table-header-cell": "tableHeader",
};

const MARK_MAP: Record<string, string> = {
  bold: "bold",
  italic: "italic",
  underline: "underline",
  code: "code",
};

const HEADING_PATTERN = /^heading-([1-6])$/;

export interface ContentfulNode {
  nodeType: string;
  value?: string;
  data?: {
    uri?: string;
    target?: { sys?: { id?: string } };
  };
  marks?: { type: string }[];
  content?: ContentfulNode[];
}

export interface ContentfulAsset {
  sys: { id: string };
  url: string;
  title?: string | null;
  description?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface ContentfulEmbeddedEntry {
  sys: { id: string };
  __typename?: string;
  url?: string | null;
  content?: { json: ContentfulNode } | null;
}

export interface RichTextLinks {
  assets: Map<string, ContentfulAsset>;
  entries: Map<string, ContentfulEmbeddedEntry>;
}

export interface ConversionReport {
  unhandledNodeTypes: Map<string, number>;
  missingAssets: number;
  missingEntries: number;
  embeddedEntries: number;
}

export const createConversionReport = (): ConversionReport => ({
  unhandledNodeTypes: new Map(),
  missingAssets: 0,
  missingEntries: 0,
  embeddedEntries: 0,
});

// Flattens a rich-text subtree to its text, used for a CTA's label where Tiptap has no CTA node.
const toPlainText = (node: ContentfulNode): string => {
  if (node.nodeType === "text") return node.value ?? "";
  return (node.content ?? []).map(toPlainText).join("");
};

const convertText = (node: ContentfulNode): TiptapNode | null => {
  const text = node.value ?? "";
  if (!text) return null;

  const marks = (node.marks ?? [])
    .map((mark) => MARK_MAP[mark.type])
    .filter(Boolean)
    .map((type) => ({ type }));

  return marks.length ? { type: "text", text, marks } : { type: "text", text };
};

// Contentful nests link text inside the hyperlink node; Tiptap carries the href as a mark on each
// text node instead, so the link is pushed down onto the children.
const convertHyperlink = (
  node: ContentfulNode,
  href: string,
  links: RichTextLinks,
  report: ConversionReport,
): TiptapNode[] => {
  const children = convertChildren(node, links, report);
  const linkMark = { type: "link", attrs: { href } };

  for (const child of children) {
    if (child.type !== "text") continue;
    child.marks = [...((child.marks as { type: string }[]) ?? []), linkMark];
  }

  return children;
};

const convertAsset = (
  node: ContentfulNode,
  links: RichTextLinks,
  report: ConversionReport,
): TiptapNode | null => {
  const id = node.data?.target?.sys?.id;
  const asset = id ? links.assets.get(id) : undefined;

  if (!asset) {
    report.missingAssets++;
    return null;
  }

  return {
    type: "image",
    attrs: {
      src: asset.url,
      alt: asset.description || asset.title || "",
      title: asset.title || null,
      // Carried through so next/image can reserve layout space without a second fetch.
      width: asset.width ?? null,
      height: asset.height ?? null,
    },
  };
};

// A CTA has no Tiptap equivalent, so it lands as a paragraph holding a single link. The URL and
// label both survive, which is what the rendered page needs; the button styling does not.
const convertEmbeddedEntry = (
  node: ContentfulNode,
  links: RichTextLinks,
  report: ConversionReport,
): TiptapNode | null => {
  const id = node.data?.target?.sys?.id;
  const entry = id ? links.entries.get(id) : undefined;

  if (!entry) {
    report.missingEntries++;
    return null;
  }

  report.embeddedEntries++;

  const label = entry.content?.json ? toPlainText(entry.content.json) : "";
  const href = entry.url ?? "";

  if (!href && !label) return null;

  return {
    type: "paragraph",
    content: [
      {
        type: "text",
        text: label || href,
        marks: href ? [{ type: "link", attrs: { href } }] : undefined,
      },
    ],
  };
};

function convertChildren(
  node: ContentfulNode,
  links: RichTextLinks,
  report: ConversionReport,
): TiptapNode[] {
  return (node.content ?? []).flatMap((child) =>
    convertNode(child, links, report),
  );
}

function convertNode(
  node: ContentfulNode,
  links: RichTextLinks,
  report: ConversionReport,
): TiptapNode[] {
  if (node.nodeType === "text") {
    const text = convertText(node);
    return text ? [text] : [];
  }

  if (node.nodeType === "hyperlink")
    return convertHyperlink(node, node.data?.uri ?? "", links, report);

  // Entry and asset hyperlinks point at Contentful records that do not exist after the cutover, so
  // they keep their text and lose the href rather than linking somewhere broken.
  if (
    node.nodeType === "entry-hyperlink" ||
    node.nodeType === "asset-hyperlink"
  )
    return convertChildren(node, links, report);

  if (node.nodeType === "embedded-asset-block") {
    const image = convertAsset(node, links, report);
    return image ? [image] : [];
  }

  if (
    node.nodeType === "embedded-entry-block" ||
    node.nodeType === "embedded-entry-inline"
  ) {
    const entry = convertEmbeddedEntry(node, links, report);
    return entry ? [entry] : [];
  }

  const heading = HEADING_PATTERN.exec(node.nodeType);
  if (heading)
    return [
      {
        type: "heading",
        attrs: { level: Number(heading[1]) },
        content: convertChildren(node, links, report),
      },
    ];

  const mapped = BLOCK_MAP[node.nodeType];
  if (!mapped) {
    report.unhandledNodeTypes.set(
      node.nodeType,
      (report.unhandledNodeTypes.get(node.nodeType) ?? 0) + 1,
    );
    return convertChildren(node, links, report);
  }

  if (mapped === "horizontalRule") return [{ type: "horizontalRule" }];

  return [{ type: mapped, content: convertChildren(node, links, report) }];
}

/**
 * Converts a Contentful rich-text document into the Tiptap document the CMS stores on
 * PostTranslation.body. Empty paragraphs are preserved — they are meaningful spacing in the
 * original articles — but a document that converts to nothing yields a single empty paragraph so
 * the editor always opens on a valid doc.
 */
export function contentfulToTiptap(
  document: ContentfulNode,
  links: RichTextLinks,
  report: ConversionReport,
): TiptapNode {
  const content = convertChildren(document, links, report);

  return {
    type: "doc",
    content: content.length ? content : [{ type: "paragraph" }],
  };
}
