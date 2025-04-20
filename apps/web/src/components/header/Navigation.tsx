'use client';

import { Chip, Divider, useDisclosure } from '@heroui/react';
import { Header as NavigationData } from '@web/data/Navigation';
import HeaderLink from '@web/src/components/header/HeaderLink';
import { usePathname } from '@web/src/i18n/navigation';
import { joinClasses } from '@web/src/utils/joinClasses';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import CodeRedemptionModal from '../modals/CodeRedemptionModal';

interface Props {
  onDrawerClose: () => void;
}

export default function Navigation({ onDrawerClose }: Props) {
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
    <div className="flex flex-col h-full w-full items-start gap-3 lg:gap-9 text-sm font-medium leading-5 tracking-wider text-white lg:flex-row">
      {navigationItems.map((item: any, index: number) => (
        <React.Fragment key={`Fragment-${index}-${item.path}`}>
          <motion.div
            key={`Link-${index}-${item.path}`}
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
          {index !== navigationItems.length - 1 && (
            <Divider key={`Divider-${index}-${item.path}`} className="w-full lg:hidden" />
          )}
        </React.Fragment>
      ))}
      <Divider className="w-full lg:hidden" />
      <Chip
        classNames={{
          base: 'flex lg:hidden items-center justify-center text-[#EA384D] uppercase font-bold w-full p-0',
          content: 'flex w-full p-0',
        }}
        onClick={onCodeModalOpen}
      >
        <Sparkles className="mr-1 h-4 w-4 " />
        Free Godly
      </Chip>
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
