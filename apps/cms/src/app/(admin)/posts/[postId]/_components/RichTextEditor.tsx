"use client";

import { uploadImageAction } from "@cms/app/(admin)/posts/[postId]/media-actions";
import {
  EDITOR_TEXT_COLORS,
  LINK_REL_OPTIONS,
  type LinkRel,
} from "@cms/constants/admin";
import { MEDIA_ACCEPT_ATTRIBUTE } from "@cms/constants/media";
import type { Prisma } from "@cms/generated/client";
import { cn } from "@heroui/react";
import {
  ImageIcon,
  LinkIcon,
  ListBulletsIcon,
  ListNumbersIcon,
  SpinnerIcon,
  TableIcon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  TextBIcon,
  TextItalicIcon,
  TextUnderlineIcon,
} from "@phosphor-icons/react";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { TableKit } from "@tiptap/extension-table";
import { TextAlign } from "@tiptap/extension-text-align";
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
import { type ReactNode, useRef, useState } from "react";

/// Subheading is h5 — the public renderer already styles five levels, and the mockup's block menu
/// lists it after H4.
const BLOCKS = [
  { id: "paragraph", label: "Paragraph" },
  { id: "1", label: "Heading 1" },
  { id: "2", label: "Heading 2" },
  { id: "3", label: "Heading 3" },
  { id: "4", label: "Heading 4" },
  { id: "5", label: "Subheading" },
] as const;

const ALIGNMENTS = [
  { value: "left", label: "Align left", Icon: TextAlignLeftIcon },
  { value: "center", label: "Align centre", Icon: TextAlignCenterIcon },
  { value: "right", label: "Align right", Icon: TextAlignRightIcon },
] as const;

/// `rel` is stored as the mark's attribute, so a link with no rel reads back as dofollow.
const relFromMark = (rel: string | null | undefined): LinkRel =>
  LINK_REL_OPTIONS.find(
    (option) => option !== "dofollow" && rel?.includes(option),
  ) ?? "dofollow";

export function RichTextEditor({
  body,
  onChange,
  size = "full",
}: {
  body: Prisma.JsonValue;
  onChange: (document: Prisma.InputJsonValue) => void;
  /// A page body wants room to write in; a FAQ answer is a sentence or two and should not open a
  /// half-screen canvas to hold them.
  size?: "full" | "compact";
}) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkRel, setLinkRel] = useState<LinkRel>("dofollow");
  const [isNewTab, setIsNewTab] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit,
      TableKit,
      TextStyleKit,
      Image,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      // The editor never navigates on click — an editor clicking a link means to edit it.
      Link.configure({ openOnClick: false }),
    ],
    content: (body as object) ?? undefined,
    // Rendering the editor on the server produces markup React then rejects on hydration.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        // A plain string, not cn(): Tiptap types this attribute as string and cn() may return
        // undefined.
        class: `prose prose-invert prose-sm max-w-none px-5 py-4 focus:outline-none ${
          size === "compact" ? "min-h-[9rem]" : "min-h-[520px]"
        }`,
      },
    },
    onUpdate: ({ editor: instance }) =>
      onChange(instance.getJSON() as Prisma.InputJsonValue),
  });

  // Moving the caret is a selection change and nothing else would re-render the toolbar, so the
  // active state has to come from the editor rather than from React state.
  const active = useEditorState({
    editor,
    selector: ({ editor: instance }) =>
      instance
        ? {
            bold: instance.isActive("bold"),
            italic: instance.isActive("italic"),
            underline: instance.isActive("underline"),
            bulletList: instance.isActive("bulletList"),
            orderedList: instance.isActive("orderedList"),
            link: instance.isActive("link"),
            // The mark's own value, so the toolbar swatch shows the colour the caret sits in
            // rather than a fixed grey that never reflects the document.
            color: instance.getAttributes("textStyle").color ?? null,
            alignment: ALIGNMENTS.find(({ value }) =>
              instance.isActive({ textAlign: value }),
            )?.value,
            block: BLOCKS.find(
              (block) =>
                block.id !== "paragraph" &&
                instance.isActive("heading", { level: Number(block.id) }),
            )?.id,
          }
        : null,
  });

  if (!editor) return null;

  const setBlock = (id: string) => {
    if (id === "paragraph") return editor.chain().focus().setParagraph().run();

    editor
      .chain()
      .focus()
      .setHeading({ level: Number(id) as 1 | 2 | 3 | 4 | 5 })
      .run();
  };

  const openLinkPanel = () => {
    // Every field is read back, not just the href: otherwise the panel keeps the last link's
    // choices, so re-opening a nofollow link shows "dofollow" and applying silently downgrades it.
    const { href, rel, target } = editor.getAttributes("link");
    setLinkUrl(href ?? "");
    setLinkRel(relFromMark(rel));
    setIsNewTab(target === "_blank");
    setIsLinkOpen((open) => !open);
  };

  const applyLink = () => {
    const url = linkUrl.trim();
    if (!url) return;

    editor
      .chain()
      .focus()
      .setLink({
        href: url,
        // A rel of "dofollow" is the absence of a rel, not a value to write.
        rel: linkRel === "dofollow" ? null : linkRel,
        target: isNewTab ? "_blank" : null,
      })
      .run();

    setIsLinkOpen(false);
  };

  /// Removing is its own action rather than applying an empty URL — clearing a field is not an
  /// obvious way to ask for a link to be deleted.
  const removeLink = () => {
    editor.chain().focus().unsetLink().run();
    setIsLinkOpen(false);
  };

  const blockSelect = (
    <select
      aria-label="Block type"
      className="rounded-md border border-border/50 bg-background px-2 py-1.5 font-semibold text-foreground text-xs outline-none"
      onChange={(event) => setBlock(event.target.value)}
      value={active?.block ?? "paragraph"}
    >
      {BLOCKS.map((block) => (
        <option key={block.id} value={block.id}>
          {block.label}
        </option>
      ))}
    </select>
  );

  const marks = (
    <>
      <ToolbarButton
        isActive={active?.bold}
        label="Bold"
        onPress={() => editor.chain().focus().toggleBold().run()}
      >
        <TextBIcon size={15} weight="bold" />
      </ToolbarButton>
      <ToolbarButton
        isActive={active?.italic}
        label="Italic"
        onPress={() => editor.chain().focus().toggleItalic().run()}
      >
        <TextItalicIcon size={15} weight="bold" />
      </ToolbarButton>
      <ToolbarButton
        isActive={active?.underline}
        label="Underline"
        onPress={() => editor.chain().focus().toggleUnderline().run()}
      >
        <TextUnderlineIcon size={15} weight="bold" />
      </ToolbarButton>
    </>
  );

  /**
   * Formatting acts on the text already selected; Table and Image insert new nodes instead. Only
   * the first group belongs in the selection menu, which is why the two are separated here rather
   * than each surface building its own row and drifting apart.
   */
  const formatting = (
    <>
      {blockSelect}
      <Divider />
      {marks}
      <Divider />
      <ToolbarButton
        isActive={active?.bulletList}
        label="Bullet list"
        onPress={() => editor.chain().focus().toggleBulletList().run()}
      >
        <ListBulletsIcon size={15} />
      </ToolbarButton>
      <ToolbarButton
        isActive={active?.orderedList}
        label="Numbered list"
        onPress={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListNumbersIcon size={15} />
      </ToolbarButton>
      <Divider />
      {ALIGNMENTS.map(({ Icon, label, value }) => (
        <ToolbarButton
          isActive={active?.alignment === value}
          key={value}
          label={label}
          onPress={() => editor.chain().focus().setTextAlign(value).run()}
        >
          <Icon size={15} />
        </ToolbarButton>
      ))}
      <Divider />
      <ColorPicker activeColor={active?.color ?? null} editor={editor} />
    </>
  );

  return (
    <div className="overflow-hidden rounded-md border border-border/30 bg-overlay">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-border/30 border-b bg-background/80 px-3 py-2 backdrop-blur">
        {formatting}

        <Divider />

        <ToolbarButton
          label="Insert table"
          onPress={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
        >
          <TableIcon size={15} />
          <span className="font-semibold text-xs">Table</span>
        </ToolbarButton>

        <ToolbarButton
          label="Insert image"
          onPress={() => imageInputRef.current?.click()}
        >
          {isUploading ? (
            <SpinnerIcon className="animate-spin" size={15} />
          ) : (
            <ImageIcon size={15} />
          )}
          <span className="font-semibold text-xs">Image</span>
        </ToolbarButton>
      </div>

      <input
        accept={MEDIA_ACCEPT_ATTRIBUTE}
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          // Cleared first so re-picking the same file fires change again.
          event.target.value = "";
          if (!file) return;

          setIsUploading(true);
          try {
            const formData = new FormData();
            formData.set("file", file);
            const url = await uploadImageAction(formData);
            editor.chain().focus().setImage({ src: url }).run();
          } finally {
            setIsUploading(false);
          }
        }}
        ref={imageInputRef}
        type="file"
      />

      <BubbleMenu editor={editor}>
        {/* Above the sticky toolbar's z-10, or a selection near the top of the document opens the
            menu behind it. */}
        <div className="relative z-20 flex flex-col rounded-lg border border-border/60 bg-overlay shadow-black/50 shadow-xl">
          <div className="flex flex-wrap items-center gap-1 p-1.5">
            {formatting}
            <Divider />
            <ToolbarButton
              isActive={isLinkOpen || active?.link}
              label="Link"
              onPress={openLinkPanel}
            >
              <LinkIcon size={15} />
              <span className="font-semibold text-xs">Link</span>
            </ToolbarButton>
          </div>

          {isLinkOpen && (
            <div className="flex w-[380px] flex-col gap-2 border-border/50 border-t p-2.5">
              <input
                className="rounded-md border border-border/50 bg-background px-2.5 py-1.5 text-foreground text-xs outline-none focus:border-accent/70"
                onChange={(event) => setLinkUrl(event.target.value)}
                placeholder="https:// or /mm2/value-list"
                value={linkUrl}
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {LINK_REL_OPTIONS.map((option) => (
                  <button
                    className={cn(
                      "rounded-md border px-2 py-1 font-bold text-[11px] transition-colors",
                      linkRel === option
                        ? "border-accent/60 bg-accent/15 text-accent"
                        : "border-border/50 text-foreground/60 hover:text-foreground",
                    )}
                    key={option}
                    onClick={() => setLinkRel(option)}
                    type="button"
                  >
                    {option}
                  </button>
                ))}
                <label className="ml-auto flex items-center gap-1.5 text-[11px] text-foreground/60">
                  <input
                    checked={isNewTab}
                    onChange={(event) => setIsNewTab(event.target.checked)}
                    type="checkbox"
                  />
                  New tab
                </label>
              </div>
              <div className="flex items-center justify-end gap-2">
                {active?.link && (
                  <button
                    className="rounded-md border border-border/50 px-3 py-1.5 font-bold text-[11px] text-foreground/70 transition-colors hover:border-danger/50 hover:text-danger"
                    onClick={removeLink}
                    type="button"
                  >
                    Remove link
                  </button>
                )}
                <button
                  className={cn(
                    "rounded-md border px-3 py-1.5 font-bold text-[11px] transition-colors",
                    linkUrl.trim()
                      ? "border-accent bg-accent text-accent-foreground"
                      : "cursor-not-allowed border-border/50 text-foreground/30",
                  )}
                  disabled={!linkUrl.trim()}
                  onClick={applyLink}
                  type="button"
                >
                  Apply
                </button>
              </div>
            </div>
          )}
        </div>
      </BubbleMenu>

      <EditorContent editor={editor} />
    </div>
  );
}

/**
 * Colour is a text-style mark, so clearing it means unsetting the mark rather than setting a
 * "default" colour that would then be baked into the document.
 *
 * The bar under the A carries the selection's own colour, and the swatch matching it is ringed:
 * without either, the control looks the same whatever the caret sits in, so there is no way to
 * tell coloured text from body text without selecting it and guessing.
 */
function ColorPicker({
  activeColor,
  editor,
}: {
  activeColor: string | null;
  editor: Editor;
}) {
  const [isOpen, setIsOpen] = useState(false);

  // Falls back to the "Body" entry, which is the absence of a colour rather than a value.
  const current =
    EDITOR_TEXT_COLORS.find((color) => color.value === activeColor) ??
    EDITOR_TEXT_COLORS[0];

  return (
    <div className="relative">
      <ToolbarButton
        isActive={isOpen}
        label={`Text colour: ${current?.label ?? "Body"}`}
        onPress={() => setIsOpen((open) => !open)}
      >
        <span className="font-bold text-xs">A</span>
        <span
          className={cn(
            "h-1 w-3.5 rounded-sm",
            // A token-backed class when it maps to one of ours, so a future theme swap follows.
            current?.className ?? "bg-foreground/70",
          )}
        />
      </ToolbarButton>

      {isOpen && (
        <div className="absolute top-9 left-0 z-20 flex gap-1 rounded-lg border border-border/60 bg-overlay p-1.5 shadow-black/50 shadow-xl">
          {EDITOR_TEXT_COLORS.map((color) => (
            <button
              aria-pressed={color.value === (activeColor ?? null)}
              className={cn(
                "h-6 w-6 rounded-md border border-border/50",
                color.className,
                color.value === (activeColor ?? null) &&
                  "ring-2 ring-accent ring-offset-1 ring-offset-overlay",
              )}
              key={color.label}
              onClick={() => {
                if (color.value)
                  editor.chain().focus().setColor(color.value).run();
                else editor.chain().focus().unsetColor().run();
                setIsOpen(false);
              }}
              title={color.label}
              type="button"
            />
          ))}
        </div>
      )}
    </div>
  );
}

const Divider = () => <span className="mx-1.5 h-5 w-px bg-border/60" />;

function ToolbarButton({
  children,
  isActive,
  label,
  onPress,
}: {
  children: ReactNode;
  isActive?: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <button
      aria-label={label}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-md px-2 transition-colors",
        isActive
          ? "bg-accent/15 text-accent"
          : "text-foreground/70 hover:bg-surface/70 hover:text-foreground",
      )}
      onClick={onPress}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}
