import { cn } from "@heroui/react";
import type { Author } from "@web/src/lib/contentful/__generated/sdk";
import Image from "next/image";

interface AuthorAvatarProps {
  name: NonNullable<Author["name"]>;
  imageUrl?: string | null;
  size: number;
  className?: string;
}

export function AuthorAvatar({
  name,
  imageUrl,
  size,
  className,
}: AuthorAvatarProps) {
  if (imageUrl) {
    return (
      <Image
        alt={name}
        className={cn("shrink-0 rounded-full object-cover", className)}
        height={size}
        src={imageUrl}
        width={size}
      />
    );
  }

  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent-soft-foreground",
        className,
      )}
    >
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join("")
        .toUpperCase()}
    </span>
  );
}
