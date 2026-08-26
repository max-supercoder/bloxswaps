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
