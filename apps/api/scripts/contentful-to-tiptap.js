"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createConversionReport = void 0;
exports.contentfulToTiptap = contentfulToTiptap;
const BLOCK_MAP = {
    paragraph: "paragraph",
    "unordered-list": "bulletList",
    "ordered-list": "orderedList",
    "list-item": "listItem",
    blockquote: "blockquote",
    hr: "horizontalRule",
    table: "table",
    "table-row": "tableRow",
    "table-cell": "tableCell",
    "table-header-cell": "tableHeader",
};
const MARK_MAP = {
    bold: "bold",
    italic: "italic",
    underline: "underline",
    code: "code",
};
const HEADING_PATTERN = /^heading-([1-6])$/;
const createConversionReport = () => ({
    unhandledNodeTypes: new Map(),
    missingAssets: 0,
    missingEntries: 0,
    embeddedEntries: 0,
});
exports.createConversionReport = createConversionReport;
const toPlainText = (node) => {
    if (node.nodeType === "text")
        return node.value ?? "";
    return (node.content ?? []).map(toPlainText).join("");
};
const convertText = (node) => {
    const text = node.value ?? "";
    if (!text)
        return null;
    const marks = (node.marks ?? [])
        .map((mark) => MARK_MAP[mark.type])
        .filter(Boolean)
        .map((type) => ({ type }));
    return marks.length ? { type: "text", text, marks } : { type: "text", text };
};
const convertHyperlink = (node, href, links, report) => {
    const children = convertChildren(node, links, report);
    const linkMark = { type: "link", attrs: { href } };
    for (const child of children) {
        if (child.type !== "text")
            continue;
        child.marks = [...(child.marks ?? []), linkMark];
    }
    return children;
};
const convertAsset = (node, links, report) => {
    const id = node.data?.target?.sys?.id;
    const asset = id ? links.assets.get(id) : undefined;
    if (!asset) {
        report.missingAssets++;
        return null;
    }
    return {
        type: "image",
        attrs: {
            src: asset.url,
            alt: asset.description || asset.title || "",
            title: asset.title || null,
            width: asset.width ?? null,
            height: asset.height ?? null,
        },
    };
};
const convertEmbeddedEntry = (node, links, report) => {
    const id = node.data?.target?.sys?.id;
    const entry = id ? links.entries.get(id) : undefined;
    if (!entry) {
        report.missingEntries++;
        return null;
    }
    report.embeddedEntries++;
    const label = entry.content?.json ? toPlainText(entry.content.json) : "";
    const href = entry.url ?? "";
    if (!href && !label)
        return null;
    return {
        type: "paragraph",
        content: [
            {
                type: "text",
                text: label || href,
                marks: href ? [{ type: "link", attrs: { href } }] : undefined,
            },
        ],
    };
};
function convertChildren(node, links, report) {
    return (node.content ?? []).flatMap((child) => convertNode(child, links, report));
}
function convertNode(node, links, report) {
    if (node.nodeType === "text") {
        const text = convertText(node);
        return text ? [text] : [];
    }
    if (node.nodeType === "hyperlink")
        return convertHyperlink(node, node.data?.uri ?? "", links, report);
    if (node.nodeType === "entry-hyperlink" ||
        node.nodeType === "asset-hyperlink")
        return convertChildren(node, links, report);
    if (node.nodeType === "embedded-asset-block") {
        const image = convertAsset(node, links, report);
        return image ? [image] : [];
    }
    if (node.nodeType === "embedded-entry-block" ||
        node.nodeType === "embedded-entry-inline") {
        const entry = convertEmbeddedEntry(node, links, report);
        return entry ? [entry] : [];
    }
    const heading = HEADING_PATTERN.exec(node.nodeType);
    if (heading)
        return [
            {
                type: "heading",
                attrs: { level: Number(heading[1]) },
                content: convertChildren(node, links, report),
            },
        ];
    const mapped = BLOCK_MAP[node.nodeType];
    if (!mapped) {
        report.unhandledNodeTypes.set(node.nodeType, (report.unhandledNodeTypes.get(node.nodeType) ?? 0) + 1);
        return convertChildren(node, links, report);
    }
    if (mapped === "horizontalRule")
        return [{ type: "horizontalRule" }];
    return [{ type: mapped, content: convertChildren(node, links, report) }];
}
function contentfulToTiptap(document, links, report) {
    const content = convertChildren(document, links, report);
    return {
        type: "doc",
        content: content.length ? content : [{ type: "paragraph" }],
    };
}
//# sourceMappingURL=contentful-to-tiptap.js.map