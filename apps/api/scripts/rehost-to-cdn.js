"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@bloxswaps/database/client");
const FROM = requireEnv("S3_PUBLIC_URL").replace(/\/+$/, "");
const TO = requireEnv("CDN_PUBLIC_URL").replace(/\/+$/, "");
function requireEnv(key) {
    const value = process.env[key];
    if (!value)
        throw new Error(`${key} is not set — add it to apps/api/.env`);
    return value;
}
const swap = (url) => url?.startsWith(`${FROM}/`) ? `${TO}${url.slice(FROM.length)}` : null;
function rewriteBody(node) {
    let changed = false;
    if (node.type === "image" && typeof node.attrs?.src === "string") {
        const next = swap(node.attrs.src);
        if (next) {
            node.attrs.src = next;
            changed = true;
        }
    }
    for (const child of node.content ?? [])
        if (rewriteBody(child))
            changed = true;
    return changed;
}
async function main() {
    const isApply = process.argv.includes("--apply");
    if (FROM === TO)
        throw new Error("S3_PUBLIC_URL and CDN_PUBLIC_URL match");
    console.log(`${FROM}\n  -> ${TO}\n`);
    const [posts, postBodies, pageBodies, categories, authors] = await client_1.prisma.$transaction([
        client_1.prisma.post.findMany({ select: { id: true, featuredImageUrl: true } }),
        client_1.prisma.postTranslation.findMany({ select: { id: true, body: true } }),
        client_1.prisma.pageTranslation.findMany({ select: { id: true, body: true } }),
        client_1.prisma.category.findMany({
            select: { id: true, featuredImageUrl: true, iconUrl: true },
        }),
        client_1.prisma.author.findMany({ select: { id: true, avatarUrl: true } }),
    ]);
    const counts = {
        posts: 0,
        postBodies: 0,
        pageBodies: 0,
        categories: 0,
        authors: 0,
    };
    for (const post of posts) {
        const featuredImageUrl = swap(post.featuredImageUrl);
        if (!featuredImageUrl)
            continue;
        counts.posts++;
        if (isApply)
            await client_1.prisma.post.update({
                where: { id: post.id },
                data: { featuredImageUrl },
            });
    }
    for (const row of postBodies) {
        const body = row.body;
        if (!body || !rewriteBody(body))
            continue;
        counts.postBodies++;
        if (isApply)
            await client_1.prisma.postTranslation.update({
                where: { id: row.id },
                data: { body: body },
            });
    }
    for (const row of pageBodies) {
        const body = row.body;
        if (!body || !rewriteBody(body))
            continue;
        counts.pageBodies++;
        if (isApply)
            await client_1.prisma.pageTranslation.update({
                where: { id: row.id },
                data: { body: body },
            });
    }
    for (const category of categories) {
        const featuredImageUrl = swap(category.featuredImageUrl);
        const iconUrl = swap(category.iconUrl);
        if (!featuredImageUrl && !iconUrl)
            continue;
        counts.categories++;
        if (isApply)
            await client_1.prisma.category.update({
                where: { id: category.id },
                data: {
                    ...(featuredImageUrl ? { featuredImageUrl } : {}),
                    ...(iconUrl ? { iconUrl } : {}),
                },
            });
    }
    for (const author of authors) {
        const avatarUrl = swap(author.avatarUrl);
        if (!avatarUrl)
            continue;
        counts.authors++;
        if (isApply)
            await client_1.prisma.author.update({
                where: { id: author.id },
                data: { avatarUrl },
            });
    }
    console.log(counts);
    console.log(isApply
        ? "\nDone. Publish anything, or restart the web app, to clear its cached pages."
        : "\nDry run — pass --apply to write these changes.");
    await client_1.prisma.$disconnect();
}
void main();
//# sourceMappingURL=rehost-to-cdn.js.map