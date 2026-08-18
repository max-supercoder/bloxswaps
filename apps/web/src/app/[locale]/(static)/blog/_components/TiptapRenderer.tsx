import {
  DEFAULT_IMAGE_ALIGNMENT,
  DEFAULT_IMAGE_SIZE,
  type ImageAlignment,
  type ImageSize,
  safeImageUrl,
  safeLinkUrl,
} from "@bloxswaps/common";
import type { TiptapNode } from "@bloxswaps/dto";
import { LinkSimpleIcon } from "@phosphor-icons/react/ssr";
import env from "@web/env.mts";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

// The document contract lives in the DTO package so the payload and this renderer cannot drift.
export type { TiptapMark, TiptapNode } from "@bloxswaps/dto";

// Fallback layout box for images migrated before dimensions were recorded. The real image is
// still served at its natural size — this only reserves space, and `h-auto` corrects the ratio.
const FALLBACK_IMAGE_WIDTH = 1200;
const FALLBACK_IMAGE_HEIGHT = 675;

const HEADING_CLASSES: Record<number, string> = {
  1: "text-4xl font-bold my-6 text-white/95 leading-tight",
  2: "text-3xl font-bold my-5 text-white/95 leading-tight",
  3: "text-2xl font-bold my-4 text-white/90 leading-tight",
  4: "text-xl font-bold my-3 text-white/90 leading-tight",
  5: "text-lg font-bold my-2 text-white/85 leading-tight",
  6: "text-base font-bold my-2 text-white/85 leading-tight",
};

// Written out rather than interpolated — Tailwind only ships classes it can see in the source.
const IMAGE_WIDTH_CLASSES: Record<string, string> = {
  small: "w-[42%]",
  medium: "w-[68%]",
  full: "w-full",
};

const IMAGE_ALIGN_CLASSES: Record<string, string> = {
  left: "items-start",
  center: "items-center",
  right: "items-end",
};

const IMAGE_CAPTION_CLASSES: Record<string, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

const ORDERED_LIST_CLASSES: Record<string, string> = {
  a: "list-[lower-alpha]",
  A: "list-[upper-alpha]",
  i: "list-[lower-roman]",
  I: "list-[upper-roman]",
};

const str = (value: unknown) => (typeof value === "string" ? value : undefined);
const num = (value: unknown) => (typeof value === "number" ? value : undefined);

/** Concatenates every text node beneath a node — used for headings, anchors and meta text. */
export function tiptapToPlainText(node: TiptapNode): string {
  if (node.type === "text") return node.text ?? "";

  // Inline runs join with nothing, or a bold word would split in two. Blocks join with a space,
  // or a list item fuses onto the paragraph above it — which lands in the FAQ answer schema and
  // meta descriptions, where Google reads it.
  const children = node.content ?? [];
  return children
    .map(tiptapToPlainText)
    .filter(Boolean)
    .join(children.some((child) => child.type === "text") ? "" : " ");
}

// The table of contents links to these, so the renderer must stamp the identical id onto the
// heading it emits. Both sides call this, which is what keeps the anchors from silently breaking.
export const headingId = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, "-");

export function extractTiptapHeadings(doc: unknown) {
  const headings: { id: string; text: string; level: number }[] = [];

  const visit = (node: TiptapNode) => {
    if (node.type === "heading") {
      const text = tiptapToPlainText(node);
      if (text)
        headings.push({
          id: headingId(text),
          text,
          level: num(node.attrs?.level) ?? 2,
        });
    }
    for (const child of node.content ?? []) visit(child);
  };

  const root = doc as TiptapNode | null;
  if (root) visit(root);
  return headings;
}

/**
 * True only when the URL is on this site. Parsing beats a prefix test, which would accept
 * "https://bloxswaps.com.evil.com" as internal.
 */
function isSiteOrigin(url: string) {
  try {
    return new URL(url).origin === new URL(env.NEXT_PUBLIC_SITE_DOMAIN).origin;
  } catch {
    return false;
  }
}

function LinkMark({
  href,
  rel,
  target,
  children,
}: {
  href: unknown;
  rel?: string;
  target?: string;
  children: ReactNode;
}) {
  // The document is opaque JSON to the API, so this is the first place the protocol is checked.
  // An unsafe href renders as the text it wrapped rather than an anchor nobody should click.
  const safeHref = safeLinkUrl(href);
  if (!safeHref) return <>{children}</>;

  // A bare fragment addresses this very document, so it navigates in place like any other internal
  // link. Origin comparison, not a prefix match: "https://bloxswaps.com.evil.com" starts with the
  // site domain but is somebody else entirely.
  const isInternal =
    safeHref.startsWith("/") ||
    safeHref.startsWith("#") ||
    isSiteOrigin(safeHref);
  const className =
    "text-accent-hover hover:text-accent-hover transition-colors duration-200 font-medium hover:underline";

  // An editor types these into the article body, so they can't be one of Next's build-time
  // known routes — a broken internal link here is a content error, not a compile error.
  // rel and target are emitted verbatim, exactly as on an external link: nofollowing an internal
  // link is a real SEO move, and dropping the attribute made the editor's choice a no-op. No
  // fallbacks here — an internal link is same-tab and followed unless the editor said otherwise.
  if (isInternal)
    return (
      <Link
        className={className}
        href={safeHref as Route}
        rel={rel}
        target={target}
      >
        {children}
      </Link>
    );

  return (
    <a
      className={className}
      href={safeHref}
      rel={rel ?? "noopener noreferrer"}
      target={target ?? "_blank"}
    >
      {children} <LinkSimpleIcon className="w-4 h-4 inline-block" />
    </a>
  );
}

/**
 * Applies a text node's marks from the innermost outwards, so `bold` + `link` nests the
 * <strong> inside the <a> exactly as the editor previews it.
 */
function renderText(node: TiptapNode, key: string) {
  let element: ReactNode = node.text;

  for (const mark of node.marks ?? []) {
    const attrs = mark.attrs ?? {};

    if (mark.type === "bold")
      element = <strong className="font-bold text-white">{element}</strong>;
    else if (mark.type === "italic")
      element = <em className="italic text-white/90">{element}</em>;
    else if (mark.type === "underline")
      element = (
        <u className="underline text-white/90 decoration-accent/50">
          {element}
        </u>
      );
    else if (mark.type === "code")
      element = (
        <code className="bg-blueGrey/30 text-accent-hover p-1.5 rounded text-sm font-mono">
          {element}
        </code>
      );
    else if (mark.type === "textStyle" && str(attrs.color))
      element = <span style={{ color: str(attrs.color) }}>{element}</span>;
    else if (mark.type === "link" && str(attrs.href))
      element = (
        <LinkMark
          href={attrs.href}
          rel={str(attrs.rel)}
          target={str(attrs.target)}
        >
          {element}
        </LinkMark>
      );
  }

  return <span key={key}>{element}</span>;
}

function renderChildren(node: TiptapNode, keyPrefix: string) {
  return (node.content ?? []).map((child, index) =>
    renderNode(child, `${keyPrefix}-${index}`),
  );
}

function renderNode(node: TiptapNode, key: string): ReactNode {
  if (node.type === "text") return renderText(node, key);

  const attrs = node.attrs ?? {};
  const children = renderChildren(node, key);

  switch (node.type) {
    case "paragraph":
      return (
        <p key={key} className="my-4 leading-relaxed text-white/80">
          {children}
        </p>
      );

    case "heading": {
      const level = num(attrs.level) ?? 2;
      const Tag = `h${level}` as "h1";
      return (
        <Tag
          key={key}
          className={HEADING_CLASSES[level] ?? HEADING_CLASSES[2]}
          id={headingId(tiptapToPlainText(node))}
        >
          {children}
        </Tag>
      );
    }

    case "bulletList":
      return (
        <ul key={key} className="list-disc list-inside my-4 pl-4 text-white/80">
          {children}
        </ul>
      );

    case "orderedList": {
      const type = str(attrs.type);
      const start = num(attrs.start);
      const styleClass = (type && ORDERED_LIST_CLASSES[type]) ?? "list-decimal";
      return (
        <ol
          key={key}
          className={`${styleClass} list-inside my-4 pl-4 text-white/80`}
          {...(start != null ? { start } : {})}
        >
          {children}
        </ol>
      );
    }

    case "listItem":
      return (
        <li key={key} className="list-item my-2 [&>p]:inline [&>p]:m-0">
          {children}
        </li>
      );

    case "blockquote":
      return (
        <blockquote
          key={key}
          className="border-l-4 border-accent/70 pl-4 my-6 py-2 bg-blueGrey/10 italic text-white/75 rounded-r"
        >
          {children}
        </blockquote>
      );

    case "horizontalRule":
      return <hr key={key} className="my-8 border-blueGrey/40" />;

    case "hardBreak":
      return <br key={key} />;

    case "image": {
      const src = safeImageUrl(str(attrs.src) ?? "");
      if (!src) return null;

      const size = (str(attrs.size) ?? DEFAULT_IMAGE_SIZE) as ImageSize;
      const align = (str(attrs.align) ??
        DEFAULT_IMAGE_ALIGNMENT) as ImageAlignment;
      const caption = str(attrs.caption);

      return (
        <figure
          key={key}
          className={`my-6 flex flex-col ${IMAGE_ALIGN_CLASSES[align] ?? IMAGE_ALIGN_CLASSES.center}`}
        >
          <div
            className={`overflow-hidden rounded-lg shadow-lg bg-dark-blue-two p-1 ${IMAGE_WIDTH_CLASSES[size] ?? IMAGE_WIDTH_CLASSES.full}`}
          >
            <div className="relative overflow-hidden rounded-lg">
              <Image
                alt={str(attrs.alt) ?? ""}
                className="max-w-full h-auto hover:scale-105 transition-transform duration-500"
                height={num(attrs.height) ?? FALLBACK_IMAGE_HEIGHT}
                sizes="(max-width: 768px) 100vw, 768px"
                src={src}
                title={str(attrs.title)}
                width={num(attrs.width) ?? FALLBACK_IMAGE_WIDTH}
              />
            </div>
          </div>
          {caption && (
            <figcaption
              className={`mt-2 text-sm text-white/50 ${IMAGE_CAPTION_CLASSES[align] ?? IMAGE_CAPTION_CLASSES.center} ${IMAGE_WIDTH_CLASSES[size] ?? IMAGE_WIDTH_CLASSES.full}`}
            >
              {caption}
            </figcaption>
          )}
        </figure>
      );
    }

    case "table":
      return (
        <div key={key} className="my-6 w-full overflow-x-auto">
          <table className="w-full border-collapse bg-dark-blue-two/50 rounded-lg overflow-hidden">
            <tbody>{children}</tbody>
          </table>
        </div>
      );

    case "tableRow":
      return (
        <tr key={key} className="border-b border-blueGrey/30">
          {children}
        </tr>
      );

    case "tableCell":
      return (
        <td
          key={key}
          className="p-3 border-r border-blueGrey/30 text-white/80"
          colSpan={num(attrs.colspan)}
          rowSpan={num(attrs.rowspan)}
        >
          {children}
        </td>
      );

    case "tableHeader":
      return (
        <th
          key={key}
          className="p-3 border-r border-blueGrey/30 font-bold text-white bg-blueGrey/20"
          colSpan={num(attrs.colspan)}
          rowSpan={num(attrs.rowspan)}
        >
          {children}
        </th>
      );

    // `doc` and any node type the editor gains later fall through to their children, so new
    // wrapper nodes degrade to plain content instead of vanishing from the page.
    default:
      return <span key={key}>{children}</span>;
  }
}

/**
 * Renders the Tiptap document stored on PostTranslation.body. Mirrors the class names the
 * Contentful renderer used, so migrated posts keep their exact appearance after the cutover.
 */
export function TiptapRenderer({ doc }: { doc: unknown }) {
  const root = doc as TiptapNode | null;
  if (!root?.content?.length) return null;

  return <>{renderChildren(root, "n")}</>;
}
