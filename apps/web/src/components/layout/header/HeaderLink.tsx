'use client';

import { cn } from '@heroui/react';
import Link from 'next/link';
import { type JSX } from 'react';

interface Props {
  item: {
    name: string;
    path: string;
    icon: JSX.Element | null;
    isActive: boolean;
    perms: number;
  };
  setIsDrawerOpened: (value: boolean) => void;
}

const HeaderLink = function HeaderLink({ item, setIsDrawerOpened }: Props) {
  if (item.path === '#support') {
    return (
      <div
        className={cn(
          'cursor-pointer group inline-flex items-center justify-center gap-1.5',
          item.isActive && '2xl:border-b-3 border-accent'
        )}
      >
        <div
          className={cn(
            'group-hover:text-accent transition-all h-[15px] w-[15px]',
            item.isActive ? '!fill-accent' : '!fill-white'
          )}
        >
          {item.icon}
        </div>
        <p
          className={cn(
            'text-sm font-bold text-end transition group-hover:text-accent whitespace-nowrap',
            item.isActive ? 'shadow-lg shadow-white text-white' : 'text-white'
          )}
        >
          {item.name}
        </p>
      </div>
    );
  }

  return (
    <Link
      className={cn(
        'group inline-flex items-center justify-start min-[456px]:justify-center gap-1.5 w-full'
      )}
      href={item.path}
      onClick={() => {
        setIsDrawerOpened(false);
      }}
    >
      <div
        className={cn(
          'group-hover:text-accent transition-all relative',
          item.isActive ? 'text-accent' : 'text-white'
        )}
      >
        <div
          className={cn(
            'absolute inset-0 blur-[2px] opacity-75',
            'group-hover:blur-[4px] group-hover:opacity-100',
            item.isActive ? 'text-accent' : 'text-transparent',
            'group-hover:text-accent transition-all'
          )}
        >
          {item.icon}
        </div>
        {item.icon}
      </div>
      <p
        className={cn(
          'text-end transition group-hover:text-accent/75 whitespace-nowrap text-white'
        )}
      >
        {item.name}
      </p>
    </Link>
  );
};

HeaderLink.displayName = 'HeaderLink';

export default HeaderLink;
