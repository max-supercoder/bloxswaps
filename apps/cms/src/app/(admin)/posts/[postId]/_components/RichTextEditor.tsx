"use client";

import { Button, cn } from "@heroui/react";
import { TableKit } from "@tiptap/extension-table";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { Prisma } from "../../../../../../generated/client";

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

export function RichTextEditor({
  body,
  onChange,
}: {
  body: Prisma.JsonValue;
  onChange: (document: Prisma.InputJsonValue) => void;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      TableKit.configure({ table: { resizable: true } }),
    ],
    content: (body as object) ?? undefined,
    // Rendering the editor on the server produces markup React then rejects on hydration.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "prose prose-invert max-w-none min-h-[420px] px-4 py-3 focus:outline-none",
      },
    },
    onUpdate: ({ editor: instance }) =>
      onChange(instance.getJSON() as Prisma.InputJsonValue),
  });

  // Moving the caret is a selection change and nothing else would re-render the toolbar, so the
  // active-block state has to come from the editor rather than from React state.
  const active = useEditorState({
    editor,
    selector: ({ editor: instance }) =>
      instance
        ? {
            bold: instance.isActive("bold"),
            italic: instance.isActive("italic"),
            bulletList: instance.isActive("bulletList"),
            orderedList: instance.isActive("orderedList"),
            block: instance.isActive("heading", { level: 1 })
              ? "1"
              : instance.isActive("heading", { level: 2 })
                ? "2"
                : instance.isActive("heading", { level: 3 })
                  ? "3"
                  : instance.isActive("heading", { level: 4 })
                    ? "4"
                    : instance.isActive("heading", { level: 5 })
                      ? "5"
                      : "paragraph",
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

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1.5 border-border border-b bg-surface/95 px-3 py-2 backdrop-blur">
        <select
          className="rounded-md border border-border bg-background px-2 py-1.5 font-medium text-xs"
          onChange={(event) => setBlock(event.target.value)}
          value={active?.block ?? "paragraph"}
        >
          {BLOCKS.map((block) => (
            <option key={block.id} value={block.id}>
              {block.label}
            </option>
          ))}
        </select>

        <Separator />

        <ToolbarButton
          isActive={active?.bold}
          label="B"
          onPress={() => editor.chain().focus().toggleBold().run()}
        />
        <ToolbarButton
          className="italic"
          isActive={active?.italic}
          label="I"
          onPress={() => editor.chain().focus().toggleItalic().run()}
        />

        <Separator />

        <ToolbarButton
          isActive={active?.bulletList}
          label="• List"
          onPress={() => editor.chain().focus().toggleBulletList().run()}
        />
        <ToolbarButton
          isActive={active?.orderedList}
          label="1. List"
          onPress={() => editor.chain().focus().toggleOrderedList().run()}
        />

        <Separator />

        <ToolbarButton
          label="Table"
          onPress={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
        />
      </div>

      <EditorContent editor={editor} />
    </div>
  );
}

const Separator = () => <span className="mx-1 h-5 w-px bg-surface-tertiary" />;

function ToolbarButton({
  className,
  isActive,
  label,
  onPress,
}: {
  className?: string;
  isActive?: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Button
      className={cn("h-7 px-2 font-semibold text-xs", className)}
      onPress={onPress}
      size="sm"
      variant={isActive ? "secondary" : "ghost"}
    >
      {label}
    </Button>
  );
}
