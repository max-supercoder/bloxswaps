'use client';

import Logo3D from '@web/public/images/tradeArrows.png';
import { Link as LocaleLink } from '@web/src/i18n/navigation';
import { motion } from 'framer-motion';
import Image from 'next/image';

const logoAnimation = {
  initial: { scale: 1.2, rotate: 0, opacity: 0 },
  animate: { scale: 1, rotate: 360, opacity: 1 },
  transition: { duration: 0.5, ease: 'easeOut' },
};

const textAnimation = {
  initial: { opacity: 0, x: -20 },
  animate: { opacity: 1, x: 0 },
  transition: { delay: 0.3, duration: 0.2 },
};

interface MobileLogoProps {
  showSiteName?: boolean;
}

export default function MobileLogo({ showSiteName = true }: MobileLogoProps) {
  return (
    <LocaleLink className="flex lg:hidden items-center gap-2" href="/">
      <motion.div className="flex items-center gap-2">
        <motion.div {...logoAnimation}>
          <Image
            priority
            alt="BloxSwaps Logo"
            className="object-cover h-full w-full max-w-[30px]"
            src={Logo3D}
          />
        </motion.div>
        {showSiteName && (
          <motion.div {...textAnimation} className="text-white font-bold text-xl">
            BLOX<i className="font-semibold">SWAPS</i>
          </motion.div>
        )}
      </motion.div>
    </LocaleLink>
  );
}
