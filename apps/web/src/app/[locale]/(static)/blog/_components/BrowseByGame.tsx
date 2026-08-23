import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import type { Author } from "@web/src/lib/contentful/__generated/sdk";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { PostByline } from "./PostByline";

export interface BrowseByGamePost {
  id: string;
  href: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  imageAlt: string;
  date?: string | null;
  authorName?: Author["name"];
  authorHref?: Route | null;
}

export interface BrowseByGameGroup {
  slug: string;
  title: string;
  href: string;
  iconUrl?: string | null;
  count: number;
  posts: BrowseByGamePost[];
}

interface BrowseByGameProps {
  groups: BrowseByGameGroup[];
  locale: string;
  heading: React.ReactNode;
  articleCountLabel: (count: number) => string;
}

export default function BrowseByGame({
  groups,
  locale,
  heading,
  articleCountLabel,
}: BrowseByGameProps) {
  return (
    <section>
      <h2 className="text-2xl sm:text-3xl font-bold text-white mb-8">
        {heading}
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-8">
        {groups.map((group) => (
          <div key={group.slug} className="flex flex-col gap-3">
            <Link
              href={group.href as Route}
              className="group flex items-center gap-4 p-4 rounded-xl bg-dark-blue-two border border-blueGrey/10 hover:border-accent/30 transition-colors duration-200"
            >
              <span className="relative shrink-0 h-11 w-11 rounded-lg overflow-hidden bg-black/30 flex items-center justify-center">
                {group.iconUrl ? (
                  <Image
                    fill
                    alt={group.title}
                    className="object-cover"
                    sizes="44px"
                    src={group.iconUrl}
                  />
                ) : (
                  <span className="text-lg font-bold text-white/70">
                    {group.title.charAt(0)}
                  </span>
                )}
              </span>
              <span className="min-w-0">
                <span className="block font-bold text-white truncate">
                  {group.title}
                </span>
                <span className="block text-sm text-white/50">
                  {articleCountLabel(group.count)}
                </span>
              </span>
              <ArrowRightIcon
                size={18}
                className="ms-auto shrink-0 text-white/40 group-hover:text-accent-hover group-hover:translate-x-1 transition-all duration-200 rtl:rotate-180"
              />
            </Link>

            {group.posts.map((post) => (
              <article
                key={post.id}
                className="group relative flex gap-4 p-3 rounded-xl bg-dark-blue-two/60 border border-blueGrey/10 hover:border-accent/20 transition-colors duration-200"
              >
                <span className="relative shrink-0 h-[72px] w-28 rounded-lg overflow-hidden bg-black/30">
                  {post.imageUrl ? (
                    <Image
                      fill
                      alt={post.imageAlt}
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                      sizes="112px"
                      src={post.imageUrl}
                    />
                  ) : (
                    <span className="absolute inset-0 bg-dark-blue-two" />
                  )}
                </span>
                <div className="min-w-0 flex flex-col">
                  {/* Stretched link: the anchor text is the title only, but the whole card is clickable */}
                  <p className="font-bold text-sm text-white leading-snug line-clamp-2 truncate">
                    <Link
                      href={post.href as Route}
                      className="group-hover:text-accent-hover transition-colors duration-200 after:absolute after:inset-0 after:z-20"
                    >
                      {post.title}
                    </Link>
                  </p>
                  {post.description && (
                    <p className="mt-1 text-xs text-white/55 leading-snug line-clamp-2">
                      {post.description}
                    </p>
                  )}
                  <PostByline
                    authorHref={post.authorHref}
                    authorName={post.authorName}
                    className="mt-auto pt-1 text-[11px]"
                    date={post.date}
                    locale={locale}
                  />
                </div>
              </article>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
