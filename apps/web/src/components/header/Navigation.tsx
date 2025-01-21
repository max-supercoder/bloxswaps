'use client';

import { Divider } from '@heroui/react';
import { Header as NavigationData } from '@web/data/Navigation';
import { usePathname } from '@web/navigation';
import HeaderLink from '@web/src/components/header/HeaderLink';
import { joinClasses } from '@web/src/utls/joinClasses';
import { motion } from 'framer-motion';
import { useMemo } from 'react';

interface Props {
  onDrawerClose: () => void;
}

export default function Navigation({ onDrawerClose }: Props) {
  const pathname = usePathname();
  const navigationItems = useMemo(() => NavigationData(pathname), [pathname]);

  return (
    <div className="flex flex-col h-full w-full items-start gap-3 lg:gap-9 text-sm font-medium leading-5 tracking-wider text-white lg:flex-row">
      {navigationItems.map((item: any, index: number) => (
        <>
          <motion.div
            key={index}
            animate={{ opacity: 1, x: 0 }}
            className={joinClasses(
              'relative h-fit space-x-5',
              item.icon === null
                ? 'inline-flex md:hidden'
                : 'flex items-start justify-start lg:justify-center lg:items-center'
            )}
            initial={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
          >
            <HeaderLink item={item} setIsDrawerOpened={onDrawerClose} />
          </motion.div>
          {index !== navigationItems.length - 1 && <Divider className="w-full lg:hidden" />}
        </>
      ))}
    </div>
  );
}
