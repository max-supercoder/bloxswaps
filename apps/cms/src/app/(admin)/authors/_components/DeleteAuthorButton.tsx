"use client";

import type { AdminAuthor } from "@cms/lib/admin/authors";
import { Button, Modal } from "@heroui/react";
import { TrashIcon } from "@phosphor-icons/react/dist/ssr";

/**
 * Unlike a category, nothing stops this: `PostAuthor` cascades, so the posts survive with one
 * fewer byline. That is exactly why the dialog has to spell out the damage — the database will
 * not, and a post silently losing its only byline is not obvious afterwards.
 */
export function DeleteAuthorButton({
  author,
  isPending,
  onDelete,
  postCount,
  soleBylineCount,
}: {
  author: AdminAuthor;
  isPending: boolean;
  onDelete: () => void;
  postCount: number;
  soleBylineCount: number;
}) {
  return (
    <Modal>
      <Modal.Trigger>
        <Button aria-label="Delete author" size="sm" variant="ghost">
          <TrashIcon size={14} />
        </Button>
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
                    onPress={onDelete}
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
