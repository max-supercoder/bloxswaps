import { countSoleBylines, listAuthors } from "@cms/lib/admin/authors";
import { AuthorsTable } from "./_components/AuthorsTable";
import { NewAuthorForm } from "./_components/NewAuthorForm";

export default async function AuthorsPage() {
  const authors = await listAuthors();

  // Counted here rather than in the row: it is one query per author, and the delete dialog needs
  // the number before anyone opens it.
  const counts = await Promise.all(
    authors.map(async (author) => [
      author.id,
      await countSoleBylines(author.id),
    ]),
  );
  const soleBylines = Object.fromEntries(counts) as Record<string, number>;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-bold text-2xl">Authors</h1>
        <p className="max-w-xl text-foreground/50 text-xs">
          Bylines are the same in every language. An author has no per-locale
          copy, so what is written here is what every reader sees.
        </p>
      </div>

      <NewAuthorForm />

      <AuthorsTable authors={authors} soleBylines={soleBylines} />
    </div>
  );
}
