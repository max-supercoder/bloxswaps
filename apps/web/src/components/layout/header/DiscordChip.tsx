'use client';

import { Chip } from '@heroui/react';
import env from '@web/env.mjs';
import Link from 'next/link';
import { FaDiscord } from 'react-icons/fa';

export default function DiscordChip() {
  return (
    <Link legacyBehavior passHref href={env.NEXT_PUBLIC_SITE_DISCORD}>
      <a rel="noopener noreferrer" target="_blank">
        <Chip
          as="span" // Use span or div if Link handles the click
          classNames={{
            base: 'relative before:absolute before:inset-0 before:p-[1px] before:rounded-full before:bg-gradient-to-b before:from-[#7289DA]/50 before:via-[#7289DA]/25 to-[#7289DA]/15 before:-z-10 after:absolute after:inset-[1px] after:rounded-full after:bg-black/90 after:-z-[5] bg-[#7289DA]/15 text-[#7289DA] hover:before:opacity-75 transition-all p-2 flex items-center justify-center cursor-pointer', // Adjusted Discord colors
            content: 'flex items-center justify-center uppercase font-bold text-xs',
          }}
        >
          <FaDiscord className="mr-1 h-4 w-4" />
          Discord
        </Chip>
      </a>
    </Link>
  );
}
