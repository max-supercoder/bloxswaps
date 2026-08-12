import {
  documentToReactComponents,
  type Options,
} from "@contentful/rich-text-react-renderer";
import {
  BLOCKS,
  type Block,
  type Document,
  INLINES,
  type Inline,
  MARKS,
  type Text,
} from "@contentful/rich-text-types";
import { cn } from "@heroui/react";
// Use SSR-compatible icon variant to avoid React context on the server
import { ArrowSquareOutIcon } from "@phosphor-icons/react/ssr";
import env from "@web/env.mts";
import Image from "next/image";
import Link from "next/link";
import type React from "react";
import type { ExtractedHeadings } from "../_utils/blog-renderer";
import type { BlogBodyLinks } from "../_utils/types";

interface RichTextProps {
  json: Document;
  links?: BlogBodyLinks;
  headingIds?: ExtractedHeadings["idByNode"];
}

function getAsset(id: string, links?: BlogBodyLinks) {
  return links?.assets.block.find((asset) => asset?.sys.id === id);
}

function getEntry(id: string, links?: BlogBodyLinks) {
  return links?.entries.block.find((entry) => entry?.sys.id === id);
}

function getInlineEntry(id: string, links?: BlogBodyLinks) {
  return links?.entries.inline.find((entry) => entry?.sys.id === id);
}

// CTAs are hoisted into the sidebar by getArticleCta, so a paragraph that only
// carried one would render as an empty gap.
function isCtaOnlyParagraph(node: Block | Inline, links?: BlogBodyLinks) {
  const isCta = (child: Block | Inline | Text) =>
    child.nodeType === INLINES.EMBEDDED_ENTRY &&
    getInlineEntry(child.data.target.sys.id, links)?.__typename === "Cta";

  return (
    node.content.some(isCta) &&
    node.content.every(
      (child) =>
        isCta(child) || (child.nodeType === "text" && !child.value.trim()),
    )
  );
}

const HEADING_CLASS = {
  h1: "mt-14 mb-5 text-3xl sm:text-4xl font-semibold leading-[1.1] tracking-[-0.02em] text-foreground",
  h2: "mt-12 mb-4 text-2xl sm:text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.01em] text-foreground",
  h3: "mt-10 mb-3 text-xl font-semibold leading-snug text-foreground",
  h4: "mt-8 mb-2 text-lg font-semibold text-foreground/95",
  h5: "mt-7 mb-2 text-base font-semibold text-foreground/90",
  h6: "mt-6 mb-2 text-sm font-semibold uppercase tracking-[0.06em] text-muted",
} as const;

const OL_MARKER_CLASS = {
  "1": "[&>li]:before:[content:counter(list-item)]",
  a: "[&>li]:before:[content:counter(list-item,lower-alpha)]",
  A: "[&>li]:before:[content:counter(list-item,upper-alpha)]",
  i: "[&>li]:before:[content:counter(list-item,lower-roman)]",
  I: "[&>li]:before:[content:counter(list-item,upper-roman)]",
} as const;

const OL_CLASS =
  "my-7 list-none space-y-4 ps-0 [&>li]:relative [&>li]:ps-10 [&>li]:before:absolute [&>li]:before:start-0 [&>li]:before:top-[0.2em] [&>li]:before:flex [&>li]:before:size-[26px] [&>li]:before:items-center [&>li]:before:justify-center [&>li]:before:rounded-lg [&>li]:before:bg-coral/15 [&>li]:before:text-sm [&>li]:before:font-semibold [&>li]:before:leading-none [&>li]:before:text-coral";

const LINK_CLASS =
  "text-coral underline decoration-coral/40 underline-offset-4 transition-colors hover:decoration-coral";

function anchoredHeading(
  Tag: keyof typeof HEADING_CLASS,
  headingIds?: ExtractedHeadings["idByNode"],
) {
  return (node: Block | Inline, children: React.ReactNode) => (
    <Tag
      // scroll-mt clears the fixed header plus the mobile contents bar
      className={cn("scroll-mt-28", HEADING_CLASS[Tag])}
      id={headingIds?.get(node)}
    >
      {children}
    </Tag>
  );
}

const defaultOptions = (
  links?: BlogBodyLinks,
  headingIds?: ExtractedHeadings["idByNode"],
): Options => ({
  renderMark: {
    [MARKS.BOLD]: (text) => (
      <strong className="font-semibold text-foreground">{text}</strong>
    ),
    [MARKS.ITALIC]: (text) => <em className="italic">{text}</em>,
    [MARKS.UNDERLINE]: (text) => (
      <u className="underline decoration-coral/50 underline-offset-4">{text}</u>
    ),
    [MARKS.CODE]: (text) => (
      <code className="rounded-md bg-surface-secondary px-1.5 py-0.5 font-mono text-[0.85em] text-coral">
        {text}
      </code>
    ),
  },
  renderNode: {
    [INLINES.EMBEDDED_ENTRY]: (node) => {
      const entry = getInlineEntry(node.data.target.sys.id, links);

      if (!entry) {
        console.warn(
          `Inline embedded entry not found: ${node.data.target.sys.id}`,
        );
        return null;
      }

      if (entry.__typename === "Cta") return null;

      console.warn(`Unknown inline embedded entry type: ${entry.__typename}`);
      return null;
    },
    [INLINES.HYPERLINK]: (node, children) => {
      const uri = node.data.uri;
      const isInternal =
        uri.startsWith("/") || uri.startsWith(env.NEXT_PUBLIC_SITE_DOMAIN);

      if (isInternal) {
        return (
          <Link className={LINK_CLASS} href={uri}>
            {children}
          </Link>
        );
      }

      return (
        <Link
          className={LINK_CLASS}
          href={uri}
          rel="noopener noreferrer"
          target="_blank"
        >
          {children}
          <ArrowSquareOutIcon
            className="ms-1 inline-block align-[-0.1em] opacity-70"
            size={14}
          />
        </Link>
      );
    },
    [BLOCKS.HEADING_1]: anchoredHeading("h1", headingIds),
    [BLOCKS.HEADING_2]: anchoredHeading("h2", headingIds),
    [BLOCKS.HEADING_3]: anchoredHeading("h3", headingIds),
    [BLOCKS.HEADING_4]: anchoredHeading("h4", headingIds),
    [BLOCKS.HEADING_5]: anchoredHeading("h5", headingIds),
    [BLOCKS.HEADING_6]: anchoredHeading("h6", headingIds),
    [BLOCKS.PARAGRAPH]: (node, children) =>
      isCtaOnlyParagraph(node, links) ? null : (
        <p className="my-6 text-lg leading-[1.7] text-foreground/75">
          {children}
        </p>
      ),
    [BLOCKS.UL_LIST]: (_node, children) => (
      <ul className="my-7 list-none space-y-4 ps-1 [&>li]:relative [&>li]:ps-6 [&>li]:before:absolute [&>li]:before:start-0 [&>li]:before:top-[0.62em] [&>li]:before:size-1.5 [&>li]:before:bg-[#E33C3C] [&>li]:before:content-['']">
        {children}
      </ul>
    ),
    [BLOCKS.OL_LIST]: (node, children) => {
      // Contentful lets an ordered-list node carry `start` and `type`
      const { start, type } = node.data as {
        start?: number;
        type?: "1" | "a" | "A" | "i" | "I";
      };

      return (
        <ol
          {...(start != null ? { start } : {})}
          {...(type != null ? { type } : {})}
          className={cn(OL_CLASS, OL_MARKER_CLASS[type ?? "1"])}
        >
          {children}
        </ol>
      );
    },
    [BLOCKS.LIST_ITEM]: (_node, children) => (
      <li className="text-lg leading-[1.7] text-foreground/75 [&>p]:my-0">
        {children}
      </li>
    ),
    [BLOCKS.QUOTE]: (_node, children) => (
      <blockquote className="my-7 rounded-xl border border-border bg-overlay px-5 py-4 text-foreground/85 [&>p]:my-2 [&>p]:text-lg">
        {children}
      </blockquote>
    ),
    [BLOCKS.HR]: () => <hr className="my-10 border-separator" />,
    [BLOCKS.EMBEDDED_ASSET]: (node) => {
      const asset = getAsset(node.data.target.sys.id, links);
      if (!asset?.url || !asset.width || !asset.height) return null;

      return (
        <figure className="my-8">
          <Image
            alt={asset.description || asset.title || ""}
            className="h-auto w-full rounded-xl border border-border"
            height={asset.height}
            sizes="(min-width: 1280px) 912px, (min-width: 768px) 720px, 100vw"
            src={asset.url}
            width={asset.width}
          />
          {asset.description && (
            <figcaption className="mt-3 text-center text-sm text-muted">
              {asset.description}
            </figcaption>
          )}
        </figure>
      );
    },
    [BLOCKS.TABLE]: (_node, children) => (
      <div className="my-8 w-full overflow-x-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-start text-sm">
          <tbody>{children}</tbody>
        </table>
      </div>
    ),
    [BLOCKS.TABLE_ROW]: (_node, children) => (
      <tr className="border-b border-separator last:border-b-0">{children}</tr>
    ),
    [BLOCKS.TABLE_CELL]: (_node, children) => (
      <td className="px-4 py-3 align-top text-foreground/75 [&>p]:my-0 [&>p]:text-sm">
        {children}
      </td>
    ),
    [BLOCKS.TABLE_HEADER_CELL]: (_node, children) => (
      <th className="bg-panel px-4 py-3 text-start text-xs font-semibold uppercase tracking-[0.04em] text-foreground [&>p]:my-0">
        {children}
      </th>
    ),
    [BLOCKS.EMBEDDED_ENTRY]: (node) => {
      const entry = getEntry(node.data.target.sys.id, links);

      if (!entry) {
        console.warn(`Embedded entry not found: ${node.data.target.sys.id}`);
        return null;
      }

      if (entry.__typename === "Cta") return null;

      console.warn(`Unknown embedded entry type: ${entry.__typename}`);
      return null;
    },
  },
});

export const ContentfulRichText: React.FC<RichTextProps> = ({
  json,
  links,
  headingIds,
}) => {
  if (!json) {
    return null;
  }

  return (
    <>{documentToReactComponents(json, defaultOptions(links, headingIds))}</>
  );
};
