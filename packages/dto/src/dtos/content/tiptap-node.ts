/**
 * The shape of a Tiptap document as it crosses the wire. Post bodies, page bodies and FAQ answers
 * are all stored as Tiptap JSON, so the renderer and every DTO that carries one share this rather
 * than each restating it — the renderer used to declare it locally while callers cast back to it,
 * which let the payload and the renderer drift apart silently.
 */
export interface TiptapMark {
  type: string;
  attrs?: Record<string, unknown> | null;
}

export interface TiptapNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown> | null;
  content?: TiptapNode[];
  marks?: TiptapMark[];
}
