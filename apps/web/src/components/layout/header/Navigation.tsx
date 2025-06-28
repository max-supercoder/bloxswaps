'use client';

import { cn, Divider } from '@heroui/react';
import { Header as NavigationData } from '@web/data/Navigation';
import HeaderLink from '@web/src/components/layout/header/HeaderLink';
import { useDeviceType } from '@web/src/hooks/useIsMobile';
import { usePathname } from '@web/src/i18n/navigation';
import { useReferralStore } from '@web/src/stores/referral';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

interface Props {
  hasAppliedCode: boolean;
  onDrawerClose?: () => void;
}

export default function Navigation({ hasAppliedCode, onDrawerClose }: Props) {
  const pathname = usePathname();
  const t = useTranslations();
  const deviceType = useDeviceType();
  const { openModal: onCodeModalOpen } = useReferralStore();
  const isMobileOrTablet = deviceType === 'mobile' || deviceType === 'tablet';

  const baseNavigationItems = useMemo(
    () => NavigationData(pathname, onCodeModalOpen, hasAppliedCode, (key) => t(key)),
    [pathname, t, onCodeModalOpen, hasAppliedCode]
  );

  return (
    <div className="flex flex-col h-full w-full items-start gap-3 text-sm font-medium leading-5 tracking-wider text-white lg:flex-row lg:items-center lg:gap-5">
      {baseNavigationItems.map((item: any, index: number) => (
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
            <HeaderLink item={item} onDrawerClose={onDrawerClose} />
          </motion.div>
          {isMobileOrTablet && index !== baseNavigationItems.length - 1 && (
            <Divider key={`Divider-${index}-${item.path}`} className="w-full" />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
