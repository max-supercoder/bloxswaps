import {
  DEFAULT_IMAGE_ALIGNMENT,
  DEFAULT_IMAGE_SIZE,
} from "@cms/constants/editor";
import Image from "@tiptap/extension-image";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ImageNodeView } from "./ImageNodeView";

/**
 * Tiptap's image node plus the layout an editor picks, and a node view so those choices are
 * visible where they are made. A bare `<img>` would store a size the editor cannot see and a
 * caption with nowhere to type it.
 */
export const CmsImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      size: { default: DEFAULT_IMAGE_SIZE },
      align: { default: DEFAULT_IMAGE_ALIGNMENT },
      caption: { default: null },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },
});

/// A Tiptap JSON node, as far as the walk below cares.
export interface EditorNode {
  type?: string;
  attrs?: { alt?: unknown; caption?: unknown };
  content?: EditorNode[];
}

/**
 * Fills every image's caption from its alt text as the document loads. A post migrated from
 * Contentful arrives with alt written and no caption at all, so without this an image that has a
 * caption looks exactly like one that does not until it is clicked. Mutates — hand it a clone.
 * Only `null` is filled: `""` is a caption somebody emptied on purpose.
 */
export function fillCaptionsFromAlt(node: EditorNode): EditorNode {
  const attrs = node.attrs;
  if (node.type === "image" && attrs && attrs.caption == null && attrs.alt) {
    attrs.caption = attrs.alt;
  }
  node.content?.forEach(fillCaptionsFromAlt);

  return node;
}
