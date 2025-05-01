'use client';

import { Header as NavigationData } from '@web/data/Navigation';
import { usePathname } from '@web/src/i18n/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';
import DiscordChip from '../DiscordChip';

interface Props {
  onDrawerClose: () => void;
  onCodeModalOpen: () => void;
}

export default function MobileNav({ onDrawerClose, onCodeModalOpen }: Props) {
  const pathname = usePathname();
  const baseNavigationItems = useMemo(
    () => NavigationData(pathname, onCodeModalOpen),
    [pathname, onCodeModalOpen]
  );

  const navigationItems = useMemo(() => {
    const filteredItems = baseNavigationItems.filter((item) => item.name !== 'Discord');
    const freeGodlyMobileItem: {
      name: string;
      path: string;
      icon: JSX.Element;
      isActive: boolean;
      perms: number;
      onClick: () => void;
    } = {
      name: 'Free Godly',
      path: '#free-godly',
      icon: <Sparkles className="h-5 w-5" />,
      isActive: false,
      perms: 0,
      onClick: () => {
        onCodeModalOpen();
        onDrawerClose();
      },
    };
    filteredItems.push(freeGodlyMobileItem);
    return filteredItems;
  }, [baseNavigationItems, onCodeModalOpen, onDrawerClose]);

  return (
    <div className="w-full">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-white font-semibold text-lg">Navigation</h2>
        <DiscordChip />
      </div>

      <div className="bg-gradient-to-r from-[#1A1D26]/70 to-[#1A1D26]/20 rounded-xl backdrop-blur-sm border border-accent/10 p-2">
        <AnimatePresence initial={false}>
          <div className="grid grid-cols-1 gap-1">
            {navigationItems.map((item: any, index: number) => (
              <motion.div
                key={`nav-${item.path}`}
                animate={{ opacity: 1, y: 0 }}
                className="w-full"
                exit={{ opacity: 0, y: 10 }}
                initial={{ opacity: 0, y: -5 }}
                transition={{
                  duration: 0.2,
                  delay: index * 0.05,
                  ease: 'easeOut',
                }}
              >
                <NavLink item={item} onDrawerClose={onDrawerClose} />
              </motion.div>
            ))}
          </div>
        </AnimatePresence>
      </div>
    </div>
  );
}

interface NavLinkProps {
  item: {
    name: string;
    path: string;
    icon: JSX.Element | null;
    isActive: boolean;
    perms: number;
    onClick?: () => void;
  };
  onDrawerClose: () => void;
}

function NavLink({ item, onDrawerClose }: NavLinkProps) {
  if (item.onClick) {
    return (
      <div
        className={`
          w-full flex items-center gap-3 p-3 rounded-lg transition-all duration-300 cursor-pointer
          hover:bg-[#1A1D26]/50 border-l-2 border-transparent hover:border-accent/30
        `}
        onClick={item.onClick}
      >
        <div className="relative flex items-center justify-center">
          <div
            className={`
            h-5 w-5 transition-all duration-300 text-white/80 group-hover:text-white
          `}
          >
            {item.icon}
          </div>
        </div>
        <span
          className={`
          text-sm font-medium transition-all duration-300 text-white/80
        `}
        >
          {item.name}
        </span>
      </div>
    );
  }

  if (item.path === '#support') {
    return (
      <div
        className={`
          w-full flex items-center gap-3 p-3 rounded-lg transition-all duration-300
          ${
            item.isActive
              ? 'bg-gradient-to-r from-accent/10 to-transparent border-l-2 border-accent'
              : 'hover:bg-[#1A1D26]/50 border-l-2 border-transparent'
          }
        `}
      >
        <div className="relative flex items-center justify-center">
          <div
            className={`
            h-5 w-5 transition-all duration-300
            ${item.isActive ? 'text-accent' : 'text-white/80 group-hover:text-white'}
          `}
          >
            {item.icon}
          </div>

          {item.isActive && (
            <div className="absolute -inset-1 blur-md bg-accent/10 rounded-full -z-10" />
          )}
        </div>

        <span
          className={`
          text-sm font-medium transition-all duration-300
          ${item.isActive ? 'text-accent' : 'text-white/80'}
        `}
        >
          {item.name}
        </span>
      </div>
    );
  }

  return (
    <Link
      className={`
        w-full flex items-center gap-3 p-3 rounded-lg transition-all duration-300 group
        ${
          item.isActive
            ? 'bg-gradient-to-r from-accent/10 to-transparent border-l-2 border-accent'
            : 'hover:bg-[#1A1D26]/50 border-l-2 border-transparent hover:border-accent/30'
        }
      `}
      href={item.path}
      onClick={onDrawerClose}
    >
      <div className="relative flex items-center justify-center">
        <div
          className={`
          h-auto w-auto transition-all duration-300
          ${item.isActive ? 'text-accent' : 'text-white/80 group-hover:text-white'}
        `}
        >
          {item.icon}
        </div>

        {item.isActive && (
          <div className="absolute -inset-1 blur-md bg-accent/10 rounded-full -z-10" />
        )}
      </div>

      <span
        className={`
        text-sm font-medium transition-all duration-300
        ${item.isActive ? 'text-accent' : 'text-white/80 group-hover:text-white/90'}
      `}
      >
        {item.name}
      </span>
    </Link>
  );
}
