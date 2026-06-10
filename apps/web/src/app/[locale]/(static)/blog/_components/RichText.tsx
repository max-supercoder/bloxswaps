import {
  documentToReactComponents,
  type Options,
} from "@contentful/rich-text-react-renderer";
import {
  BLOCKS,
  type Document,
  INLINES,
  MARKS,
} from "@contentful/rich-text-types";
// Use SSR-compatible icon variant to avoid React context on the server
import { LinkSimpleIcon } from "@phosphor-icons/react/ssr";
import env from "@web/env.mts";
import Image from "next/image";
import { default as Link, default as NextLink } from "next/link";
import type React from "react";
import { CtaButton } from "./CtaButton";

// Define a type for your asset links if you have specific fields you rely on
interface AssetLink {
  sys: { id: string };
  url?: string;
  title?: string;
  width?: number;
  height?: number;
  description?: string;
}

// Define a type for your entry links if you have specific fields you rely on
interface EntryLink {
  sys: { id: string };
  __typename?: string;
  url?: string;
  content?: {
    json: Document;
  };
}

interface RichTextProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json: Document; // The JSON output from Contentful Rich Text field
  links?: {
    assets?: {
      block?: AssetLink[];
      // inline?: AssetLink[]; // If you use inline assets
    };
    entries?: {
      block?: EntryLink[]; // Replace unknown with your EntryLink type or a union of types
      inline?: EntryLink[];
    };
  };
  options?: Partial<Options>;
}

function getAsset(
  id: string,
  links?: RichTextProps["links"],
): AssetLink | undefined {
  return links?.assets?.block?.find((asset) => asset.sys.id === id);
}

function getEntry(
  id: string,
  links?: RichTextProps["links"],
): EntryLink | undefined {
  return links?.entries?.block?.find((entry) => entry.sys.id === id);
}

function getInlineEntry(
  id: string,
  links?: RichTextProps["links"],
): EntryLink | undefined {
  return links?.entries?.inline?.find((entry) => entry.sys.id === id);
}

const defaultOptions = (links?: RichTextProps["links"]): Options => ({
  renderMark: {
    [MARKS.BOLD]: (text) => (
      <strong className="font-bold text-white">{text}</strong>
    ),
    [MARKS.ITALIC]: (text) => <em className="italic text-white/90">{text}</em>,
    [MARKS.UNDERLINE]: (text) => (
      <u className="underline text-white/90 decoration-accent/50">{text}</u>
    ),
    [MARKS.CODE]: (text) => (
      <code className="bg-blueGrey/30 text-accent-hover p-1.5 rounded text-sm font-mono">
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

      // Render CTA entries inline (no block wrapper — sits inside a paragraph)
      if (entry.__typename === "Cta") {
        return (
          <CtaButton url={entry.url || "#"} content={entry.content} inline />
        );
      }

      console.warn(`Unknown inline embedded entry type: ${entry.__typename}`);
      return null;
    },
    [INLINES.HYPERLINK]: (node, children) => {
      const uri = node.data.uri;
      const isInternal =
        uri.startsWith("/") || uri.startsWith(env.NEXT_PUBLIC_SITE_DOMAIN);
      if (isInternal) {
        return (
          <Link
            className="text-accent-hover hover:text-accent-hover transition-colors duration-200 font-medium hover:underline"
            href={uri}
            rel="dofollow"
          >
            {children}{" "}
            <LinkSimpleIcon className="w-4 h-4 inline-block" weight="duotone" />
          </Link>
        );
      }
      return (
        <NextLink
          className="text-accent-hover hover:text-accent-hover transition-colors duration-200 font-medium hover:underline"
          href={uri}
          rel="noopener noreferrer"
          target="_blank"
        >
          {children} <LinkSimpleIcon className="w-4 h-4 inline-block" />
        </NextLink>
      );
    },
    [BLOCKS.HEADING_1]: (_node, children) => (
      <h1 className="text-4xl font-bold my-6 text-white/95 leading-tight">
        {children}
      </h1>
    ),
    [BLOCKS.HEADING_2]: (_node, children) => (
      <h2 className="text-3xl font-bold my-5 text-white/95 leading-tight">
        {children}
      </h2>
    ),
    [BLOCKS.HEADING_3]: (_node, children) => (
      <h3 className="text-2xl font-bold my-4 text-white/90 leading-tight">
        {children}
      </h3>
    ),
    [BLOCKS.HEADING_4]: (_node, children) => (
      <h4 className="text-xl font-bold my-3 text-white/90 leading-tight">
        {children}
      </h4>
    ),
    [BLOCKS.HEADING_5]: (_node, children) => (
      <h5 className="text-lg font-bold my-2 text-white/85 leading-tight">
        {children}
      </h5>
    ),
    [BLOCKS.HEADING_6]: (_node, children) => (
      <h6 className="text-base font-bold my-2 text-white/85 leading-tight">
        {children}
      </h6>
    ),
    [BLOCKS.PARAGRAPH]: (_node, children) => (
      <p className="my-4 leading-relaxed text-white/80">{children}</p>
    ),
    [BLOCKS.UL_LIST]: (_node, children) => (
      <ul className="list-disc list-inside my-4 pl-4 text-white/80">
        {children}
      </ul>
    ),
    [BLOCKS.OL_LIST]: (node, children) => {
      // Contentful lets you set `start` and `type` on an ordered-list node
      const { start, type } = node.data as {
        start?: number;
        type?: "1" | "a" | "A" | "i" | "I";
      };

      // pick the right Tailwind list-style-type class
      const listStyleClass = (() => {
        switch (type) {
          case "a":
            return "list-[lower-alpha]";
          case "A":
            return "list-[upper-alpha]";
          case "i":
            return "list-[lower-roman]";
          case "I":
            return "list-[upper-roman]";
          default:
            return "list-decimal";
        }
      })();

      return (
        <ol
          // only add the attributes if they exist
          {...(start != null ? { start } : {})}
          {...(type != null ? { type } : {})}
          className={`${listStyleClass} list-inside my-4 pl-4 text-white/80`}
        >
          {children}
        </ol>
      );
    },
    [BLOCKS.LIST_ITEM]: (_node, children) => (
      <li className="list-item my-2 [&>p]:inline [&>p]:m-0">{children}</li>
    ),
    [BLOCKS.QUOTE]: (_node, children) => (
      <blockquote className="border-l-4 border-accent/70 pl-4 my-6 py-2 bg-blueGrey/10 italic text-white/75 rounded-r">
        {children}
      </blockquote>
    ),
    [BLOCKS.HR]: () => <hr className="my-8 border-blueGrey/40" />,
    [BLOCKS.EMBEDDED_ASSET]: (node) => {
      const asset = getAsset(node.data.target.sys.id, links);
      if (asset?.url && asset.width && asset.height) {
        return (
          <div className="my-6 overflow-hidden rounded-lg shadow-lg bg-dark-blue-two p-1">
            <div className="relative overflow-hidden rounded-lg">
              <Image
                alt={asset.title || asset.description || "Embedded asset"}
                className="max-w-full h-auto hover:scale-105 transition-transform duration-500"
                height={asset.height}
                src={asset.url}
                width={asset.width}
              />
            </div>
          </div>
        );
      }
      return null;
    },
    [BLOCKS.TABLE]: (_node, children) => {
      return (
        <div className="my-6 w-full overflow-x-auto">
          <table className="w-full border-collapse bg-dark-blue-two/50 rounded-lg overflow-hidden">
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    },
    [BLOCKS.TABLE_ROW]: (_node, children) => (
      <tr className="border-b border-blueGrey/30">{children}</tr>
    ),
    [BLOCKS.TABLE_CELL]: (_node, children) => (
      <td className="p-3 border-r border-blueGrey/30 text-white/80">
        {children}
      </td>
    ),
    [BLOCKS.TABLE_HEADER_CELL]: (_node, children) => (
      <th className="p-3 border-r border-blueGrey/30 font-bold text-white bg-blueGrey/20">
        {children}
      </th>
    ),
    // Example for embedded entries - you'll need to customize this based on your content models
    [BLOCKS.EMBEDDED_ENTRY]: (node) => {
      const entry = getEntry(node.data.target.sys.id, links);

      if (!entry) {
        console.warn(`Embedded entry not found: ${node.data.target.sys.id}`);
        return null;
      }

      // Render CTA entries
      if (entry.__typename === "Cta") {
        return <CtaButton url={entry.url || "#"} content={entry.content} />;
      }

      // Log unknown entry types for debugging
      console.warn(`Unknown embedded entry type: ${entry.__typename}`);
      return null;
    },
  },
});

export const ContentfulRichText: React.FC<RichTextProps> = ({
  json,
  links,
  options,
}) => {
  if (!json) {
    return null;
  }

  // Merge default options with custom options
  const mergedOptions = options
    ? {
        ...defaultOptions(links),
        ...options,
        renderNode: {
          ...defaultOptions(links).renderNode,
          ...(options.renderNode || {}),
        },
        renderMark: {
          ...defaultOptions(links).renderMark,
          ...(options.renderMark || {}),
        },
      }
    : defaultOptions(links);

  return <>{documentToReactComponents(json, mergedOptions)}</>;
};
