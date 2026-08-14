import type { Route } from "next";
import Link from "next/link";

export interface BlogTagLink {
  slug: string;
  title: string;
  href: string;
}

interface BlogTagsProps {
  tags: BlogTagLink[];
  label: string;
}

export default function BlogTags({ tags, label }: BlogTagsProps) {
  if (tags.length === 0) return null;

  return (
    <div className="mt-5 flex flex-wrap items-center justify-center gap-x-1 gap-y-2">
      <span className="me-2 text-xs font-semibold uppercase tracking-wider text-white/35">
        {label}
      </span>
      {tags.map((tag) => (
        <Link
          key={tag.slug}
          href={tag.href as Route}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white/70 transition-colors hover:bg-white/5 hover:text-white"
        >
          <span className="text-white/30">#</span>
          {tag.title}
        </Link>
      ))}
    </div>
  );
}
