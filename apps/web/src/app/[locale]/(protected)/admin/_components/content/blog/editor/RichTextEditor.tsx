"use client";

import { Button, cn } from "@heroui/react";
import {
  ImageIcon,
  LinkIcon,
  ListBulletsIcon,
  ListNumbersIcon,
  TableIcon,
  TextAUnderlineIcon,
  TextBIcon,
  TextItalicIcon,
} from "@phosphor-icons/react";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { TextStyleKit } from "@tiptap/extension-text-style";
import { EditorContent, useEditor } from "@tiptap/react";
// Tiptap v3 moved the menu components to their own subpath export.
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { useState } from "react";
import { EDITOR_TEXT_COLORS, LINK_REL_OPTIONS } from "./constants";

// StarterKit v3 already bundles bold, italic, underline, link, lists and
// headings — only tables, colour and images are added on top.
const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4] },
    link: { openOnClick: false, HTMLAttributes: { rel: "noopener" } },
  }),
  TableKit.configure({ table: { resizable: true } }),
  TextStyleKit,
  Image.configure({ inline: false, allowBase64: false }),
];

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

interface RichTextEditorProps {
  /** Tiptap document JSON. Changing `docKey` reloads the editor. */
  value: object;
  docKey: string;
  onChange: (doc: object) => void;
}

export default function RichTextEditor({
  value,
  docKey,
  onChange,
}: RichTextEditorProps) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkRel, setLinkRel] = useState("dofollow");
  const [linkNewTab, setLinkNewTab] = useState(false);

  const editor = useEditor(
    {
      extensions: EXTENSIONS,
      content: value,
      immediatelyRender: false,
      editorProps: {
        attributes: {
          class:
            "prose-invert min-h-[520px] max-w-none px-8 py-7 text-[15px] leading-relaxed text-white/85 outline-none",
        },
      },
      onUpdate: ({ editor: instance }) => onChange(instance.getJSON()),
    },
    // Remounts when the edited locale changes so the new document loads.
    [docKey],
  );

  if (!editor) return null;

  const applyLink = () => {
    if (!linkUrl) return;
    // rel is stored on the mark so the public renderer can emit it verbatim.
    const rel = linkRel === "dofollow" ? "noopener" : `noopener ${linkRel}`;
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({
        href: linkUrl,
        rel,
        target: linkNewTab ? "_blank" : null,
      })
      .run();
    setLinkOpen(false);
    setLinkUrl("");
  };

  const blockValue = editor.isActive("heading", { level: 1 })
    ? "h1"
    : editor.isActive("heading", { level: 2 })
      ? "h2"
      : editor.isActive("heading", { level: 3 })
        ? "h3"
        : editor.isActive("heading", { level: 4 })
          ? "h4"
          : "p";

  const setBlock = (next: string) => {
    const chain = editor.chain().focus();
    if (next === "p") chain.setParagraph().run();
    else
      chain
        .toggleHeading({ level: Number(next.slice(1)) as 1 | 2 | 3 | 4 })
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
    <div className="overflow-hidden rounded-xl border border-border/30 bg-overlay">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-b border-border/30 bg-overlay/95 px-3 py-2 backdrop-blur">
        <select
          aria-label="Block type"
          className="rounded-md border border-border/50 bg-background px-2 py-1.5 text-xs font-semibold text-white outline-none focus:border-accent/70"
          value={blockValue}
          onChange={(event) => setBlock(event.target.value)}
        >
          <option value="p">Paragraph</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="h4">Heading 4</option>
        </select>

        <span className="mx-1 h-5 w-px bg-border/50" />
        {marks}
        <span className="mx-1 h-5 w-px bg-border/50" />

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
          Table
        </ToolbarButton>

        <ToolbarButton
          label="Insert image"
          onPress={() => {
            const src = window.prompt("Image URL");
            if (!src) return;
            const alt = window.prompt("Alt text (required for SEO)") ?? "";
            editor.chain().focus().setImage({ src, alt }).run();
          }}
        >
          <ImageIcon size={15} />
          Image
        </ToolbarButton>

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

      <BubbleMenu editor={editor}>
        <div className="flex flex-col rounded-lg border border-border/60 bg-overlay shadow-xl shadow-black/50">
          <div className="flex items-center gap-1 p-1.5">
            {marks}
            <span className="mx-1 h-5 w-px bg-border/50" />
            <ToolbarButton
              isActive={linkOpen || editor.isActive("link")}
              label="Link"
              onPress={() => {
                setLinkUrl(editor.getAttributes("link").href ?? "");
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
