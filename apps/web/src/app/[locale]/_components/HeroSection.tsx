import { cn } from "@heroui/react";
import {
  ArrowsLeftRightIcon,
  HeadsetIcon,
  PackageIcon,
  UsersIcon,
} from "@phosphor-icons/react/dist/ssr";
import WeaponsImage from "@web/public/images/homepage/Weapons.png";
import CountUp from "@web/src/components/ui/common/Count";
import GlareSweep from "@web/src/components/ui/common/GlareSweep";
import { Link } from "@web/src/i18n/navigation";
import type { HomepageStats } from "@web/src/lib/api/stats";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { SiRoblox } from "react-icons/si";
import RadialGlow from "./common/RadialGlow";

const BackgroundEffects = () => {
  return (
    <>
      <div className="absolute overflow-x-visible min-h-dvh top-0 right-0 w-1/2 pointer-events-none z-0 select-none mix-blend-color">
        <div className="absolute bottom-0 left-0 w-full h-full pointer-events-none">
          <div className="absolute md:-bottom-[30%] md:-left-[30%] -left-3/4 w-[200%] h-[200%] md:w-[150%] md:h-[150%] mix-blend-color">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 759 823"
              fill="none"
              className="w-full h-full"
            >
              <title>circle</title>
              {/* Your SVG content */}
              <g filter="url(#b)">
                <path
                  fill="url(#c)"
                  fillRule="evenodd"
                  d="M88-40h169.355C230.722 23.187 216 92.624 216 165.5 216 457.935 453.065 695 745.5 695c4.513 0 9.014-.057 13.5-.169v127.95c-4.503.091-9.016.137-13.541.137C382.355 822.918 88 528.564 88 165.459V-40Zm227 205c0-74.228 18.808-144.063 51.919-205h98.982c-42.232 57.4-67.185 128.3-67.185 205.027 0 191.262 155.049 346.31 346.311 346.31 4.68 0 9.338-.093 13.973-.277v83.716c-4.648.149-9.315.224-14 .224-237.482 0-430-192.518-430-430Z"
                  clipRule="evenodd"
                />
              </g>
              <defs>
                <linearGradient
                  id="c"
                  x1="423.5"
                  x2="423.5"
                  y1="-40"
                  y2="823"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#06080D" stopOpacity="0" />
                  <stop offset=".505" stopColor="#D31027" stopOpacity="0.5" />
                  <stop offset="1" stopColor="#06080D" stopOpacity="0" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>
      </div>
      <span className="absolute inset-0 -z-10 lines-grid-diamonds-bg" />
    </>
  );
};

const Weapons = () => {
  return (
    <div className="dotted-pattern-circular-grid-bg before:opacity-30 before:w-3/4 before:translate-1/4 after:bg-accent after:h-full after:w-full after:content-[''] before:h-3/4 relative h-140 xl:h-200 max-w-md md:max-w-full md:w-1/2 flex-1 overflow-visible">
      <Image
        fill
        src={WeaponsImage}
        alt="weapons"
        className="object-contain scale-200 saturate-0 opacity-5 -translate-y-1/5 translate-x-1/5"
      />
      <RadialGlow className="w-full h-full opacity-20" />
      <Image
        fill
        src={WeaponsImage}
        alt="weapons"
        className="object-contain scale-150 top-0 h-200"
      />
    </div>
  );
};

const HeroStats = async ({ stats }: { stats: HomepageStats }) => {
  const t = await getTranslations("PAGES.HOME_PAGE.HERO_SECTION.STATS");
  const ICON_SIZE = 60;
  const ICON_CLASSNAME = "text-accent min-w-[60px]";
  const HeroData = [
    {
      label: t("TRADES_COMPLETED"),
      icon: <ArrowsLeftRightIcon className={ICON_CLASSNAME} size={ICON_SIZE} />,
      value: stats.totalCompletedTrades,
    },
    {
      label: t("REGISTERED_USERS"),
      icon: <UsersIcon className={ICON_CLASSNAME} size={ICON_SIZE} />,
      value: stats.totalUsers,
    },
    {
      label: t("MM2_ITEMS_AVAILABLE"),
      icon: <PackageIcon className={ICON_CLASSNAME} size={ICON_SIZE} />,
      value: 10000,
    },
    {
      label: t("LIVE_SUPPORT"),
      icon: <HeadsetIcon className={ICON_CLASSNAME} size={ICON_SIZE} />,
      value: "24/7",
    },
  ];

  return (
    <div className="h-44 -translate-y-3/4 lg:translate-y-0 w-full flex items-center justify-center">
      <div className="w-full grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-5  z-5">
        {HeroData.map((item) => (
          <div
            key={item.label}
            className={cn(
              "text-center w-full grid grid-cols-3 bg-linear-to-b from-white/5  to-accent/5 p-4 rounded-md relative backdrop-blur-md will-change-contents shadow-black",
              "before:content-[''] before:absolute before:inset-0 before:bg-linear-to-b before:from-white/5  before:to-[#06080D]/5 before:rounded-md before:-z-10",
              "after:content-[''] after:w-full after:scale-50 after:h-1 after:absolute after:bottom-0 after:translate-y-1 after:bg-accent after:-z-15",
            )}
          >
            {item.icon}
            <div className="xl:min-w-40 text-start col-span-2">
              <div className="text-white text-2xl xl:text-3xl font-bold w-full">
                {typeof item.value === "number" ? (
                  <CountUp to={item.value} />
                ) : (
                  item.value
                )}
              </div>
              <p className="text-gray-400 text-sm xl:text-base row-span-1">
                {item.label}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default async function HeroSection({ stats }: { stats: HomepageStats }) {
  const t = await getTranslations("PAGES.HOME_PAGE.HERO_SECTION");
  return (
    <section className="relative min-h-dvh h-full w-full flex flex-col gap-24 items-center justify-center -mt-18 px-8 sm:px-16 pb-8 xl:px-56 2xl:px-72 pt-32 lg:pb-1 overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <BackgroundEffects />
      </div>
      <div className="w-full h-full lg:h-fit">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-0 lg:gap-8 w-full">
          {/* Left side - Text */}
          <div className="w-full xl:w-1/2 max-w-lg z-10 h-full self-start lg:self-center">
            <h1 className="text-white text-4xl md:text-5xl font-extrabold leading-[120%]">
              {t.rich("HEADING", {
                accent: (chunks) => (
                  <span className="text-accent">{chunks}</span>
                ),
              })}
            </h1>
            <p className="text-white">
              {t.rich("SUBTITLE", {
                accent: (chunks) => (
                  <span className="text-accent underline">{chunks}</span>
                ),
              })}
            </p>
            <p className="mt-2 text-gray-500 font-normal mb-18">
              {t("DESCRIPTION")}
            </p>

            {/* base: "relative before:absolute before:inset-0 before:p-[1px] before:rounded-full before:bg-gradient-to-b before:from-[#7289DA]/50 before:via-[#7289DA]/25 to-[#7289DA]/15 before:-z-10 after:absolute after:inset-[1px] after:rounded-full after:bg-black/90 after:-z-[5] bg-[#7289DA]/15 text-[#7289DA] hover:before:opacity-75 transition-all p-2 flex items-center justify-center cursor-pointer", // Adjusted Discord colors
                  content: "flex items-center justify-center uppercase font-bold text-xs", */}
            <Link
              href={"/trade-mm2"}
              type="button"
              className={cn(
                //"relative",

                // Gradient border (outer layer)
                "before:absolute before:inset-0 before:rounded-md",
                "before:bg-linear-to-tl/srgb before:to-[#f87f8d] to:from-[0.03%]  before:via-[#D31027] before:via-50%  before:to-[99.97%] before:from-[#D31027] before:shadow-lg",
                "before:-z-10", // Gradient background (inner layer) - inset creates the border
                "after:absolute after:inset-px", // 2px = border thickness
                "after:rounded-md after:bg-white after:inset-shadow-2xs/5",
                "after:-bg-linear-[94deg] after:from-[#D31027] via-accent after:to-accent ",
                "after:-z-5",
                "rounded-md",

                // Content layer
                "relative z-10",
                "px-5 py-3 flex items-center justify-center",
                "text-white font-semibold text-lg cursor-pointer",
                "hover:before:opacity-75 transition-all max-w-[250px]",
              )}
            >
              <GlareSweep />
              <SiRoblox className="me-2 -translate-y-0.5" size={21} />
              {t("CTA_BUTTON")}
            </Link>
            <RadialGlow />
          </div>

          {/* Right side - Weapons */}
          <div className="flex items-center justify-center w-full max-h-[420px] xl:w-1/2 overflow-visible">
            <Weapons />
          </div>
        </div>
      </div>
      <HeroStats stats={stats} />
      {/* <div
        className={cn(
          "absolute bottom-0 left-0 rotate-180 w-full h-24 z-0",
          " bg-background",
          "mask-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%201440%20100%22%20preserveAspectRatio%3D%22none%22%3E%3Cpath%20d%3D%22M0%2C100%20C480%2C0%20960%2C0%201440%2C100%20L1440%2C0%20L0%2C0%20Z%22%20fill%3D%22black%22%2F%3E%3C%2Fsvg%3E')] ",
          "mask-size-[100%%_100%%] ",
          "mask-no-repeat",
        )}
      /> */}
    </section>
  );
}
