"use client";

import { Button, Chip } from "@heroui/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import { Link } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import { motion } from "motion/react";
import type { Metadata } from "next";
import Image from "next/image";
import { hasLocale, type Locale, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale: localeParam } = await params;
  const locale = hasLocale(routing.locales as readonly Locale[], localeParam)
    ? localeParam
    : "en";
  const t = await getTranslations({ locale });
  return {
    title: t("PAGES.NOT_FOUND.ERROR_CODE"),
    description: t("PAGES.NOT_FOUND.MESSAGE"),
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default function NotFound() {
  const t = useTranslations("PAGES.NOT_FOUND");
  return (
    <div className="w-full h-screen flex flex-col items-center justify-center bg-linear-to-b from-black/90 to-[#0a0b13] px-4 py-8 relative overflow-hidden">
      {/* Background elements */}
      <div className="absolute inset-0 w-full h-full">
        <div className="absolute top-0 left-0 w-full h-full bg-[url('/images/shadowed-bg.png')] bg-cover opacity-40" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-[90%] rounded-full bg-linear-to-r from-[#EA384D]/5 via-transparent to-[#EA384D]/5 blur-3xl" />
      </div>
      {/* Content container */}
      <div className="relative z-10 w-full max-w-6xl mx-auto flex flex-col md:flex-row items-center md:items-start justify-between">
        {/* Left side - content */}
        <div className="md:w-1/2 flex flex-col items-center md:items-start text-center md:text-left md:pr-8 order-2 md:order-1">
          <motion.h1
            animate={{ y: 0, opacity: 1 }}
            className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-6 md:mb-8"
            initial={{ y: -20, opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            {t("TITLE")}
          </motion.h1>

          <motion.div
            animate={{ scale: 1, opacity: 1 }}
            className="mb-4"
            initial={{ scale: 0.8, opacity: 0 }}
            transition={{ delay: 0.1, duration: 0.5 }}
          >
            <Chip className="bg-[#EA384D]/15 text-[#EA384D] before:absolute before:inset-0 before:p-px before:rounded-full befbefore:bg-linear-to-bfore:from-[#EA384D]/50 before:via-[#EA384D]/25 to-[#EA384D]/15 before:-z-10">
              {t("ERROR_CODE")}
            </Chip>
          </motion.div>

          <motion.p
            animate={{ y: 0, opacity: 1 }}
            className="text-gray-400 mb-6"
            initial={{ y: 20, opacity: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
          >
            {t("MESSAGE")}
          </motion.p>

          <motion.div
            animate={{ y: 0, opacity: 1 }}
            initial={{ y: 20, opacity: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
          >
            <Link href="/">
              <Button
                className="bg-btn-grad text-white font-medium mt-6 hover:opacity-90 transition-opacity px-8 py-1"
                size="lg"
              >
                {t("RETURN_TO_HOME")}
              </Button>
            </Link>
          </motion.div>
        </div>

        {/* Right side - mascot image */}
        <div className="md:w-1/2 flex justify-center md:justify-end order-1 md:order-2 mb-8 md:mb-0">
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 md:w-[400px] md:h-[400px] lg:w-[500px] lg:h-[500px]">
            <div className="absolute -inset-8 rounded-full bg-linear-to-r from-[#EA384D]/20 via-[#EA384D]/10 to-[#EA384D]/20 blur-xl -z-10" />
            <div className="absolute -bottom-2.5 left-1/2 transform -translate-x-1/2 w-[70%] h-5 bg-radial-gradient opacity-20 rounded-full -z-5" />
            <div className="w-full h-full">
              <Image
                fill
                priority
                alt={t("MASCOT_ALT")}
                className="object-contain drop-shadow-[0_0_12px_rgba(234,56,77,0.4)]"
                quality={100}
                src={fallbackImage}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
