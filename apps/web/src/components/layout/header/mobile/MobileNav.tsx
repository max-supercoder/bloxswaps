'use client';

import { Chip, useDisclosure } from '@heroui/react';
import { Header as NavigationData } from '@web/data/Navigation';
import CodeRedemptionModal from '@web/src/components/ui/modals/CodeRedemptionModal';
import { usePathname } from '@web/src/i18n/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

interface Props {
  onDrawerClose: () => void;
}

export default function MobileNav({ onDrawerClose }: Props) {
  const pathname = usePathname();
  const [code, setCode] = useState('');
  const navigationItems = useMemo(() => NavigationData(pathname), [pathname]);
  const {
    isOpen: isCodeModalOpen,
    onOpen: onCodeModalOpen,
    onClose: onCodeModalClose,
  } = useDisclosure();

  const handleRedeemCode = () => {
    console.log('redeeming code', code);
  };

  return (
    <div className="w-full">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-white font-semibold text-lg">Navigation</h2>
        <Chip
          classNames={{
            base: 'relative before:absolute before:inset-0 before:p-[1px] before:rounded-full before:bg-gradient-to-b before:from-[#EA384D]/50 before:via-[#EA384D]/25 to-[#EA384D]/15 before:-z-10 after:absolute after:inset-[1px] after:rounded-full after:bg-black/90 after:-z-[5] bg-[#EA384D]/15 text-[#EA384D] hover:before:opacity-75 transition-all p-2 flex items-center justify-center cursor-pointer',
            content: 'flex items-center justify-center uppercase font-bold text-xs',
          }}
          onClick={onCodeModalOpen}
        >
          <Sparkles className="mr-1 h-4 w-4" />
          Free Godly
        </Chip>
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

      <CodeRedemptionModal
        code={code}
        isOpen={isCodeModalOpen}
        onClose={onCodeModalClose}
        onCodeChange={setCode}
        onSubmit={handleRedeemCode}
      />
    </div>
  );
}

interface NavLinkProps {
  item: {
    name: string;
    path: string;
    icon: JSX.Element | null;
    isActive: boolean;
  };
  onDrawerClose: () => void;
}

function NavLink({ item, onDrawerClose }: NavLinkProps) {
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
