"use client";

import { Chip } from "@heroui/react";
import env from "@web/env.mts";
import Link from "next/link";
import { FaDiscord } from "react-icons/fa";

export default function DiscordChip() {
  return (
    <Link
      href={new URL(env.NEXT_PUBLIC_SITE_DISCORD)}
      rel="noopener noreferrer"
      target="_blank"
    >
      <Chip className="relative cursor-pointer p-2 transition-all before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-gradient-to-b before:from-[#7289DA]/50 before:via-[#7289DA]/25 before:to-[#7289DA]/15 before:p-px after:absolute after:inset-px after:-z-[5] after:rounded-full after:bg-black/90 bg-[#7289DA]/15 text-[#7289DA] hover:before:opacity-75">
        <FaDiscord className="me-1 h-4 w-4" />
        <Chip.Label className="flex items-center justify-center text-xs font-bold uppercase">
          Discord
        </Chip.Label>
      </Chip>
    </Link>
  );
}
