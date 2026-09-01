"use client";

import { SelectField } from "@cms/app/(admin)/_components/fields";
import {
  CmsImage,
  type EditorNode,
  fillCaptionsFromAlt,
} from "@cms/app/(admin)/posts/[postId]/_components/editor/cms-image";
import { ImageControls } from "@cms/app/(admin)/posts/[postId]/_components/editor/ImageControls";
import { TableControls } from "@cms/app/(admin)/posts/[postId]/_components/editor/TableControls";
import { uploadImageAction } from "@cms/app/(admin)/posts/[postId]/media-actions";
import {
  EDITOR_TEXT_COLORS,
  LINK_REL_OPTIONS,
  type LinkRel,
} from "@cms/constants/admin";
import { IMAGE_PANEL_MARGIN, IMAGE_PANEL_WIDTH } from "@cms/constants/editor";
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
import { getMarkRange } from "@tiptap/core";
import { TableKit } from "@tiptap/extension-table";
import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import { TextSelection } from "@tiptap/pm/state";
import {
  type Editor,
  EditorContent,
  useEditor,
  useEditorState,
} from "@tiptap/react";
// Tiptap v3 moved the menu components to their own subpath export.
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { type ReactNode, useEffect, useRef, useState } from "react";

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

/// Both toolbars carry a Link button, so the panel has to know which one asked for it.
type LinkOwner = "toolbar" | "bubble";

/// `rel` is stored as the mark's attribute, so a link with no rel reads back as dofollow.
const relFromMark = (rel: string | null | undefined): LinkRel =>
  LINK_REL_OPTIONS.find(
    (option) => option !== "dofollow" && rel?.includes(option),
  ) ?? "dofollow";

export function RichTextEditor({
  body,
  onChange,
  showToolbar = true,
  size = "full",
  stickyTop = 0,
}: {
  body: Prisma.JsonValue;
  onChange: (document: Prisma.InputJsonValue) => void;
  /// A post or page body wants room to write in; a FAQ answer or an author bio is a sentence or
  /// two and should not open a half-screen canvas to hold them.
  size?: "full" | "compact";
  /// How far down the toolbar pins itself. Only a screen with its own sticky header has anything
  /// to clear; pinning to 78 where there is no header leaves the body scrolling through the gap
  /// above the toolbar, which reads as a toolbar floating in the middle of the text.
  /// A number for a fixed offset, or any CSS length — the post editor passes a custom property
  /// holding its measured header height, which changes as the header wraps.
  stickyTop?: number | string;
  /// Whether the pinned strip is drawn at all. Separate from `size` because the two compact
  /// consumers disagree: an author bio keeps a small strip, a FAQ answer is a plain box whose
  /// controls come from the bubble menu on selection.
  showToolbar?: boolean;
}) {
  // A FAQ answer is a sentence or two: across every answer in the database the only nodes are
  // paragraphs and text, and the only mark is bold. Table, image, lists, alignment and headings
  // offer it things it has never contained.
  const isCompact = size === "compact";
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  // Which toolbar owns the open link panel. A single boolean would open the panel under both.
  const [linkOpenIn, setLinkOpenIn] = useState<LinkOwner | null>(null);
  const openedForRange = useRef<string | undefined>(undefined);
  const [isImagePanelOpen, setIsImagePanelOpen] = useState(false);
  const imagePanelRef = useRef<HTMLDivElement>(null);
  const imageTriggerRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [imagePanelLeft, setImagePanelLeft] = useState(IMAGE_PANEL_MARGIN);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkRel, setLinkRel] = useState<LinkRel>("dofollow");
  const [isNewTab, setIsNewTab] = useState(false);

  const editor = useEditor({
    extensions: [
      // Link is configured here rather than added alongside: StarterKit already ships it, and a
      // second registration logs "Duplicate extension names found: ['link']" while leaving the
      // kit's defaults in charge — so options passed to a separate instance did nothing.
      //
      // The editor never navigates on click; an editor clicking a link means to edit it. Selecting
      // the link text is done by `handleClick` below rather than by the extension's own
      // `enableClickSelection`, which extends whatever the selection already is and so loses to
      // the caret ProseMirror places from the same click.
      StarterKit.configure({ link: { openOnClick: false } }),
      // Resizable because `table-layout: fixed` — which is what stops the table reflowing on
      // every keystroke — otherwise divides the width equally and leaves no way to change it.
      TableKit.configure({ table: { resizable: true } }),
      TextStyleKit,
      CmsImage,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    // Cloned first: the fill mutates, and `body` is a prop.
    content: body
      ? fillCaptionsFromAlt(structuredClone(body) as EditorNode)
      : undefined,
    // Rendering the editor on the server produces markup React then rejects on hydration.
    immediatelyRender: false,
    editorProps: {
      /**
       * Clicking a link selects the whole link. The range comes from the clicked position rather
       * than from the current selection, so it does not depend on whether ProseMirror has moved
       * the caret yet, and returning `true` claims the click so it is not collapsed straight back
       * to a caret.
       */
      handleClick: (view, pos) => {
        const linkMark = view.state.schema.marks.link;
        if (!linkMark) return false;

        const range = getMarkRange(view.state.doc.resolve(pos), linkMark);
        if (!range) return false;

        view.dispatch(
          view.state.tr.setSelection(
            TextSelection.create(view.state.doc, range.from, range.to),
          ),
        );

        return true;
      },
      attributes: {
        /**
         * A plain string, not cn(): Tiptap types this attribute as string and cn() may return
         * undefined.
         *
         * A full-size body is held to the width of the article column on the public post page —
         * 912px, which is `xl:max-w-352` (1408) less the page padding (48), the aside (23rem) and
         * the grid gap (5rem). The cover image's own `sizes` on that page states the same number.
         * 992 is that plus the 40px gutters, because `box-sizing` is border-box here: capping at
         * 912 would have left the content 832 and made every image narrower than the reader sees.
         * Uncapped, the body ran the full width of its panel and drew images far larger than a
         * reader ever sees them. A literal rather than a constant: Tailwind only emits an
         * arbitrary value it can read verbatim in a source file.
         *
         * A compact body is a FAQ answer or an author bio, not an article, so it takes the room
         * it is given rather than being centred inside an article's measure.
         */
        class: `prose prose-invert prose-sm focus:outline-none ${
          isCompact
            ? "min-h-[9rem] max-w-none px-5 py-4"
            : "mx-auto min-h-[520px] max-w-[992px] px-10 py-6"
        }`,
      },
    },
    // ProseMirror builds node attrs with `Object.create(null)`, and React will not serialise a
    // null-prototype object into a server action — it arrives as a client reference that throws
    // the moment Prisma reads it. The round trip gives every object an ordinary prototype.
    onUpdate: ({ editor: instance }) =>
      onChange(
        JSON.parse(JSON.stringify(instance.getJSON())) as Prisma.InputJsonValue,
      ),
  });

  // Moving the caret is a selection change and nothing else would re-render the toolbar, so the
  // active state has to come from the editor rather than from React state.
  /**
   * A popover has to close by going away, not only by pressing the button that opened it — left
   * open it covered the first lines of the article. The listener is bound to the whole document
   * because the click that dismisses it is, by definition, somewhere else; the wrapper holds the
   * trigger as well as the panel, so pressing the button again toggles rather than closing and
   * reopening in the same gesture.
   */
  useEffect(() => {
    if (!isImagePanelOpen) return;

    // The trigger is checked separately from the panel now that they are no longer nested, or
    // pressing the button would close and immediately reopen in the same gesture.
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !imagePanelRef.current?.contains(target) &&
        !imageTriggerRef.current?.contains(target)
      )
        setIsImagePanelOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsImagePanelOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isImagePanelOpen]);

  /**
   * Puts the image popover under the button that opens it, without letting it leave the toolbar.
   *
   * Its right edge lines up with the button's, which is what makes it read as belonging to that
   * button. On a narrow toolbar that would push its left edge off the side, so the result is
   * clamped — it slides inwards exactly as far as it must and no further.
   */
  const placeImagePanel = () => {
    const trigger = imageTriggerRef.current;
    const toolbar = toolbarRef.current;
    if (!trigger || !toolbar) return;

    const room = toolbar.clientWidth - IMAGE_PANEL_MARGIN * 2;
    const width = Math.min(IMAGE_PANEL_WIDTH, room);
    const alignedToButton = trigger.offsetLeft + trigger.offsetWidth - width;
    const furthestRight = toolbar.clientWidth - width - IMAGE_PANEL_MARGIN;

    setImagePanelLeft(
      Math.max(IMAGE_PANEL_MARGIN, Math.min(alignedToButton, furthestRight)),
    );
  };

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
            table: instance.isActive("table"),
            tableHeader: instance.isActive("tableHeader"),
            // Identifies the selection, so the link panel can close when the caret moves off the
            // text it was opened for.
            range: `${instance.state.selection.from}:${instance.state.selection.to}`,
            // The stored mark, so the picker can show what the caret is sitting in rather than a
            // fixed swatch that means nothing.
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

  /**
   * The panel belongs to the text it was opened for. Derived rather than closed by an effect: it
   * used to survive a click away and reopen over the next selection still holding the previous
   * link's URL and rel, so applying it wrote one selection's link onto another's.
   */
  const isLinkOpenFor = (owner: LinkOwner) =>
    linkOpenIn === owner && openedForRange.current === active?.range;

  if (!editor) return null;

  const setBlock = (id: string) => {
    if (id === "paragraph") return editor.chain().focus().setParagraph().run();

    editor
      .chain()
      .focus()
      .setHeading({ level: Number(id) as 1 | 2 | 3 | 4 | 5 })
      .run();
  };

  const openLinkPanel = (owner: LinkOwner) => {
    // Every field is read back, not just the href: otherwise the panel keeps the last link's
    // choices, so re-opening a nofollow link shows "dofollow" and applying silently downgrades it.
    const { href, rel, target } = editor.getAttributes("link");
    setLinkUrl(href ?? "");
    setLinkRel(relFromMark(rel));
    setIsNewTab(target === "_blank");
    openedForRange.current = active?.range;
    setLinkOpenIn((current) => (current === owner ? null : owner));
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

    setLinkOpenIn(null);
  };

  /// Removing is its own action rather than applying an empty URL — clearing a field is not an
  /// obvious way to ask for a link to be deleted.
  const removeLink = () => {
    editor.chain().focus().unsetLink().run();
    setLinkOpenIn(null);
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

  /**
   * Every control that acts on the current selection, rendered by both toolbars. The two used to
   * disagree — the bubble offered three marks and a link, the toolbar offered everything but the
   * link — which meant the answer to "can I do this here" depended on which one you were looking
   * at. Only Table and Image stay behind, because inserting a block is not something a selection
   * does to itself.
   */
  const controls = (owner: LinkOwner) => (
    <>
      {/* A heading is a block, not a mark: it changes what the paragraph *is*, so it cannot apply
          to part of one. Said here, because picking it with a word selected converts the whole
          paragraph and nothing else on the screen explained why. */}
      {!isCompact && (
        <>
          <SelectField
            className="w-auto min-w-32 py-1.5 font-semibold"
            hint="Applies to the whole paragraph"
            label="Block type"
            onChange={setBlock}
            options={BLOCKS.map((block) => ({
              id: block.id,
              label: block.label,
            }))}
            value={active?.block ?? "paragraph"}
          />
          <Divider />
        </>
      )}

      {marks}

      <ToolbarButton
        isActive={isLinkOpenFor(owner) || active?.link}
        label="Link"
        onPress={() => openLinkPanel(owner)}
      >
        <LinkIcon size={15} />
      </ToolbarButton>

      {!isCompact && (
        <>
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
      )}
    </>
  );

  const linkPanel = (owner: LinkOwner) =>
    isLinkOpenFor(owner) && (
      <LinkPanel
        canRemove={Boolean(active?.link)}
        isNewTab={isNewTab}
        onApply={applyLink}
        onNewTabChange={setIsNewTab}
        onRelChange={setLinkRel}
        onRemove={removeLink}
        onUrlChange={setLinkUrl}
        rel={linkRel}
        url={linkUrl}
      />
    );

  return (
    <div className="rounded-md border border-border/30 bg-overlay">
      {/* No strip on a FAQ answer: two sentences of plain text do not need a permanent bar above
          them, and selecting a word still raises the bubble menu with the same controls. */}
      {showToolbar && (
        <div
          className="sticky z-10 rounded-t-md border-border/30 border-b bg-background/80 backdrop-blur"
          ref={toolbarRef}
          style={{ top: stickyTop }}
        >
          <div className="flex flex-wrap items-center gap-1 px-3 py-2">
            {controls("toolbar")}

            {/* A table or an image in a bio is not something the site would render, so a compact
                strip stops at the marks and the link. */}
            {!isCompact && (
              <>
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

                <div ref={imageTriggerRef}>
                  <ToolbarButton
                    isActive={isImagePanelOpen}
                    label="Insert image"
                    onPress={() => {
                      // Placed before it opens, so it never renders in the wrong spot first.
                      if (!isImagePanelOpen) placeImagePanel();
                      setIsImagePanelOpen((open) => !open);
                    }}
                  >
                    {isUploading ? (
                      <SpinnerIcon className="animate-spin" size={15} />
                    ) : (
                      <ImageIcon size={15} />
                    )}
                    <span className="font-semibold text-xs">Image</span>
                  </ToolbarButton>
                </div>
              </>
            )}
          </div>

          {linkPanel("toolbar")}

          {/* A row of the toolbar rather than a floating menu. A floating menu is positioned
              against the caret and clamped to the viewport, not to the editor, so it hung out over
              the sidebar; here it simply cannot leave, and wraps to a second row when the editor
              is too narrow for one. It also has nothing to follow — these act on the whole table,
              not on the cell the caret happens to be in. */}
          {active?.table && (
            <div className="border-border/30 border-t px-3 py-2">
              <TableControls
                editor={editor}
                isInHeaderRow={!!active?.tableHeader}
              />
            </div>
          )}

          {/* A child of the toolbar so its offset can be clamped to the toolbar's width, but
              placed under the button it belongs to. Anchored to the button alone it ran off the
              left on a narrow window; anchored to the toolbar's edge it sat far from the button on
              a wide one. `placeImagePanel` is the compromise: under the button, moved inwards only
              as far as staying inside the toolbar requires. */}
          {isImagePanelOpen && (
            <div ref={imagePanelRef}>
              <ImagePanel
                left={imagePanelLeft}
                onPickFile={() => imageInputRef.current?.click()}
                onUrl={(url) => {
                  editor.chain().focus().setImage({ src: url }).run();
                  setIsImagePanelOpen(false);
                }}
              />
            </div>
          )}
        </div>
      )}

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
            setIsImagePanelOpen(false);
          } finally {
            setIsUploading(false);
          }
        }}
        ref={imageInputRef}
        type="file"
      />

      {/* An image gets its own popup rather than borrowing the text one — bold and alignment mean
          nothing to a picture. Two menus need distinct plugin keys or they fight over the same
          ProseMirror plugin slot. */}
      <BubbleMenu
        editor={editor}
        pluginKey="imageBubbleMenu"
        shouldShow={({ editor: instance }) => instance.isActive("image")}
      >
        <div className="relative z-20">
          <ImageControls editor={editor} />
        </div>
      </BubbleMenu>

      <BubbleMenu
        editor={editor}
        pluginKey="textBubbleMenu"
        shouldShow={({ editor: instance, from, to }) =>
          from !== to &&
          !instance.isActive("image") &&
          !instance.isActive("table")
        }
      >
        {/* Above the sticky toolbar's z-10, or a selection near the top of the document opens the
            menu behind it. Wraps rather than overflows: it carries the same controls as the
            toolbar now, which is wider than some viewports. */}
        <div className="relative z-20 flex max-w-xl flex-col rounded-lg border border-border/60 bg-overlay shadow-black/50 shadow-xl">
          <div className="flex flex-wrap items-center gap-1 p-1.5">
            {controls("bubble")}
          </div>

          {linkPanel("bubble")}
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
 * The bar under the A shows what the caret is actually sitting in. It used to be a fixed grey,
 * which made the control the one thing on the toolbar that could not tell you its own state.
 */
function ColorPicker({
  activeColor,
  editor,
}: {
  activeColor: string | null;
  editor: Editor;
}) {
  const [isOpen, setIsOpen] = useState(false);

  // Migrated posts carry hex the palette never offered, so an unrecognised colour is painted as
  // itself rather than reported as Body.
  const selected = EDITOR_TEXT_COLORS.find(
    (color) => color.value === activeColor,
  );

  return (
    <div className="relative">
      <ToolbarButton
        isActive={isOpen}
        label={`Text colour${selected ? `: ${selected.label}` : ""}`}
        onPress={() => setIsOpen((open) => !open)}
      >
        <span className="font-bold text-xs">A</span>
        <span
          className="h-1 w-3.5 rounded-sm"
          style={{ background: selected?.swatch ?? activeColor ?? undefined }}
        />
      </ToolbarButton>

      {isOpen && (
        <div className="absolute top-9 left-0 z-20 flex gap-1 rounded-lg border border-border/60 bg-overlay p-1.5 shadow-black/50 shadow-xl">
          {EDITOR_TEXT_COLORS.map((color) => (
            <button
              aria-label={color.label}
              className={cn(
                "size-6 rounded-md border-2 transition-colors",
                color.value === activeColor
                  ? "border-accent"
                  : "border-border/50 hover:border-border",
              )}
              key={color.label}
              onClick={() => {
                if (color.value)
                  editor.chain().focus().setColor(color.value).run();
                else editor.chain().focus().unsetColor().run();
                setIsOpen(false);
              }}
              style={{ background: color.swatch }}
              title={color.label}
              type="button"
            />
          ))}
        </div>
      )}
    </div>
  );
}

/// The href plus the three things that decide what the link means to a crawler. Rendered under
/// whichever toolbar opened it, so both offer the same panel rather than one deferring to the
/// other's.
/**
 * Two ways in, because an image is as often already hosted as it is on disk: the migrated articles
 * point at the blog bucket, and re-uploading one of those to place it again would store a second
 * copy of a file the bucket already has. The featured-image and avatar fields have always taken
 * both; the body was the one place that insisted on a file.
 */
function ImagePanel({
  left,
  onPickFile,
  onUrl,
}: {
  /// Worked out by `placeImagePanel` from the button this belongs to.
  left: number;
  onPickFile: () => void;
  onUrl: (url: string) => void;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const urlRef = useRef<HTMLInputElement>(null);
  // Focused on mount: the panel opens on a deliberate click and exists to take an address, so
  // landing anywhere but the field wastes a keystroke. Mirrors LinkPanel.
  useEffect(() => urlRef.current?.focus(), []);

  /**
   * Checked before it goes in, because a bad address does not fail loudly — it inserts an image
   * node with nothing to draw, which reads as an empty frame asking for a caption rather than as
   * an error, and publishes exactly like that.
   *
   * Two gates. The address has to be a real http(s) URL, which is what rejects a sentence typed
   * into the box. Then it has to actually load: a plausible URL with a typo in it passes every
   * pattern test ever written and still leaves a broken picture in the article.
   */
  const insert = async () => {
    const value = url.trim();
    if (!value) return;

    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      setError("That is not a URL. Paste a full address, or upload the file.");
      return;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      setError("Only http and https addresses can be used.");
      return;
    }

    setError(null);
    setIsChecking(true);
    const loads = await new Promise<boolean>((resolve) => {
      const probe = new Image();
      probe.onload = () => resolve(true);
      probe.onerror = () => resolve(false);
      probe.src = value;
    });
    setIsChecking(false);

    if (!loads) {
      setError(
        "Nothing loaded from that address — check it, or upload the file.",
      );
      return;
    }

    onUrl(value);
  };

  return (
    // `left` is measured rather than a class, because it depends on where the button sits in a
    // toolbar that wraps. `max-w` still guards the case where the toolbar is narrower than the
    // panel's natural width.
    <div
      className="absolute top-full z-30 mt-1.5 flex w-72 max-w-[calc(100%-1rem)] flex-col gap-2 rounded-lg border border-border/60 bg-overlay p-2.5 shadow-black/50 shadow-xl"
      style={{ left }}
    >
      <input
        aria-label="Image URL"
        className={cn(
          "rounded-md border bg-background px-2.5 py-1.5 text-foreground text-xs outline-none",
          error
            ? "border-danger/70"
            : "border-border/50 focus:border-accent/70",
        )}
        onChange={(event) => {
          setUrl(event.target.value);
          // Cleared as soon as the address changes: an error about the previous value sitting
          // under a field they have already corrected reads as a refusal of the new one.
          setError(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            insert();
          }
        }}
        placeholder="https://…"
        ref={urlRef}
        value={url}
      />

      {error && <p className="text-[11px] text-danger">{error}</p>}

      <div className="flex items-center gap-1.5">
        <button
          className="rounded-md border border-accent bg-accent px-2.5 py-1.5 font-bold text-accent-foreground text-[11px] transition-colors hover:bg-accent-hover disabled:opacity-40"
          disabled={!url.trim() || isChecking}
          onClick={insert}
          type="button"
        >
          {isChecking ? "Checking…" : "Insert"}
        </button>
        <span className="text-[11px] text-foreground/30">or</span>
        <button
          className="rounded-md border border-border/50 px-2.5 py-1.5 font-bold text-[11px] text-foreground/70 transition-colors hover:border-accent/40 hover:text-foreground"
          onClick={onPickFile}
          type="button"
        >
          Upload a file
        </button>
      </div>
    </div>
  );
}

function LinkPanel({
  canRemove,
  isNewTab,
  onApply,
  onNewTabChange,
  onRelChange,
  onRemove,
  onUrlChange,
  rel,
  url,
}: {
  canRemove: boolean;
  isNewTab: boolean;
  onApply: () => void;
  onNewTabChange: (isNewTab: boolean) => void;
  onRelChange: (rel: LinkRel) => void;
  onRemove: () => void;
  onUrlChange: (url: string) => void;
  rel: LinkRel;
  url: string;
}) {
  // Focused on mount rather than with `autoFocus`: the panel exists to take a URL and opens on a
  // deliberate click, so landing anywhere but the field is a wasted keystroke.
  const urlRef = useRef<HTMLInputElement>(null);
  useEffect(() => urlRef.current?.focus(), []);

  return (
    <div className="flex w-95 max-w-full flex-col gap-2 border-border/50 border-t p-2.5">
      <input
        aria-label="Link URL"
        className="rounded-md border border-border/50 bg-background px-2.5 py-1.5 text-foreground text-xs outline-none focus:border-accent/70"
        onChange={(event) => onUrlChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onApply();
          }
        }}
        placeholder="https:// or /mm2/value-list"
        ref={urlRef}
        value={url}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        {LINK_REL_OPTIONS.map((option) => (
          <button
            className={cn(
              "rounded-md border px-2 py-1 font-bold text-[11px] transition-colors",
              rel === option
                ? "border-accent/60 bg-accent/15 text-accent"
                : "border-border/50 text-foreground/60 hover:text-foreground",
            )}
            key={option}
            onClick={() => onRelChange(option)}
            type="button"
          >
            {option}
          </button>
        ))}
        <label className="ms-auto flex items-center gap-1.5 text-[11px] text-foreground/60">
          <input
            checked={isNewTab}
            onChange={(event) => onNewTabChange(event.target.checked)}
            type="checkbox"
          />
          New tab
        </label>
      </div>
      <div className="flex items-center justify-end gap-2">
        {canRemove && (
          <button
            className="rounded-md border border-border/50 px-3 py-1.5 font-bold text-[11px] text-foreground/70 transition-colors hover:border-danger/50 hover:text-danger"
            onClick={onRemove}
            type="button"
          >
            Remove link
          </button>
        )}
        <button
          className={cn(
            "rounded-md border px-3 py-1.5 font-bold text-[11px] transition-colors",
            url.trim()
              ? "border-accent bg-accent text-accent-foreground"
              : "cursor-not-allowed border-border/50 text-foreground/30",
          )}
          disabled={!url.trim()}
          onClick={onApply}
          type="button"
        >
          Apply
        </button>
      </div>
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
