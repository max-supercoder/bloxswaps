export interface TiptapNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown> | null;
  content?: TiptapNode[];
  marks?: unknown[];
}

const isTextNode = (node: TiptapNode) =>
  node.type === "text" && typeof node.text === "string" && node.text.length > 0;

const hasDirectText = (node: TiptapNode) =>
  Boolean(node.content?.some(isTextNode));

/**
 * Groups a document's text nodes by their nearest text-bearing block, so a
 * paragraph reaches DeepL as one sentence rather than as fragments split at
 * every bold or link mark. Node identity is preserved — callers write the
 * translation straight back onto the same objects.
 */
export function collectTextGroups(root: TiptapNode): TiptapNode[][] {
  const groups: TiptapNode[][] = [];

  const visit = (node: TiptapNode) => {
    if (!node.content?.length) return;

    if (hasDirectText(node)) {
      const texts: TiptapNode[] = [];
      const gather = (child: TiptapNode) => {
        if (isTextNode(child)) texts.push(child);
        child.content?.forEach(gather);
      };
      node.content.forEach(gather);
      if (texts.length) groups.push(texts);
      return;
    }

    node.content.forEach(visit);
  };

  visit(root);
  return groups;
}

/**
 * Image nodes carrying translatable text. Both live in `attrs` rather than in text nodes, so
 * `collectTextGroups` never sees them: alt matters for accessibility and image search, and a
 * caption is body copy the reader sees. The image itself — src and layout — is left alone.
 */
export function collectImageNodes(
  root: TiptapNode,
  attr: "alt" | "caption",
): TiptapNode[] {
  const images: TiptapNode[] = [];

  const visit = (node: TiptapNode) => {
    if (
      node.type === "image" &&
      typeof node.attrs?.[attr] === "string" &&
      (node.attrs[attr] as string).length > 0
    )
      images.push(node);
    node.content?.forEach(visit);
  };

  visit(root);
  return images;
}

export function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    chunks.push(items.slice(i, i + size));
  return chunks;
}
