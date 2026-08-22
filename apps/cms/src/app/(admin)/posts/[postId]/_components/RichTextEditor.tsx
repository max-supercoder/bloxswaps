"use client";

import { cn } from "@heroui/react";
import {
  LinkIcon,
  ListBulletsIcon,
  ListNumbersIcon,
  TableIcon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  TextBIcon,
  TextItalicIcon,
  TextUnderlineIcon,
} from "@phosphor-icons/react";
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
import { type ReactNode, useState } from "react";
import type { Prisma } from "../../../../../../generated/client";
import {
  EDITOR_TEXT_COLORS,
  LINK_REL_OPTIONS,
  type LinkRel,
} from "../../../../../constants/admin";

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
}: {
  body: Prisma.JsonValue;
  onChange: (document: Prisma.InputJsonValue) => void;
}) {
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkRel, setLinkRel] = useState<LinkRel>("dofollow");
  const [isNewTab, setIsNewTab] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit,
      TableKit,
      TextStyleKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      // The editor never navigates on click — an editor clicking a link means to edit it.
      Link.configure({ openOnClick: false }),
    ],
    content: (body as object) ?? undefined,
    // Rendering the editor on the server produces markup React then rejects on hydration.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "prose prose-invert prose-sm max-w-none min-h-[520px] px-5 py-4 focus:outline-none",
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
    if (!url) {
      editor.chain().focus().unsetLink().run();
    } else {
      editor
        .chain()
        .focus()
        .setLink({
          href: url,
          rel: linkRel === "dofollow" ? null : linkRel,
          target: isNewTab ? "_blank" : null,
        })
        .run();
    }

    setIsLinkOpen(false);
  };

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

  return (
    <div className="overflow-hidden rounded-md border border-border/30 bg-overlay">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-border/30 border-b bg-background/80 px-3 py-2 backdrop-blur">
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

        <Divider />

        <ColorPicker editor={editor} />
      </div>

      <BubbleMenu editor={editor}>
        {/* Above the sticky toolbar's z-10, or a selection near the top of the document opens the
            menu behind it. */}
        <div className="relative z-20 flex flex-col rounded-lg border border-border/60 bg-overlay shadow-black/50 shadow-xl">
          <div className="flex items-center gap-1 p-1.5">
            {marks}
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
              <button
                className="self-end rounded-md border border-accent bg-accent px-3 py-1.5 font-bold text-[11px] text-accent-foreground"
                onClick={applyLink}
                type="button"
              >
                {linkUrl.trim() ? "Apply" : "Remove link"}
              </button>
            </div>
          )}
        </div>
      </BubbleMenu>

      <EditorContent editor={editor} />
    </div>
  );
}

/// Colour is a text-style mark, so clearing it means unsetting the mark rather than setting a
/// "default" colour that would then be baked into the document.
function ColorPicker({ editor }: { editor: Editor }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <ToolbarButton
        isActive={isOpen}
        label="Text colour"
        onPress={() => setIsOpen((open) => !open)}
      >
        <span className="font-bold text-xs">A</span>
        <span className="h-1 w-3.5 rounded-sm bg-foreground/70" />
      </ToolbarButton>

      {isOpen && (
        <div className="absolute top-9 left-0 z-20 flex gap-1 rounded-lg border border-border/60 bg-overlay p-1.5 shadow-black/50 shadow-xl">
          {EDITOR_TEXT_COLORS.map((color) => (
            <button
              className={cn(
                "h-6 w-6 rounded-md border border-border/50",
                color.className,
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
