import { listTags } from "@cms/lib/admin/tags";
import { TagsTable } from "./_components/TagsTable";

/**
 * Tags are the only content here with no copy of their own — a name and a URL, shared by every
 * language. That is why they get a list rather than an editor, and why renaming one is the whole
 * of editing one.
 */
export default async function TagsPage() {
  const tags = await listTags();
  const used = tags.filter((tag) => tag._count.posts > 0).length;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-bold text-2xl">Tags</h1>
        <p className="mt-1 max-w-xl text-foreground/50 text-xs">
          Each one is a page on the site at /blog/tag/. Applied to posts from
          the post editor; created and renamed here.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs">
        <span className="font-bold text-foreground tabular-nums">
          {tags.length}
        </span>
        <span className="text-foreground/50">
          tag{tags.length === 1 ? "" : "s"}
        </span>
        <span aria-hidden className="mx-1.5 text-foreground/20">
          ·
        </span>
        <span className="font-bold text-foreground/80 tabular-nums">
          {used}
        </span>
        <span className="text-foreground/50">in use</span>
      </div>

      <TagsTable tags={tags} />
    </div>
  );
}
