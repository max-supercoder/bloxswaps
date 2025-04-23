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

const MobileHeaderLink = function MobileHeaderLink({ item, setIsDrawerOpened }: Props) {
  if (item.path === '#support') {
    return (
      <div
        className={cn(
          'cursor-pointer group w-full flex items-center justify-start gap-2',
          'relative h-10 px-3 py-2 transition-all duration-300',
          item.isActive ? 'bg-accent/10 rounded-lg' : ''
        )}
      >
        <div className="relative">
          <div
            className={cn(
              'transition-all duration-300 h-[16px] w-[16px] relative z-10',
              item.isActive ? '!fill-accent scale-110' : '!fill-white group-hover:!fill-accent'
            )}
          >
            {item.icon}
          </div>

          {/* Glow effect */}
          <div
            className={cn(
              'absolute -inset-1 rounded-full opacity-0 blur-md bg-accent/20',
              'transition-all duration-500 ease-in-out',
              item.isActive ? 'opacity-100 animate-pulse' : 'group-hover:opacity-40'
            )}
          />
        </div>

        <p
          className={cn(
            'text-sm font-medium tracking-wide transition-all duration-300 whitespace-nowrap relative z-10',
            item.isActive ? 'text-accent font-bold' : 'text-white/90 group-hover:text-accent/90'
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
        'group w-full flex items-center justify-start gap-2',
        'relative h-10 px-3 py-2 transition-all duration-300 rounded-lg overflow-hidden',
        item.isActive ? 'bg-accent/10' : ''
      )}
      href={item.path}
      onClick={() => {
        setIsDrawerOpened(false);
      }}
    >
      <div className="relative flex items-center justify-center">
        <div
          className={cn(
            'transition-all duration-300 h-[16px] w-[16px] relative z-10',
            item.isActive ? '!text-accent scale-110' : '!text-white group-hover:!text-accent'
          )}
        >
          {item.icon}
        </div>

        {/* Glow effect */}
        <div
          className={cn(
            'absolute -inset-1 rounded-full opacity-0 blur-md bg-accent/20',
            'transition-all duration-500 ease-in-out',
            item.isActive ? 'opacity-100 animate-pulse' : 'group-hover:opacity-40'
          )}
        />
      </div>

      <p
        className={cn(
          'text-sm font-medium tracking-wide transition-all duration-300 whitespace-nowrap relative z-10',
          item.isActive ? 'text-accent font-bold' : 'text-white/90 group-hover:text-accent/90'
        )}
      >
        {item.name}
      </p>

      {/* Active indicator line */}
      {item.isActive && (
        <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-accent rounded-r-full" />
      )}
    </Link>
  );
};

MobileHeaderLink.displayName = 'MobileHeaderLink';

export default MobileHeaderLink;
