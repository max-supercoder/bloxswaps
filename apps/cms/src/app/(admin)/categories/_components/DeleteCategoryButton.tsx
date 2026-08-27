"use client";

import { FIELD_INPUT_CLASS, FIELD_LABEL_CLASS } from "@cms/constants/admin";
import type { Category } from "@cms/generated/client";
import type { AdminCategory } from "@cms/lib/admin/categories";
import { Button, Modal } from "@heroui/react";
import { TrashIcon } from "@phosphor-icons/react/dist/ssr";
import { useState } from "react";
import type { CategoryDestination } from "./CategoryCard";

/**
 * `Post.categoryId` is not nullable, so a category holding posts cannot just be removed — the
 * posts need somewhere to go, and the modal refuses to submit until they have it.
 */
export function DeleteCategoryButton({
  category,
  destinations,
  isPending,
  onDelete,
  postCount,
}: {
  category: AdminCategory;
  destinations: CategoryDestination[];
  isPending: boolean;
  onDelete: (reassignTo?: Category["id"]) => void;
  postCount: number;
}) {
  const [reassignTo, setReassignTo] = useState<Category["id"]>("");

  const needsDestination = postCount > 0;
  const isBlocked = needsDestination && destinations.length === 0;

  return (
    <Modal>
      <Modal.Trigger>
        <Button aria-label="Delete category" size="sm" variant="ghost">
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
                    Delete this category?
                  </Modal.Heading>
                </Modal.Header>
                <Modal.Body className="flex flex-col gap-3 text-foreground/70 text-sm">
                  <p>
                    “{category.name}” and all of its translations will be
                    removed, and /blog/category/{category.slug} will start
                    returning 404s.
                  </p>

                  {isBlocked && (
                    <p className="text-danger">
                      This is the only category, so its {postCount} post
                      {postCount === 1 ? "" : "s"} have nowhere to go. Create
                      another category first.
                    </p>
                  )}

                  {needsDestination && !isBlocked && (
                    <div>
                      <span className={FIELD_LABEL_CLASS}>
                        Move its {postCount} post{postCount === 1 ? "" : "s"} to
                      </span>
                      <select
                        aria-label="Category to move the posts to"
                        className={FIELD_INPUT_CLASS}
                        onChange={(event) => setReassignTo(event.target.value)}
                        value={reassignTo}
                      >
                        <option value="">Choose a category…</option>
                        {destinations.map((destination) => (
                          <option key={destination.id} value={destination.id}>
                            {destination.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </Modal.Body>
                <Modal.Footer className="justify-end gap-2">
                  <Button onPress={close} size="sm" variant="ghost">
                    Cancel
                  </Button>
                  <Button
                    className="bg-danger text-danger-foreground"
                    isDisabled={
                      isPending ||
                      isBlocked ||
                      (needsDestination && !reassignTo)
                    }
                    onPress={() => onDelete(reassignTo || undefined)}
                    size="sm"
                  >
                    {needsDestination ? "Move and delete" : "Delete"}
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
