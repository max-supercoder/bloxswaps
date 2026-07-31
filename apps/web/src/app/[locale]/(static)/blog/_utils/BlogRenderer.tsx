import type { Options } from "@contentful/rich-text-react-renderer";
import {
  BLOCKS,
  type Block,
  type Document,
  type Inline,
  type Text,
} from "@contentful/rich-text-types";
import type { getTranslations } from "next-intl/server";

function extractHeadings(richTextJson: Document) {
  const headings: { id: string; text: string; level: number }[] = [];

  if (!richTextJson || !richTextJson.content) {
    return headings;
  }

  // Recursively process content nodes
  const processNode = (node: Block | Inline | Text, level = 0) => {
    // Check if node is a heading (h1-h6)
    if (
      String(node.nodeType).startsWith("heading-") &&
      "content" in node &&
      Array.isArray(node.content)
    ) {
      const headingLevel = parseInt(
        node.nodeType.toString().split("-")[1] || "0",
        10,
      );
      const text = node.content
        .map((child) => ("value" in child ? child.value : ""))
        .join("");
      // Create ID from heading text (slug-like format)
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");

      headings.push({ id, text, level: headingLevel });
    }

    // Process child nodes
    if (node.data && Array.isArray(node.data)) {
      node.data.forEach((childNode) => void processNode(childNode, level + 1));
    }
  };

  // Process all top-level nodes
  richTextJson.content.forEach((node) => void processNode(node));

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

// Helper function to check if locale is RTL
function isRTL(locale: string): boolean {
  // Common RTL languages
  const rtlLocales = ["ar", "he", "fa", "ur"];
  return rtlLocales.includes(locale);
}

// Table of Contents component
function TableOfContents({
  headings,
  locale,
  translations,
}: {
  headings: { id: string; text: string; level: number }[];
  locale: string;
  translations: Awaited<
    ReturnType<typeof getTranslations<"PAGES.BLOG_POST.TABLE_OF_CONTENTS">>
  >;
}) {
  if (headings.length === 0) {
    return null;
  }

  const rtl = isRTL(locale);

  // Function to get the proper padding class based on heading level and direction
  const getPaddingClass = (level: number) => {
    const padding =
      {
        1: 0,
        2: 3,
        3: 6,
        4: 9,
        5: 12,
        6: 16,
      }[level] || 0;

    return rtl ? `pr-${padding}` : `pl-${padding}`;
  };

  return (
    <div className="hidden lg:block bg-dark-blue-two border border-blueGrey/10 rounded-xl p-6 max-h-[calc(100vh-10rem)] overflow-y-auto">
      <div className="text-xl font-bold mb-4 text-white">
        {translations("TITLE")}
      </div>
      <ul className={`space-y-2 ${rtl ? "text-right" : "text-left"}`}>
        {headings.map((heading) => (
          <li key={heading.id} className={`${getPaddingClass(heading.level)}`}>
            <a
              className="text-white/70 hover:text-accent-hover transition-colors block py-1 text-sm font-medium"
              href={`#${heading.id}`}
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Custom renderer for headings that adds IDs for scrolling
const richTextOptions: {
  renderNode: Options["renderNode"];
} = {
  renderNode: {
    [BLOCKS.HEADING_1]: (node, children) => {
      const text = node.content
        .map((child) => ("value" in child ? child.value : ""))
        .join("");
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h1 className="scroll-mt-24" id={id}>
          {children}
        </h1>
      );
    },
    [BLOCKS.HEADING_2]: (node, children) => {
      const text =
        node.content
          ?.map((child) => ("value" in child ? child.value : ""))
          .join("") || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h2 className="scroll-mt-24" id={id}>
          {children}
        </h2>
      );
    },
    [BLOCKS.HEADING_3]: (node, children) => {
      const text =
        node.content
          ?.map((child) => ("value" in child ? child.value : ""))
          .join("") || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h3 className="scroll-mt-24" id={id}>
          {children}
        </h3>
      );
    },
    [BLOCKS.HEADING_4]: (node, children) => {
      const text =
        node.content
          ?.map((child) => ("value" in child ? child.value : ""))
          .join("") || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h4 className="scroll-mt-24" id={id}>
          {children}
        </h4>
      );
    },
    [BLOCKS.HEADING_5]: (node, children) => {
      const text =
        node.content
          ?.map((child) => ("value" in child ? child.value : ""))
          .join("") || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h5 className="scroll-mt-24" id={id}>
          {children}
        </h5>
      );
    },
    [BLOCKS.HEADING_6]: (node, children) => {
      const text =
        node.content
          ?.map((child) => ("value" in child ? child.value : ""))
          .join("") || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h6 className="scroll-mt-24" id={id}>
          {children}
        </h6>
      );
    },
  },
};

export {
  documentToPlainText,
  extractHeadings,
  isRTL,
  richTextOptions,
  TableOfContents,
};
