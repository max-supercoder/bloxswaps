"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_s3_1 = require("@aws-sdk/client-s3");
const client_1 = require("@bloxswaps/database/client");
const CONTENTFUL_IMAGE_HOST = "images.ctfassets.net";
const KEY_PREFIX = "blog";
const CACHE_CONTROL = "public, max-age=31536000, immutable";
const CONTENT_TYPES = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    avif: "image/avif",
};
function requireEnv(key) {
    const value = process.env[key];
    if (!value)
        throw new Error(`${key} is not set — add it to apps/api/.env`);
    return value;
}
const BUCKET = requireEnv("S3_BUCKET");
const PUBLIC_URL = requireEnv("S3_PUBLIC_URL").replace(/\/+$/, "");
const s3 = new client_s3_1.S3Client({
    region: requireEnv("AWS_REGION"),
    credentials: {
        accessKeyId: requireEnv("AWS_ACCESS_KEY_ID"),
        secretAccessKey: requireEnv("AWS_SECRET_ACCESS_KEY"),
    },
});
const isContentfulImage = (url) => {
    if (!url)
        return false;
    try {
        return new URL(url).hostname === CONTENTFUL_IMAGE_HOST;
    }
    catch {
        return false;
    }
};
function toObjectKey(url) {
    const segments = new URL(url).pathname.split("/").filter(Boolean);
    const filename = decodeURIComponent(segments.at(-1) ?? "image");
    const assetId = segments.at(-3) ?? "asset";
    return `${KEY_PREFIX}/${assetId}/${filename}`;
}
const contentTypeFor = (key, fallback) => CONTENT_TYPES[key.split(".").pop()?.toLowerCase() ?? ""] ??
    fallback ??
    "application/octet-stream";
async function alreadyUploaded(key) {
    try {
        await s3.send(new client_s3_1.HeadObjectCommand({ Bucket: BUCKET, Key: key }));
        return true;
    }
    catch {
        return false;
    }
}
async function rehost(url) {
    const key = toObjectKey(url);
    const publicUrl = `${PUBLIC_URL}/${key}`;
    if (await alreadyUploaded(key))
        return publicUrl;
    const response = await fetch(url);
    if (!response.ok)
        throw new Error(`Download failed ${response.status} for ${url}`);
    const body = new Uint8Array(await response.arrayBuffer());
    await s3.send(new client_s3_1.PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: body,
        ContentType: contentTypeFor(key, response.headers.get("content-type")),
        CacheControl: CACHE_CONTROL,
    }));
    return publicUrl;
}
function rewriteBody(node, urlMap) {
    let changed = false;
    if (node.type === "image" && typeof node.attrs?.src === "string") {
        const replacement = urlMap.get(node.attrs.src);
        if (replacement) {
            node.attrs.src = replacement;
            changed = true;
        }
    }
    for (const child of node.content ?? [])
        if (rewriteBody(child, urlMap))
            changed = true;
    return changed;
}
function collectImageSrcs(node, into) {
    if (node.type === "image" && isContentfulImage(node.attrs?.src))
        into.add(node.attrs?.src);
    for (const child of node.content ?? [])
        collectImageSrcs(child, into);
}
async function main() {
    const isDryRun = process.argv.includes("--dry-run");
    const posts = await client_1.prisma.post.findMany({
        select: { id: true, featuredImageUrl: true },
    });
    const translations = await client_1.prisma.postTranslation.findMany({
        select: { id: true, postId: true, locale: true, body: true },
    });
    const sources = new Set();
    for (const post of posts)
        if (isContentfulImage(post.featuredImageUrl))
            sources.add(post.featuredImageUrl);
    for (const translation of translations)
        collectImageSrcs(translation.body, sources);
    console.log(`posts: ${posts.length}  translations: ${translations.length}`);
    console.log(`distinct Contentful images: ${sources.size}`);
    if (isDryRun) {
        console.log("\n--dry-run: nothing will be uploaded or written\n");
        for (const url of sources)
            console.log(`  ${url}\n    -> ${toObjectKey(url)}`);
        return;
    }
    const urlMap = new Map();
    const failures = [];
    let done = 0;
    for (const url of sources) {
        try {
            urlMap.set(url, await rehost(url));
        }
        catch (error) {
            failures.push(`${url} — ${error.message}`);
        }
        done++;
        if (done % 10 === 0 || done === sources.size)
            console.log(`  uploaded ${done}/${sources.size}`);
    }
    let postsUpdated = 0;
    for (const post of posts) {
        const replacement = post.featuredImageUrl
            ? urlMap.get(post.featuredImageUrl)
            : undefined;
        if (!replacement)
            continue;
        await client_1.prisma.post.update({
            where: { id: post.id },
            data: { featuredImageUrl: replacement },
        });
        postsUpdated++;
    }
    let translationsUpdated = 0;
    for (const translation of translations) {
        const body = translation.body;
        if (!rewriteBody(body, urlMap))
            continue;
        await client_1.prisma.postTranslation.update({
            where: { id: translation.id },
            data: { body: body },
        });
        translationsUpdated++;
    }
    console.log("\n=== re-host report ===");
    console.log(`images uploaded or already present: ${urlMap.size}`);
    console.log(`posts rewritten:                    ${postsUpdated}`);
    console.log(`translations rewritten:             ${translationsUpdated}`);
    if (failures.length) {
        console.log(`\nfailed (${failures.length}) — re-run to retry, nothing was rewritten for these:`);
        for (const failure of failures)
            console.log(`  ${failure}`);
    }
    const remaining = await client_1.prisma.post.count({
        where: { featuredImageUrl: { contains: CONTENTFUL_IMAGE_HOST } },
    });
    console.log(`\nposts still pointing at Contentful: ${remaining}`);
}
main()
    .catch((error) => {
    console.error(error);
    process.exitCode = 1;
})
    .finally(() => client_1.prisma.$disconnect());
//# sourceMappingURL=rehost-images.js.map