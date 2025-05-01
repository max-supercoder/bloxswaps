'use client';

import { cn, Divider } from '@heroui/react';
import { Header as NavigationData } from '@web/data/Navigation';
import HeaderLink from '@web/src/components/layout/header/HeaderLink';
import { usePathname } from '@web/src/i18n/navigation';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import React, { useMemo } from 'react';

interface Props {
  onDrawerClose: () => void;
  onCodeModalOpen: () => void;
}

export default function Navigation({ onDrawerClose, onCodeModalOpen }: Props) {
  const pathname = usePathname();
  const baseNavigationItems = useMemo(() => NavigationData(pathname), [pathname]);

  const navigationItems = useMemo(() => {
    return baseNavigationItems.filter((item) => item.name !== 'Discord');
  }, [baseNavigationItems]);

  const freeGodlyItem = {
    name: 'Free Godly',
    path: '#',
    icon: <Sparkles className="h-4 w-4" />,
    isActive: false,
    onClick: onCodeModalOpen,
    perms: 0,
  };

  return (
    <div className="flex flex-col h-full w-full items-start gap-3 text-sm font-medium leading-5 tracking-wider text-white lg:flex-row lg:items-center lg:gap-5">
      {navigationItems.map((item: any, index: number) => (
        <React.Fragment key={`Fragment-${index}-${item.path}`}>
          <motion.div
            key={`Link-${index}-${item.path}`}
            animate={{ opacity: 1, x: 0 }}
            className={cn(
              'relative h-fit',
              item.icon === null
                ? 'inline-flex md:hidden'
                : 'flex items-start justify-start lg:justify-center lg:items-center'
            )}
            initial={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
          >
            <HeaderLink item={item} setIsDrawerOpened={onDrawerClose} />
          </motion.div>
          {index !== navigationItems.length - 1 && (
            <Divider key={`Divider-${index}-${item.path}`} className="w-full lg:hidden" />
          )}
        </React.Fragment>
      ))}
      <Divider className="w-full lg:hidden" />
      <motion.div
        key="Link-free-godly"
        animate={{ opacity: 1, x: 0 }}
        className={cn(
          'relative h-fit flex items-center justify-start lg:justify-center lg:items-center cursor-pointer'
        )}
        initial={{ opacity: 0, x: -20 }}
        transition={{ duration: 0.3, delay: navigationItems.length * 0.1 }}
        onClick={onCodeModalOpen}
      >
        <HeaderLink item={freeGodlyItem} setIsDrawerOpened={onDrawerClose} />
      </motion.div>
    </div>
  );
}
