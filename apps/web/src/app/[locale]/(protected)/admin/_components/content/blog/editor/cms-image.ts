import { DEFAULT_IMAGE_ALIGNMENT, DEFAULT_IMAGE_SIZE } from "@bloxswaps/common";
import Image from "@tiptap/extension-image";

/**
 * Tiptap's image node plus the layout an editor picks. The values land in the document JSON as
 * `attrs.size` / `attrs.align` / `attrs.caption`, which is exactly what TiptapRenderer reads —
 * they are not rendered into HTML here because the public site never parses the editor's markup.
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
});
