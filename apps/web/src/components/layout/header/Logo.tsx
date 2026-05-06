"use client";

import Logo3D from "@web/public/images/tradeArrows.png";
import { Link as LocaleLink } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "motion/react";
import Image from "next/image";

const logoAnimation = {
  initial: { scale: 1.2, rotate: 0, x: "50%", opacity: 0 },
  animate: { scale: 1, rotate: 360, x: 0, opacity: 1 },
  transition: { duration: 0.5, ease: "easeOut" },
} as const;

const textAnimation = {
  initial: { opacity: 0, x: -20 },
  animate: { opacity: 1, x: 0 },
  transition: { delay: 0.3, duration: 0.2 },
} as const;

export default function Logo() {
  const { isAuthenticated } = useAuthStore();
  const linkHref = isAuthenticated ? "/trade-mm2" : "/";

  return (
    <LocaleLink
      className="w-auto h-auto rtl:pr-2  lg:flex hidden items-center justify-center"
      href={linkHref}
    >
      <motion.div className="flex items-center gap-2">
        <motion.div {...logoAnimation}>
          <Image
            priority
            alt="general-site-name"
            className="object-cover h-full w-full max-w-[30px]"
            src={Logo3D}
          />
        </motion.div>
        <motion.div {...textAnimation} className="text-white font-bold text-xl">
          BLOX<i className="font-semibold">SWAPS</i>
        </motion.div>
      </motion.div>
    </LocaleLink>
  );
}
