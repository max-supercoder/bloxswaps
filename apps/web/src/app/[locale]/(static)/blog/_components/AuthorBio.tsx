import type { Route } from "next";
import Link from "next/link";
import type { ResolvedPostAuthor } from "../_utils/types";
import { AuthorAvatar } from "./AuthorAvatar";
import { AuthorSocialLinks } from "./AuthorSocialLinks";

interface AuthorBioProps {
  author: ResolvedPostAuthor;
  href: Route;
  label: string;
}

export function AuthorBio({ author, href, label }: AuthorBioProps) {
  return (
    <section className="mt-14 flex flex-col gap-5 rounded-xl border border-white/8 bg-panel p-6 sm:flex-row sm:gap-6 sm:p-7">
      <AuthorAvatar
        className="size-16 shrink-0 text-lg"
        imageUrl={author.profileImage?.url}
        name={author.name}
        size={64}
      />

      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-coral">
          {label}
        </p>

        <Link
          className="group mt-2 flex flex-wrap items-baseline gap-x-2"
          href={href}
        >
          <span className="font-semibold text-foreground transition-colors duration-200 group-hover:text-accent-hover">
            {author.name}
          </span>
          {author.jobTitle && (
            <span className="text-sm text-muted">{author.jobTitle}</span>
          )}
        </Link>

        {author.bio && (
          <p className="mt-2.5 text-[0.9375rem] leading-[1.75] text-foreground/75">
            {author.bio}
          </p>
        )}

        <AuthorSocialLinks className="mt-4" links={author.socialLinks} />
      </div>
    </section>
  );
}
