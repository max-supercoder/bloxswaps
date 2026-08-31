/**
 * What a server action hands back when the editor is meant to read the reason.
 *
 * Next.js redacts a thrown error's message in a production build: the browser receives a digest
 * and the generic "An error occurred in the Server Components render", so every guard in this app
 * — a missing meta description, a duplicate URL, a schedule in the past — reads as the same
 * unhelpful sentence once deployed. It only looks correct in development, where messages pass
 * through. Anything an editor is expected to act on therefore comes back as a value.
 *
 * Errors nobody can act on still throw. A dropped database connection is a bug, and the error
 * page is where it belongs.
 */
export type ActionResult = { error: string } | undefined;

/**
 * Recognised by shape rather than with `instanceof Prisma.PrismaClientKnownRequestError`.
 *
 * That check passes in a plain Node script and fails inside the Next server bundle: the generated
 * client is evaluated more than once there, so the class the error was built from is not the class
 * this module holds a reference to. The comparison quietly returned false and every constraint
 * violation reached the editor as raw Prisma text naming the table and the column.
 */
const prismaErrorCode = (caught: unknown) => {
  const code = (caught as { code?: unknown } | null)?.code;

  return typeof code === "string" ? code : null;
};

/// Postgres reports a compound unique by its constraint name, so the field is matched by
/// substring rather than by reading `meta.target` as a field list.
const isSlugConflict = (target: unknown) =>
  (Array.isArray(target) ? target.join(",") : String(target ?? "")).includes(
    "slug",
  );

/**
 * Turns a thrown error into something an editor can act on. Our own guards already throw the
 * sentence they want shown, so those pass through; Prisma's constraint violations do not, and
 * `P2002` on a slug is the one an editor hits by hand every time two posts want the same URL.
 */
export function actionFailure(caught: unknown): ActionResult {
  if (prismaErrorCode(caught) === "P2002") {
    const target = (caught as { meta?: { target?: unknown } }).meta?.target;

    return {
      error: isSlugConflict(target)
        ? "That URL is already used by another post in this language — pick a different one."
        : "Something with those details already exists.",
    };
  }

  return { error: (caught as Error).message };
}
