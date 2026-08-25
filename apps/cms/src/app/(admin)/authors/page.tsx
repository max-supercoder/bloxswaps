import { countSoleBylines, listAuthors } from "@cms/lib/admin/authors";
import { AuthorCard } from "./_components/AuthorCard";
import { NewAuthorForm } from "./_components/NewAuthorForm";

export default async function AuthorsPage() {
  const authors = await listAuthors();

  // Counted here rather than in the card: it is one query per author, and a server component is
  // where that belongs — the delete dialog needs the number before anyone opens it.
  const soleBylines = await Promise.all(
    authors.map((author) => countSoleBylines(author.id)),
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-bold text-lg">Authors</h1>
        <p className="text-[11px] text-foreground/40">
          Bylines are the same in every language — an author has no per-locale
          copy, so what is written here is what every reader sees.
        </p>
      </div>

      <NewAuthorForm />

      <div className="flex flex-col gap-3">
        {authors.map((author, index) => (
          <AuthorCard
            author={author}
            key={author.id}
            soleBylineCount={soleBylines[index] ?? 0}
          />
        ))}
      </div>
    </div>
  );
}
