'use client';

import { Chip, cn, Divider, useDisclosure } from '@heroui/react';
import { Header as NavigationData } from '@web/data/Navigation';
import MobileHeaderLink from '@web/src/components/layout/header/mobile/MobileHeaderLink';
import CodeRedemptionModal from '@web/src/components/ui/modals/CodeRedemptionModal';
import { usePathname } from '@web/src/i18n/navigation';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import React, { useMemo, useState } from 'react';

interface Props {
  onDrawerClose: () => void;
}

export default function MobileNavigation({ onDrawerClose }: Props) {
  const pathname = usePathname();
  const [code, setCode] = useState('');
  const {
    isOpen: isCodeModalOpen,
    onOpen: onCodeModalOpen,
    onClose: onCodeModalClose,
  } = useDisclosure();
  const navigationItems = useMemo(
    () => NavigationData(pathname, onCodeModalOpen),
    [pathname, onCodeModalOpen]
  );

  const handleRedeemCode = () => {
    console.log('redeeming code', code);
  };

  return (
    <div className="flex flex-col h-full w-full items-start gap-2 text-sm font-medium leading-5 tracking-wider text-white">
      {navigationItems.map((item: any, index: number) => (
        <React.Fragment key={`Fragment-${index}-${item.path}`}>
          <motion.div
            key={`Link-${index}-${item.path}`}
            animate={{ opacity: 1, x: 0 }}
            className={cn('relative h-fit w-full', 'flex items-start justify-start')}
            initial={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
          >
            <MobileHeaderLink item={item} setIsDrawerOpened={onDrawerClose} />
          </motion.div>
          {index !== navigationItems.length - 1 && (
            <Divider key={`Divider-${index}-${item.path}`} className="w-full my-1" />
          )}
        </React.Fragment>
      ))}
      <Divider className="w-full my-1" />
      <Chip
        classNames={{
          base: 'relative before:absolute before:inset-0 before:p-[1px] before:rounded-full before:bg-gradient-to-b before:from-[#EA384D]/50 before:via-[#EA384D]/25 to-[#EA384D]/15 before:-z-10 after:absolute after:inset-[1px] after:rounded-full after:bg-black/90 after:-z-[5] bg-[#EA384D]/15 text-[#EA384D] hover:before:opacity-75 transition-all p-2 flex items-center justify-center w-full cursor-pointer',
          content: 'flex items-center justify-center uppercase font-bold text-xs',
        }}
        onClick={onCodeModalOpen}
      >
        <Sparkles className="mr-1 h-4 w-4" />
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
