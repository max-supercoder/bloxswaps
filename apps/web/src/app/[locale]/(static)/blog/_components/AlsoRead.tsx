import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import type { CategoryPostItem } from "../_utils/types";

interface AlsoReadProps {
  posts: CategoryPostItem[];
  locale: string;
  localePrefix: string;
  title: string;
}

export default function AlsoRead({
  posts,
  locale,
  localePrefix,
  title,
}: AlsoReadProps) {
  return (
    <section className="bg-dark-blue-two border border-blueGrey/10 rounded-xl p-6">
      <h2 className="text-xl font-bold mb-4 text-white">{title}</h2>
      <ul className="divide-y divide-blueGrey/20">
        {posts.map((post) => (
          <li key={post.sys.id} className="py-4 first:pt-0 last:pb-0">
            <article className="group relative flex items-start gap-3">
              {post.image?.url && (
                <div className="relative w-20 h-16 shrink-0 overflow-hidden rounded-lg">
                  <Image
                    fill
                    alt={post.image.title || post.title || ""}
                    className="object-contain transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                    sizes="80px"
                    src={post.image.url}
                  />
                </div>
              )}
              <div className="min-w-0">
                <h3 className="text-sm font-medium leading-snug line-clamp-2">
                  <Link
                    className="text-white group-hover:text-accent-hover transition-colors duration-300 after:absolute after:inset-0"
                    href={`/${localePrefix}blog/${post.slug}` as Route}
                  >
                    {post.title}
                  </Link>
                </h3>
                {post.sys.firstPublishedAt && (
                  <p className="text-xs text-white/50 mt-1">
                    <time dateTime={post.sys.firstPublishedAt}>
                      {new Date(post.sys.firstPublishedAt).toLocaleDateString(
                        locale,
                        { year: "numeric", month: "short", day: "numeric" },
                      )}
                    </time>
                  </p>
                )}
              </div>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
