"use client";

import { cn } from "@heroui/react";
import { TrashIcon } from "@phosphor-icons/react";
import type { Editor } from "@tiptap/react";

/**
 * The popup a table gets while the caret is inside it, the same way an image gets one when it is
 * selected. Inserting a table used to be the only thing an editor could do to it: the shape was
 * fixed at 3×3 from the moment it went in, so a fourth column meant deleting the table and
 * starting the content again.
 *
 * Grouped by what is being changed rather than by the underlying commands — everything that acts
 * on a column, then everything that acts on a row — because "add" and "delete" read as one
 * decision about a column, not as four unrelated buttons.
 */
export function TableControls({
  editor,
  isInHeaderRow,
}: {
  editor: Editor;
  /// Whether the caret is in the header row, which is the one row nothing may be put above.
  isInHeaderRow: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Label>Column</Label>
      <Control
        label="Add a column before this one"
        onPress={() => editor.chain().focus().addColumnBefore().run()}
      >
        Add before
      </Control>
      <Control
        label="Add a column after this one"
        onPress={() => editor.chain().focus().addColumnAfter().run()}
      >
        Add after
      </Control>
      <Control
        label="Delete this column"
        onPress={() => editor.chain().focus().deleteColumn().run()}
      >
        <TrashIcon size={13} />
      </Control>

      <Divider />

      <Label>Row</Label>
      {/* Refused in the header row rather than allowed to produce a broken table. The command
          itself happily inserts there, which leaves a plain row sitting above the header — the
          first row stops being `<th>`, so the table loses the structure a screen reader navigates
          by and a crawler reads. Adding below the header is the same row, arrived at legally. */}
      <Control
        isDisabled={isInHeaderRow}
        label={
          isInHeaderRow
            ? "The header has to stay the first row — add below it instead"
            : "Add a row above this one"
        }
        onPress={() => editor.chain().focus().addRowBefore().run()}
      >
        Add above
      </Control>
      <Control
        label="Add a row below this one"
        onPress={() => editor.chain().focus().addRowAfter().run()}
      >
        Add below
      </Control>
      <Control
        label="Delete this row"
        onPress={() => editor.chain().focus().deleteRow().run()}
      >
        <TrashIcon size={13} />
      </Control>

      <Divider />

      {/* A header row is what makes the first line render as `<th>`, which is the difference
          between a table a screen reader can navigate and a grid of anonymous cells. */}
      <Control
        isActive={editor.isActive("tableHeader")}
        label="Use the first row as a header"
        onPress={() => editor.chain().focus().toggleHeaderRow().run()}
      >
        Header
      </Control>
      <Control
        label="Merge the selected cells, or split a merged one"
        onPress={() => editor.chain().focus().mergeOrSplit().run()}
      >
        Merge
      </Control>

      <Divider />

      <Control
        label="Delete the whole table"
        onPress={() => editor.chain().focus().deleteTable().run()}
      >
        Delete table
      </Control>
    </div>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px bg-border/60" />;

const Label = ({ children }: { children: string }) => (
  <span className="px-1 font-bold text-[10px] text-foreground/40 uppercase tracking-wider">
    {children}
  </span>
);

function Control({
  children,
  isActive,
  isDisabled,
  label,
  onPress,
}: {
  children: React.ReactNode;
  isActive?: boolean;
  isDisabled?: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <button
      aria-label={label}
      className={cn(
        "flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 font-bold text-xs transition-colors",
        isActive
          ? "border-accent/60 bg-accent/15 text-accent"
          : "border-transparent text-foreground/70 hover:bg-surface/70 hover:text-foreground",
        // The title says why, so the button stays readable rather than fading to a guess.
        isDisabled && "cursor-not-allowed opacity-35 hover:bg-transparent",
      )}
      disabled={isDisabled}
      onClick={onPress}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}
