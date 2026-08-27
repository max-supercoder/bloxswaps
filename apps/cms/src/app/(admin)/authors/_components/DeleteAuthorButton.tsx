"use client";

import type { AdminAuthor } from "@cms/lib/admin/authors";
import { Button, Modal } from "@heroui/react";
import { TrashIcon } from "@phosphor-icons/react/dist/ssr";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteAuthorAction } from "../actions";

/**
 * Unlike a category, nothing stops this: `PostAuthor` cascades, so the posts survive with one
 * fewer byline. That is exactly why the dialog spells out the damage — the database will not, and
 * a post silently losing its only byline is not obvious afterwards.
 */
export function DeleteAuthorButton({
  author,
  postCount,
  soleBylineCount,
}: {
  author: AdminAuthor;
  postCount: number;
  soleBylineCount: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      await deleteAuthorAction(author.id);
      router.refresh();
    });

  return (
    <Modal>
      <Modal.Trigger>
        {/* Destructive actions do not look identical to benign ones: this one reddens on hover,
            Edit does not. */}
        <button
          aria-label="Delete author"
          className="rounded-md p-1.5 text-foreground/40 transition-colors hover:bg-danger/10 hover:text-danger"
          type="button"
        >
          <TrashIcon size={15} />
        </button>
      </Modal.Trigger>
      <Modal.Backdrop className="bg-black/80" variant="opaque">
        <Modal.Container className="w-full max-w-md" placement="center">
          <Modal.Dialog>
            {({ close }) => (
              <>
                <Modal.CloseTrigger />
                <Modal.Header>
                  <Modal.Heading className="font-bold text-foreground text-lg">
                    Delete this author?
                  </Modal.Heading>
                </Modal.Header>
                <Modal.Body className="flex flex-col gap-3 text-foreground/70 text-sm">
                  <p>
                    “{author.name}” will be removed and /blog/author/
                    {author.slug} will start returning 404s.
                  </p>

                  {postCount > 0 && (
                    <p>
                      Their byline disappears from {postCount} post
                      {postCount === 1 ? "" : "s"}. No post is deleted.
                    </p>
                  )}

                  {soleBylineCount > 0 && (
                    <p className="text-warning">
                      {soleBylineCount} of those{" "}
                      {soleBylineCount === 1 ? "has" : "have"} no other author,
                      so {soleBylineCount === 1 ? "it" : "they"} will publish
                      with no byline at all.
                    </p>
                  )}
                </Modal.Body>
                <Modal.Footer className="justify-end gap-2">
                  <Button onPress={close} size="sm" variant="ghost">
                    Cancel
                  </Button>
                  <Button
                    className="bg-danger text-danger-foreground"
                    isDisabled={isPending}
                    onPress={remove}
                    size="sm"
                  >
                    Delete
                  </Button>
                </Modal.Footer>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
