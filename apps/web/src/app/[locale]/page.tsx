import { cn } from "@heroui/theme";
import {
  ArrowsLeftRightIcon,
  HeadsetIcon,
  PackageIcon,
  UsersIcon,
} from "@phosphor-icons/react/dist/ssr";
import env from "@web/env.mjs";
import WeaponsImage from "@web/public/images/homepage/Weapons.png";
import CountUp from "@web/src/components/ui/common/Count";
import { routing } from "@web/src/i18n/routing";
import generateSEO from "@web/src/utils/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Image from "next/image";
import { SiRoblox } from "react-icons/si";

export const generateMetadata = async ({ params }: PageProps<"/[locale]">): Promise<Metadata> => {
  const t = await getTranslations("PAGES.SEO.DEFAULT");
  const { locale } = await params;
  const currentLocale = locale;

  const siteDomain = env.NEXT_PUBLIC_SITE_DOMAIN || "";

  const getLocalePath = (locale: string) => {
    return locale === "en" ? "" : `/${locale}`;
  };

  const canonicalUrl = `${siteDomain}${getLocalePath(currentLocale)}`;
  const ogImageUrl = `${siteDomain}/images/og.jpg`;

  const languages = Object.fromEntries(
    routing.locales.map((lang) => [lang, `${siteDomain}${getLocalePath(lang)}`]),
  );

  const title = t("TITLE");
  const description = t("DESC");

  return generateSEO({
    metadataBase: new URL(siteDomain),
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      languages,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: t("SITE_NAME"),
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${title} - ${t("OG_IMAGE_ALT_SUFFIX")}`,
        },
      ],
      type: "website",
      locale: currentLocale,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  });
};

const BackgroundEffects = () => {
  return (
    <>
      <div className="absolute overflow-x-visible min-h-dvh top-0 right-0 w-1/2 pointer-events-none">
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
    <div className="dotted-pattern-circular-grid-bg relative h-140 xl:h-200 max-w-md md:max-w-full md:w-1/2 flex-1 overflow-visible">
      <Image
        fill
        src={WeaponsImage}
        alt="weapons"
        className="object-contain scale-200 saturate-0 opacity-5 -translate-y-1/5 translate-x-1/5"
      />
      <div
        className="w-full h-full opacity-20"
        style={{
          background:
            "radial-gradient(66.49% 66.49% at 26.94% 19.89%, rgba(234, 56, 77, 0) 0%, #EA384D 43.5%)",
          filter: "blur(125.705px)",
        }}
      />
      <Image
        fill
        src={WeaponsImage}
        alt="weapons"
        className="object-contain scale-150 top-0 h-200"
      />
      <div className="absolute w-[401px] h-[401px] left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -ml-[68.5px] mt-2"></div>
    </div>
  );
};

const HeroStats = () => {
  const ICON_SIZE = 60;
  const HeroData = [
    {
      label: "Trades Completed",
      icon: <ArrowsLeftRightIcon className="text-accent" size={ICON_SIZE} />,
      value: 400000,
    },
    {
      label: "Registered Users",
      icon: <UsersIcon className="text-accent" size={ICON_SIZE} />,
      value: 95000,
    },
    {
      label: "MM2 Items Available",
      icon: <PackageIcon className="text-accent" size={ICON_SIZE} />,
      value: 10000,
    },
    {
      label: "Live Support",
      icon: <HeadsetIcon className="text-accent" size={ICON_SIZE} />,
      value: "24/7",
    },
  ];

  return (
    <div className="absolute -bottom-36 xl:bottom-0 left-0 h-32 w-full flex items-center justify-center">
      <div className="w-full flex flex-wrap items-center justify-center gap-5 px-8  z-5">
        {HeroData.map((item) => (
          <div
            key={item.label}
            className={cn(
              "text-center w-[19.3rem] flex items-center justify-center gap-4 bg-linear-to-b from-white/5  to-accent/5 px-2 py-4 rounded-md backdrop-blur-3xl shadow-black",
              "before:content-[''] before:absolute before:inset-0 before:bg-linear-to-b before:from-white/5  before:to-[#06080D]/5 before:blur-3xl before:rounded-md before:-z-10",
              "after:content-[''] after:w-full after:scale-50 after:h-1 after:absolute after:bottom-0 after:translate-y-1 after:bg-accent after:-z-15",
            )}
          >
            {item.icon}
            <div className="row-span-2">
              <h3 className="text-white text-2xl md:text-3xl font-bold row-span-1 text-start">
                {typeof item.value === "number" ? <CountUp to={item.value} /> : item.value}
              </h3>
              <p className="text-gray-400 text-sm md:text-base row-span-1">{item.label}</p>
            </div>
          </div>
        ))}
      </div>
      <div
        className={cn(
          "absolute bottom-0 left-0 rotate-180 w-full h-24 z-0",
          " bg-[#06080D]",
          "mask-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%201440%20100%22%20preserveAspectRatio%3D%22none%22%3E%3Cpath%20d%3D%22M0%2C100%20C480%2C0%20960%2C0%201440%2C100%20L1440%2C0%20L0%2C0%20Z%22%20fill%3D%22black%22%2F%3E%3C%2Fsvg%3E')] ",
          "mask-size-[100%%_100%%] ",
          "mask-no-repeat",
        )}
      />
    </div>
  );
};

export default async function HomePage() {
  // const t = await getTranslations();
  return (
    <div className="h-full w-full">
      {/* <div className="absolute inset-0 bg-linear-to-br from-red-900/30 via-pink-900/20 to-transparent blur-3xl" /> */}
      <section className="relative h-[calc(100dvh)] w-full flex items-center justify-center 2xl:-mt-16">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <BackgroundEffects />
        </div>
        <div className="px-0 xl:px-40 2xl:px-60 w-full h-full lg:h-fit">
          <div className=" flex flex-col lg:flex-row items-center justify-between gap-0 lg:gap-8 p-16 w-full">
            {/* Left side - Text */}
            <div className="w-full xl:w-1/2 max-w-lg z-10 h-full self-start lg:self-center">
              <h1 className="text-white text-4xl md:text-5xl font-extrabold leading-[120%]">
                <span className="text-accent">SAFE & INSTANT</span> MM2 ITEMS TRADING!
              </h1>
              <p className="text-white">
                Get the MM2 items you want with{" "}
                <span className="text-accent underline">no scams, fast and easy.</span>
              </p>
              <p className="mt-2 text-gray-500 font-normal mb-18">
                Bloxswaps offer the fastest MM2 item trades using secure trading bots. No waiting,
                no scams - get your dream items today.
              </p>

              {/* base: "relative before:absolute before:inset-0 before:p-[1px] before:rounded-full before:bg-gradient-to-b before:from-[#7289DA]/50 before:via-[#7289DA]/25 to-[#7289DA]/15 before:-z-10 after:absolute after:inset-[1px] after:rounded-full after:bg-black/90 after:-z-[5] bg-[#7289DA]/15 text-[#7289DA] hover:before:opacity-75 transition-all p-2 flex items-center justify-center cursor-pointer", // Adjusted Discord colors
                  content: "flex items-center justify-center uppercase font-bold text-xs", */}
              <button
                type="button"
                className={cn(
                  //"relative",

                  // Gradient border (outer layer)
                  "before:absolute before:inset-0 before:rounded-md",
                  "before:bg-linear-to-tl/srgb before:to-[#f87f8d] to:from-[0.03%]  before:via-[#D31027] before:via-50%  before:to-[99.97%] before:from-[#D31027] before:shadow-lg",
                  "before:-z-10", // Gradient background (inner layer) - inset creates the border
                  "after:absolute after:inset-px", // 2px = border thickness
                  "after:rounded-md after:bg-white after:inset-shadow-2xs/5",
                  "after:-bg-linear-[94deg] after:from-[#D31027] via-[#EA384D] after:to-[#EA384D] ",
                  "after:-z-5",
                  "rounded-md",

                  // Content layer
                  "relative z-10",
                  "px-5 py-3 flex items-center justify-center",
                  "text-white font-semibold text-lg cursor-pointer",
                  "hover:before:opacity-75 transition-all",
                )}
              >
                <SiRoblox className="mr-2 -translate-y-0.5" size={21} />
                Start Trading
              </button>
              <div
                className="w-40 h-40 opacity-20 absolute"
                style={{
                  background:
                    "radial-gradient(66.49% 66.49% at 26.94% 19.89%, rgba(234, 56, 77, 0) 0%, #EA384D 43.5%)",
                  filter: "blur(125.705px)",
                }}
              />
            </div>

            {/* Right side - Weapons */}
            <div className="flex items-center justify-center w-full xl:w-1/2 overflow-visible">
              <Weapons />
            </div>
          </div>
        </div>
        <HeroStats />
      </section>
      <section className="h-96 w-full"></section>
    </div>
  );
}
