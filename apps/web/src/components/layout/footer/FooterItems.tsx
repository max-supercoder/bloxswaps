import type { Href } from "@web/data/Navigation";
import {
  DiscordIcon,
  InstagramIcon,
  TikTokIcon,
  TwitterIcon,
  YoutubeIcon,
} from "@web/src/components/ui/icons/SocialIcons";
import preferredSourceBadges, {
  DEFAULT_PREFERRED_SOURCE_BADGE,
  GOOGLE_PREFERRED_SOURCE_URL,
} from "@web/src/constants/google-preferred-source";
import { Link } from "@web/src/i18n/navigation";
import env from "env.mts";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type React from "react";

type InternalFooterItem = {
  kind: "internal";
  href: Href;
  label: string;
};

type ExternalFooterItem = {
  kind: "external";
  url: string;
  label: string;
  rel?: string;
  target?: "_blank" | "_self" | "_parent" | "_top";
};

type FooterItem = InternalFooterItem | ExternalFooterItem;

interface FooterColumn {
  colLabel: string;
  items: FooterItem[];
}

interface SocialMedia {
  label: string;
  icon: React.ReactNode;
  link: string;
}

export default function FooterItems() {
  const t = useTranslations("FOOTER");
  const locale = useLocale();
  const preferredSourceBadge =
    preferredSourceBadges[locale] ?? DEFAULT_PREFERRED_SOURCE_BADGE;

  const menuItems: FooterColumn[] = [
    {
      colLabel: t("MM2"),
      items: [
        { kind: "internal", href: "/trade-mm2", label: t("ROUTES.TRADE") },
        {
          kind: "internal",
          href: "/mm2-trade-checker",
          label: t("ROUTES.TRADE_CHECKER"),
        },
        {
          kind: "internal",
          href: "/mm2-values",
          label: t("ROUTES.MM2_VALUES"),
        },
        {
          kind: "internal",
          href: "/mm2-trading-servers",
          label: t("ROUTES.TRADING_SERVERS"),
        },
        {
          kind: "internal",
          href: "/free-mm2-items",
          label: t("ROUTES.FREE_MM2_ITEMS"),
        },
      ],
    },
    {
      colLabel: t("RESOURCES"),
      items: [{ kind: "internal", href: "/blog", label: t("ROUTES.BLOG") }],
    },
    {
      colLabel: t("SUPPORT"),
      items: [
        { kind: "internal", href: "/faq", label: t("ROUTES.FAQ") },
        {
          kind: "external",
          url: env.NEXT_PUBLIC_SITE_DISCORD,
          label: t("SOCIALS.DISCORD"),
        },
      ],
    },
  ];

  const socialHandles: SocialMedia[] = [
    {
      label: t("SOCIALS.INSTAGRAM"),
      icon: (
        <InstagramIcon
          aria-hidden
          className="text-white group-hover:text-accent group-hover:scale-110 transition-all h-4 w-4"
        />
      ),
      link: env.NEXT_PUBLIC_SITE_INSTAGRAM,
    },
    {
      label: t("SOCIALS.TWITTER"),
      icon: (
        <TwitterIcon
          aria-hidden
          className="text-white group-hover:text-accent group-hover:scale-110 transition-all h-5 w-5"
        />
      ),
      link: env.NEXT_PUBLIC_SITE_X,
    },
    {
      label: t("SOCIALS.TIKTOK"),
      icon: (
        <TikTokIcon
          aria-hidden
          className="text-white group-hover:text-accent group-hover:scale-110 transition-all h-5 w-5"
        />
      ),
      link: env.NEXT_PUBLIC_SITE_TIKTOK,
    },
    {
      label: t("SOCIALS.YOUTUBE"),
      icon: (
        <YoutubeIcon
          aria-hidden
          className="text-white group-hover:text-accent group-hover:scale-110 transition-all h-5 w-5"
        />
      ),
      link: env.NEXT_PUBLIC_SITE_YOUTUBE,
    },
    {
      label: t("SOCIALS.DISCORD"),
      icon: (
        <DiscordIcon
          aria-hidden
          className="text-white group-hover:text-accent group-hover:scale-110 transition-all h-5 w-5"
        />
      ),
      link: env.NEXT_PUBLIC_SITE_DISCORD,
    },
  ];

  return (
    <>
      {menuItems.map((menu) => {
        return (
          <div key={`${menu.colLabel}-column`} className="w-full lg:w-auto">
            <div className="mb-8 lg:mb-0">
              <div className="text-white text-lg font-semibold mb-6 relative before:absolute before:w-8 before:h-0.5 before:bg-accent before:-bottom-2 before:start-0">
                {menu.colLabel}
              </div>
              <ul className="space-y-4">
                {menu.items.map((item) => {
                  const isInternal = item.kind === "internal";

                  if (isInternal) {
                    return (
                      <li key={item.href.toString()} className="group">
                        <Link
                          className="text-white/70 hover:text-accent transition-all duration-300 block relative before:content-['>'] before:absolute before:-left-4 before:opacity-0 before:-translate-x-2 before:text-accent before:transition-all before:duration-300 group-hover:before:opacity-100 group-hover:before:translate-x-0"
                          href={item.href}
                          prefetch
                        >
                          <span className="inline-block group-hover:translate-x-1 transition-all duration-300">
                            {item.label}
                          </span>
                        </Link>
                      </li>
                    );
                  }

                  return (
                    <li key={item.url.toString()} className="group">
                      <a
                        className="text-white/70 hover:text-accent transition-all duration-300 block relative"
                        href={item.url.toString()}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        );
      })}

      <div className="w-full lg:w-auto">
        <div className="mb-8 lg:mb-0">
          <div className="text-white text-lg font-semibold mb-6 relative before:absolute before:w-8 before:h-0.5 before:bg-accent before:-bottom-2 before:start-0">
            {t("SOCIALS.TITLE")}
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {socialHandles.map((item) => (
              <a
                key={`${item.label}-footer-social-btn`}
                className="group"
                href={item.link.toString()}
                rel="noopener noreferrer"
                target="_blank"
              >
                <div className="w-10 h-10 bg-white/10 backdrop-blur-sm rounded-full flex items-center justify-center group-hover:bg-accent/20 transition-all duration-300 border border-transparent group-hover:border-accent/40 group-hover:-translate-y-1 group-hover:shadow-[0_0_15px_rgba(234,56,77,0.3)]">
                  {item.icon}
                </div>
                <span className="sr-only">{item.label}</span>
              </a>
            ))}
          </div>

          <a
            className="mt-5 inline-block transition-transform duration-300 hover:-translate-y-1"
            href={GOOGLE_PREFERRED_SOURCE_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            <Image
              alt={preferredSourceBadge.label}
              className="h-11 w-auto"
              loading="lazy"
              src={preferredSourceBadge.image}
            />
          </a>
        </div>
      </div>
    </>
  );
}
