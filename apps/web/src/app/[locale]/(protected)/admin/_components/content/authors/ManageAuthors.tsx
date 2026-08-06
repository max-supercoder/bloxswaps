"use client";

import type { AuthorResponseDto } from "@bloxswaps/dto";
import { Button, Card, Spinner, toast } from "@heroui/react";
import {
  useAuthorsQuery,
  useUpdateAuthor,
} from "@web/src/hooks/admin/useContentQueries";
import { motion } from "motion/react";
import { useState } from "react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";

const INPUT_CLASSNAME =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 outline-none transition-colors focus:border-accent/70";

const initials = (name: AuthorResponseDto["name"]) =>
  name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function AuthorCard({ author }: { author: AuthorResponseDto }) {
  const updateAuthor = useUpdateAuthor();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(author.name);
  const [title, setTitle] = useState(author.title ?? "");

  const onSave = async () => {
    try {
      await updateAuthor.mutateAsync({ authorId: author.id, name, title });
      toast.success(`Saved ${name}`);
      setIsEditing(false);
    } catch (error) {
      toast.danger((error as Error).message);
    }
  };

  return (
    <Card className="flex flex-row items-center gap-4 border border-border/30 bg-overlay p-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-white">
        {initials(author.name)}
      </div>

      <div className="min-w-0 flex-1">
        {isEditing ? (
          <div className="flex flex-col gap-2">
            <input
              aria-label="Author name"
              className={INPUT_CLASSNAME}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <input
              aria-label="Author title"
              className={INPUT_CLASSNAME}
              placeholder="Job title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
        ) : (
          <>
            <div className="truncate text-sm font-bold text-white">
              {author.name}
            </div>
            <div className="truncate text-xs text-white/50">
              {author.title || "No title set"}
            </div>
            <div className="mt-0.5 text-[11px] text-white/30">
              /{author.slug}
            </div>
          </>
        )}
      </div>

      {isEditing ? (
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="ghost" onPress={() => setIsEditing(false)}>
            Cancel
          </Button>
          <Button
            className="bg-btn-grad border border-accent text-white"
            isPending={updateAuthor.isPending}
            size="sm"
            onPress={onSave}
          >
            Save
          </Button>
        </div>
      ) : (
        <Button
          className="shrink-0"
          size="sm"
          variant="ghost"
          onPress={() => setIsEditing(true)}
        >
          Manage
        </Button>
      )}
    </Card>
  );
}

export default function ManageAuthors() {
  const { data: authors, isPending } = useAuthorsQuery();

  if (isPending)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );

  if (!authors?.length)
    return (
      <Card className="border border-border/30 bg-overlay py-10 text-center text-sm text-white/50">
        No authors yet.
      </Card>
    );

  return (
    <motion.div
      animate="show"
      className="grid grid-cols-1 gap-3 lg:grid-cols-2"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      {authors.map((author) => (
        <motion.div
          key={author.id}
          variants={ADMIN_ANIMATION_VARIANTS.cardLift}
        >
          <AuthorCard author={author} />
        </motion.div>
      ))}
    </motion.div>
  );
}
