"use client";

import {
  IMAGE_ALIGNMENTS,
  IMAGE_SIZES,
  type ImageAlignment,
  type ImageSize,
  MEDIA_ACCEPT_ATTRIBUTE,
  safeImageUrl,
  safeLinkUrl,
} from "@bloxswaps/common";
import { Button, cn, toast } from "@heroui/react";
import {
  ImageIcon,
  LinkIcon,
  ListBulletsIcon,
  ListNumbersIcon,
  TableIcon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  TextAUnderlineIcon,
  TextBIcon,
  TextItalicIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { TableKit } from "@tiptap/extension-table";
import { TextStyleKit } from "@tiptap/extension-text-style";
import {
  type Editor,
  EditorContent,
  useEditor,
  useEditorState,
} from "@tiptap/react";
// Tiptap v3 moved the menu components to their own subpath export.
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { useUploadImage } from "@web/src/hooks/admin/useContentQueries";
import { useRef, useState } from "react";
import { CmsImage } from "./cms-image";
import {
  EDITOR_TEXT_COLORS,
  LINK_REL_OPTIONS,
  type LinkRel,
  type TiptapDocument,
} from "./constants";

// The heading levels the block dropdown offers. One list drives StarterKit's config, the
// dropdown's options and the active-block read, so they cannot disagree.
const HEADING_LEVELS = [1, 2, 3, 4] as const;

// A subheading is an h5 — a real heading so it keeps its outline position and anchor, just named
// for what an editor is actually reaching for rather than by depth.
const SUBHEADING_LEVEL = 5;

type HeadingLevel = (typeof HEADING_LEVELS)[number] | typeof SUBHEADING_LEVEL;

// Upper bound for the insert-table picker — a blog table wider or longer than this is a data
// dump, and ProseMirror builds every cell synchronously.
const MAX_TABLE_SIZE = 20;

/**
 * Inverse of the rel `applyLink` writes: "noopener nofollow" → "nofollow". Dofollow is the
 * absence of a directive, so anything unrecognised — including a link with no rel at all — is it.
 */
const relFromMark = (rel: unknown): LinkRel =>
  LINK_REL_OPTIONS.find((option) =>
    String(rel ?? "")
      .split(" ")
      .includes(option),
  ) ?? "dofollow";

// StarterKit v3 already bundles bold, italic, underline, link, lists and
// headings — only tables, colour and images are added on top.
const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [...HEADING_LEVELS, SUBHEADING_LEVEL] },
    link: { openOnClick: false, HTMLAttributes: { rel: "noopener" } },
  }),
  // Tiptap renders raw ProseMirror DOM, so table styling has to be stamped on as attributes.
  // These mirror TiptapRenderer's classes — without them a table is bordered in the browser
  // default black, invisible against the dark editor, and the editor stops matching the site.
  TableKit.configure({
    table: {
      resizable: true,
      HTMLAttributes: {
        class:
          "w-full my-6 border-collapse bg-dark-blue-two/50 rounded-lg overflow-hidden",
      },
    },
    tableRow: { HTMLAttributes: { class: "border-b border-blueGrey/30" } },
    tableHeader: {
      HTMLAttributes: {
        class:
          "p-3 border border-blueGrey/30 font-bold text-white bg-blueGrey/20 relative",
      },
    },
    tableCell: {
      HTMLAttributes: {
        class: "p-3 border border-blueGrey/30 text-white/80 relative",
      },
    },
  }),
  TextStyleKit,
  CmsImage.configure({ inline: false, allowBase64: false }),
];

const SIZE_LABELS: Record<ImageSize, string> = {
  small: "S",
  medium: "M",
  full: "Full",
};

const ALIGN_ICONS: Record<ImageAlignment, typeof TextAlignLeftIcon> = {
  left: TextAlignLeftIcon,
  center: TextAlignCenterIcon,
  right: TextAlignRightIcon,
};

const BTN =
  "flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-bold text-white/70 transition-colors hover:bg-surface hover:text-white";
const BTN_ACTIVE = "bg-accent/15 text-accent";

function ToolbarButton({
  isActive,
  label,
  onPress,
  children,
}: {
  isActive?: boolean;
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      aria-label={label}
      className={cn(BTN, isActive && BTN_ACTIVE)}
      title={label}
      type="button"
      onClick={onPress}
    >
      {children}
    </button>
  );
}

/**
 * Layout controls for the selected image. Rendered from `useEditorState` rather than a plain
 * `editor.isActive` read, because moving the caret is a selection change, not a document change —
 * nothing else would re-render this bar as the editor clicks between images.
 */
function ImageToolbar({ editor }: { editor: Editor }) {
  const image = useEditorState({
    editor,
    selector: ({ editor: instance }) =>
      instance.isActive("image")
        ? {
            size: instance.getAttributes("image").size as ImageSize,
            align: instance.getAttributes("image").align as ImageAlignment,
            caption: (instance.getAttributes("image").caption ?? "") as string,
            alt: (instance.getAttributes("image").alt ?? "") as string,
          }
        : null,
  });

  if (!image) return null;

  const update = (attrs: Record<string, unknown>) =>
    editor.chain().focus().updateAttributes("image", attrs).run();

  return (
    <div className="flex flex-wrap items-center gap-1 border-t border-border/40 bg-background/60 px-2 py-1.5">
      <span className="me-1 text-[11px] font-bold uppercase tracking-wide text-white/40">
        Image
      </span>

      {IMAGE_SIZES.map((size) => (
        <ToolbarButton
          key={size}
          isActive={image.size === size}
          label={`Size ${size}`}
          onPress={() => update({ size })}
        >
          {SIZE_LABELS[size]}
        </ToolbarButton>
      ))}

      <span className="mx-1 h-5 w-px bg-border/50" />

      {IMAGE_ALIGNMENTS.map((align) => {
        const Icon = ALIGN_ICONS[align];
        return (
          <ToolbarButton
            key={align}
            isActive={image.align === align}
            label={`Align ${align}`}
            onPress={() => update({ align })}
          >
            <Icon size={15} />
          </ToolbarButton>
        );
      })}

      <span className="mx-1 h-5 w-px bg-border/50" />

      <input
        aria-label="Image caption"
        className="h-8 min-w-40 flex-1 rounded-md border border-border/50 bg-background px-2 text-xs text-white placeholder:text-gray-500/70 outline-none focus:border-accent/70"
        placeholder="Caption (optional)"
        value={image.caption}
        onChange={(event) => update({ caption: event.target.value || null })}
      />

      {/* Alt text is what screen readers and image search actually use, so it is editable here
          rather than only at insert time, and a missing one is called out. */}
      <input
        aria-label="Image alt text"
        className={cn(
          "h-8 min-w-40 flex-1 rounded-md border bg-background px-2 text-xs text-white placeholder:text-gray-500/70 outline-none focus:border-accent/70",
          image.alt ? "border-border/50" : "border-danger/50",
        )}
        placeholder="Alt text (required for SEO)"
        value={image.alt}
        onChange={(event) => update({ alt: event.target.value })}
      />
    </div>
  );
}

/** Clamped so a typo cannot ask ProseMirror for a 900-column table. */
function TableSizeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex-1 text-[11px] font-bold uppercase tracking-wide text-white/40">
      {label}
      <input
        className="mt-1 w-full rounded-md border border-border/50 bg-background px-2 py-1.5 text-xs text-white outline-none focus:border-accent/70"
        max={MAX_TABLE_SIZE}
        min={1}
        type="number"
        value={value}
        onChange={(event) =>
          onChange(
            Math.min(MAX_TABLE_SIZE, Math.max(1, Number(event.target.value))),
          )
        }
      />
    </label>
  );
}

/**
 * Row and column controls for the table the caret sits in. Same `useEditorState` reasoning as
 * ImageToolbar: moving the caret into a table is a selection change, not a document change.
 */
function TableToolbar({ editor }: { editor: Editor }) {
  const inTable = useEditorState({
    editor,
    selector: ({ editor: instance }) => instance.isActive("table"),
  });

  if (!inTable) return null;

  const chain = () => editor.chain().focus();

  return (
    <div className="flex flex-wrap items-center gap-1 border-t border-border/40 bg-background/60 px-2 py-1.5">
      <span className="me-1 text-[11px] font-bold uppercase tracking-wide text-white/40">
        Table
      </span>

      <ToolbarButton
        label="Add row"
        onPress={() => chain().addRowAfter().run()}
      >
        + Row
      </ToolbarButton>
      <ToolbarButton
        label="Add column"
        onPress={() => chain().addColumnAfter().run()}
      >
        + Column
      </ToolbarButton>

      <span className="mx-1 h-5 w-px bg-border/50" />

      <ToolbarButton
        label="Delete row"
        onPress={() => chain().deleteRow().run()}
      >
        − Row
      </ToolbarButton>
      <ToolbarButton
        label="Delete column"
        onPress={() => chain().deleteColumn().run()}
      >
        − Column
      </ToolbarButton>

      <span className="mx-1 h-5 w-px bg-border/50" />

      <ToolbarButton
        label="Toggle header row"
        onPress={() => chain().toggleHeaderRow().run()}
      >
        Header
      </ToolbarButton>
      <ToolbarButton
        label="Merge or split cells"
        onPress={() => chain().mergeOrSplit().run()}
      >
        Merge / split
      </ToolbarButton>

      <ToolbarButton
        label="Delete table"
        onPress={() => chain().deleteTable().run()}
      >
        <span className="text-danger">Delete table</span>
      </ToolbarButton>
    </div>
  );
}

interface RichTextEditorProps {
  /** Tiptap document JSON. Changing `docKey` reloads the editor. */
  value: TiptapDocument;
  docKey: string;
  onChange: (doc: TiptapDocument) => void;
}

export default function RichTextEditor({
  value,
  docKey,
  onChange,
}: RichTextEditorProps) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkRel, setLinkRel] = useState<LinkRel>("dofollow");
  const [linkNewTab, setLinkNewTab] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [withHeaderRow, setWithHeaderRow] = useState(true);
  const [imageOpen, setImageOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadImage();

  const editor = useEditor(
    {
      extensions: EXTENSIONS,
      content: value,
      immediatelyRender: false,
      editorProps: {
        attributes: {
          // `prose` is what styles headings, lists and blockquotes — `prose-invert` alone is only
          // the dark-mode modifier, so without it an H1 and a bullet list rendered as plain text
          // and the editor silently lied about what had been applied.
          // cms-editor is the hook for the table-resize CSS in globals.css — ProseMirror draws
          // the drag handle itself, so it cannot be styled with utilities from here.
          // The box grows with the document; the min-height is only there so an empty one still
          // offers a click target, since clicking below the text is how you focus the editor.
          class:
            "cms-editor prose prose-invert min-h-32 max-w-none px-8 py-7 text-[15px] leading-relaxed text-white/85 outline-none",
        },
      },
      onUpdate: ({ editor: instance }) => onChange(instance.getJSON()),
    },
    // Remounts when the edited locale changes so the new document loads.
    [docKey],
  );

  if (!editor) return null;

  /**
   * Alt text is left empty and filled from the image toolbar below — a prompt at insert time is
   * skipped past, and the toolbar keeps flagging it red until it is written.
   */
  const insertImage = (url: string) => {
    const src = safeImageUrl(url);
    if (!src) {
      toast.danger("That image isn't a usable URL", {
        description: "Use an https:// address or a site path starting /.",
      });
      return;
    }

    editor.chain().focus().setImage({ src, alt: "" }).run();
    setImageOpen(false);
    setImageUrl("");
  };

  const applyLink = () => {
    if (!linkUrl) return;

    // The renderer drops an unsafe href silently, which would leave the editor believing the
    // link saved. Say so here instead.
    const href = safeLinkUrl(linkUrl);
    if (!href) {
      toast.danger("That link isn't a usable URL", {
        description: "Use https://, mailto:, tel: or a site path starting /.",
      });
      return;
    }

    // rel is stored on the mark so the public renderer can emit it verbatim.
    const rel = linkRel === "dofollow" ? "noopener" : `noopener ${linkRel}`;
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href, rel, target: linkNewTab ? "_blank" : null })
      .run();
    setLinkOpen(false);
    setLinkUrl("");
  };

  const activeHeading = HEADING_LEVELS.find((level) =>
    editor.isActive("heading", { level }),
  );
  const blockValue = editor.isActive("heading", { level: SUBHEADING_LEVEL })
    ? "subheading"
    : activeHeading
      ? `h${activeHeading}`
      : "p";

  const setBlock = (next: string) => {
    const chain = editor.chain().focus();
    if (next === "p") chain.setParagraph().run();
    else if (next === "subheading")
      chain.toggleHeading({ level: SUBHEADING_LEVEL }).run();
    else
      chain
        .toggleHeading({ level: Number(next.slice(1)) as HeadingLevel })
        .run();
  };

  const marks = (
    <>
      <ToolbarButton
        isActive={editor.isActive("bold")}
        label="Bold"
        onPress={() => editor.chain().focus().toggleBold().run()}
      >
        <TextBIcon size={15} weight="bold" />
      </ToolbarButton>
      <ToolbarButton
        isActive={editor.isActive("italic")}
        label="Italic"
        onPress={() => editor.chain().focus().toggleItalic().run()}
      >
        <TextItalicIcon size={15} weight="bold" />
      </ToolbarButton>
      <ToolbarButton
        isActive={editor.isActive("underline")}
        label="Underline"
        onPress={() => editor.chain().focus().toggleUnderline().run()}
      >
        <TextAUnderlineIcon size={15} weight="bold" />
      </ToolbarButton>
      <ToolbarButton
        isActive={editor.isActive("bulletList")}
        label="Bullet list"
        onPress={() => editor.chain().focus().toggleBulletList().run()}
      >
        <ListBulletsIcon size={15} />
      </ToolbarButton>
      <ToolbarButton
        isActive={editor.isActive("orderedList")}
        label="Numbered list"
        onPress={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListNumbersIcon size={15} />
      </ToolbarButton>
    </>
  );

  return (
    // Deliberately not `overflow-hidden`: it clipped the bubble menu, which floats outside the
    // editor's bounds. The toolbar rounds its own top corners instead.
    <div className="rounded-xl border border-border/30 bg-overlay">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 rounded-t-xl border-b border-border/30 bg-overlay/95 px-3 py-2 backdrop-blur">
        <select
          aria-label="Block type"
          className="rounded-md border border-border/50 bg-background px-2 py-1.5 text-xs font-semibold text-white outline-none focus:border-accent/70"
          value={blockValue}
          onChange={(event) => setBlock(event.target.value)}
        >
          <option value="p">Paragraph</option>
          {HEADING_LEVELS.map((level) => (
            <option key={level} value={`h${level}`}>
              Heading {level}
            </option>
          ))}
          <option value="subheading">Subheading</option>
        </select>

        <span className="mx-1 h-5 w-px bg-border/50" />
        {marks}
        <span className="mx-1 h-5 w-px bg-border/50" />

        <div className="relative">
          <ToolbarButton
            isActive={tableOpen}
            label="Insert table"
            onPress={() => setTableOpen((open) => !open)}
          >
            <TableIcon size={15} />
            Table
          </ToolbarButton>

          {tableOpen && (
            <div className="absolute start-0 top-full z-30 mt-1 flex w-56 flex-col gap-2 rounded-lg border border-border/60 bg-overlay p-2.5 shadow-xl shadow-black/50">
              <div className="flex items-center gap-2">
                <TableSizeField
                  label="Rows"
                  value={tableRows}
                  onChange={setTableRows}
                />
                <TableSizeField
                  label="Columns"
                  value={tableCols}
                  onChange={setTableCols}
                />
              </div>

              <label className="flex items-center gap-2 text-[11px] font-bold text-white/60">
                <input
                  checked={withHeaderRow}
                  type="checkbox"
                  onChange={(event) => setWithHeaderRow(event.target.checked)}
                />
                Header row
              </label>

              <Button
                className="bg-btn-grad border border-accent text-white"
                size="sm"
                onPress={() => {
                  editor
                    .chain()
                    .focus()
                    .insertTable({
                      rows: tableRows,
                      cols: tableCols,
                      withHeaderRow,
                    })
                    .run();
                  setTableOpen(false);
                }}
              >
                Insert {tableRows} × {tableCols}
              </Button>
            </div>
          )}
        </div>

        <div className="relative">
          <ToolbarButton
            isActive={imageOpen}
            label="Insert image"
            onPress={() => setImageOpen((open) => !open)}
          >
            <ImageIcon size={15} />
            Image
          </ToolbarButton>

          {imageOpen && (
            <div className="absolute start-0 top-full z-30 mt-1 flex w-72 flex-col gap-2 rounded-lg border border-border/60 bg-overlay p-2.5 shadow-xl shadow-black/50">
              <input
                ref={fileInputRef}
                accept={MEDIA_ACCEPT_ATTRIBUTE}
                className="hidden"
                type="file"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  // Reset first, or picking the same file twice fires no change event.
                  event.target.value = "";
                  if (file)
                    upload.mutate(file, {
                      onSuccess: (result) => insertImage(result.url),
                    });
                }}
              />
              <Button
                className="bg-btn-grad border border-accent w-full text-white"
                isPending={upload.isPending}
                size="sm"
                onPress={() => fileInputRef.current?.click()}
              >
                <UploadSimpleIcon size={14} weight="bold" />
                Upload image
              </Button>

              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-white/25">
                <span className="h-px flex-1 bg-border/50" />
                or paste a URL
                <span className="h-px flex-1 bg-border/50" />
              </div>

              <input
                aria-label="Image URL"
                className="rounded-md border border-border/50 bg-background px-2.5 py-1.5 text-xs text-white placeholder:text-gray-500/70 outline-none focus:border-accent/70"
                placeholder="https://…"
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") insertImage(imageUrl);
                }}
              />
              <Button
                isDisabled={!imageUrl}
                size="sm"
                variant="ghost"
                onPress={() => insertImage(imageUrl)}
              >
                Insert
              </Button>
            </div>
          )}
        </div>

        <span className="mx-1 h-5 w-px bg-border/50" />

        <div className="flex items-center gap-1">
          {EDITOR_TEXT_COLORS.map((color) => (
            <button
              key={color.label}
              aria-label={`Text colour ${color.label}`}
              className={cn(
                "h-5 w-5 rounded border border-white/15 transition-transform hover:scale-110",
                color.className,
              )}
              title={color.label}
              type="button"
              onClick={() =>
                color.value
                  ? editor.chain().focus().setColor(color.value).run()
                  : editor.chain().focus().unsetColor().run()
              }
            />
          ))}
        </div>
      </div>

      <ImageToolbar editor={editor} />
      <TableToolbar editor={editor} />

      <BubbleMenu editor={editor}>
        {/* Above the sticky toolbar's z-10, or a selection near the top of the document opens
            the menu behind it. */}
        <div className="relative z-20 flex flex-col rounded-lg border border-border/60 bg-overlay shadow-xl shadow-black/50">
          <div className="flex items-center gap-1 p-1.5">
            {marks}
            <span className="mx-1 h-5 w-px bg-border/50" />
            <ToolbarButton
              isActive={linkOpen || editor.isActive("link")}
              label="Link"
              onPress={() => {
                // Every field is read back, not just the href: without this the popover kept the
                // last link's choices, so re-opening a nofollow link showed "dofollow" and
                // applying silently downgraded it. A plain selection reads back as the defaults.
                const { href, rel, target } = editor.getAttributes("link");
                setLinkUrl(href ?? "");
                setLinkRel(relFromMark(rel));
                setLinkNewTab(target === "_blank");
                setLinkOpen((open) => !open);
              }}
            >
              <LinkIcon size={15} />
              Link
            </ToolbarButton>
          </div>

          {linkOpen && (
            <div className="flex w-[380px] flex-col gap-2 border-t border-border/50 p-2.5">
              <input
                className="rounded-md border border-border/50 bg-background px-2.5 py-1.5 text-xs text-white outline-none focus:border-accent/70"
                placeholder="https:// or /mm2/value-list"
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {LINK_REL_OPTIONS.map((option) => (
                  <button
                    key={option}
                    className={cn(
                      "rounded-md border px-2 py-1 text-[11px] font-bold transition-colors",
                      linkRel === option
                        ? "border-accent/60 bg-accent/15 text-accent"
                        : "border-border/50 text-white/60 hover:text-white",
                    )}
                    type="button"
                    onClick={() => setLinkRel(option)}
                  >
                    {option}
                  </button>
                ))}
                <button
                  className={cn(
                    "rounded-md border px-2 py-1 text-[11px] font-bold transition-colors",
                    linkNewTab
                      ? "border-accent/60 bg-accent/15 text-accent"
                      : "border-border/50 text-white/60 hover:text-white",
                  )}
                  type="button"
                  onClick={() => setLinkNewTab((open) => !open)}
                >
                  new tab
                </button>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() => setLinkOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  className="bg-btn-grad border border-accent text-white"
                  size="sm"
                  onPress={applyLink}
                >
                  Apply
                </Button>
              </div>
            </div>
          )}
        </div>
      </BubbleMenu>

      <EditorContent editor={editor} />
    </div>
  );
}
