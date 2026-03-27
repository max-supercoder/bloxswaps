import { Avatar } from "@heroui/react";
import type { ReactNode } from "react";
import { SiRoblox } from "react-icons/si";

interface RobloxAvatarProps {
  alt: string;
  className?: string;
  fallback?: ReactNode;
  imageClassName?: string;
  src?: string | null;
}

export default function RobloxAvatar({
  alt,
  className,
  fallback,
  imageClassName,
  src,
}: RobloxAvatarProps) {
  return (
    <Avatar className={className}>
      {src ? (
        <Avatar.Image alt={alt} className={imageClassName} src={src} />
      ) : null}
      <Avatar.Fallback className="bg-[#1A1D26] text-roblox">
        {fallback ?? <SiRoblox className="h-4 w-4" />}
      </Avatar.Fallback>
    </Avatar>
  );
}
