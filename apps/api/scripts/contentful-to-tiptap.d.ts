import type { TiptapNode } from "../src/modules/content/tiptap";
export interface ContentfulNode {
    nodeType: string;
    value?: string;
    data?: {
        uri?: string;
        target?: {
            sys?: {
                id?: string;
            };
        };
    };
    marks?: {
        type: string;
    }[];
    content?: ContentfulNode[];
}
export interface ContentfulAsset {
    sys: {
        id: string;
    };
    url: string;
    title?: string | null;
    description?: string | null;
    width?: number | null;
    height?: number | null;
}
export interface ContentfulEmbeddedEntry {
    sys: {
        id: string;
    };
    __typename?: string;
    url?: string | null;
    content?: {
        json: ContentfulNode;
    } | null;
}
export interface RichTextLinks {
    assets: Map<string, ContentfulAsset>;
    entries: Map<string, ContentfulEmbeddedEntry>;
}
export interface ConversionReport {
    unhandledNodeTypes: Map<string, number>;
    missingAssets: number;
    missingEntries: number;
    embeddedEntries: number;
}
export declare const createConversionReport: () => ConversionReport;
export declare function contentfulToTiptap(document: ContentfulNode, links: RichTextLinks, report: ConversionReport): TiptapNode;
