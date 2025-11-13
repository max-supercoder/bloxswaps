"use client";

import { cn } from "@heroui/react";
import { NavigationItem } from "@web/data/Navigation";
import { Link } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import { useLocaleStore } from "@web/src/stores/locale";
import { useLocale } from "next-intl";
import { useEffect } from "react";

interface Props {
  item: NavigationItem;
  onDrawerClose?: () => void;
}

const HeaderLink = function HeaderLink({ item, onDrawerClose }: Props) {
  const locale = useLocale();
  const { setPreferredLocale, isEnglishOnlyRoute } = useLocaleStore();

  // Store the user's preferred locale when it changes
  useEffect(() => {
    const pathname = window.location
      .pathname as (typeof routing.pathnames)[keyof typeof routing.pathnames];

    // Don't store 'en' as a preference if we're on an English-only route
    if (!isEnglishOnlyRoute(pathname)) {
      setPreferredLocale(locale);
    }
  }, [locale, setPreferredLocale, isEnglishOnlyRoute]);

  if (item.kind === "action") {
    return (
      <button
        type="button"
        className={cn(
          "cursor-pointer group inline-flex items-center justify-center gap-3 w-full",
          "relative h-16 px-5 transition-all duration-300 flex items-center overflow-hidden",
          item.isActive ? "bg-linear-to-t from-transparent via-accent/3 to-transparent" : "",
        )}
        onClick={() => {
          if (item.onClick) {
            item.onClick();
          }
          if (onDrawerClose) {
            onDrawerClose();
          }
        }}
      >
        <div className="relative">
          <div
            className={cn(
              "transition-all duration-300 h-4 w-4 relative z-10",
              item.isActive ? "text-accent! scale-110" : "text-white! group-hover:text-accent!",
            )}
          >
            {item.icon}
          </div>

          {/* Fancy glow effect */}
          <div
            className={cn(
              "absolute -inset-1 rounded-full opacity-0 blur-md bg-accent/20",
              "transition-all duration-500 ease-in-out",
              item.isActive ? "opacity-100 animate-pulse" : "group-hover:opacity-40",
            )}
          />
        </div>

        <p
          className={cn(
            "text-sm font-medium tracking-wide transition-all duration-300 whitespace-nowrap relative z-10",
            item.isActive
              ? "text-accent font-bold scale-105"
              : "text-white/90 group-hover:text-accent/90",
          )}
        >
          {item.name}
        </p>

        {/* Premium active indicator */}
        {item.isActive && (
          <>
            <div className="absolute top-0 inset-x-0 h-px bg-linear-to-r from-transparent via-accent/50 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 h-px bg-linear-to-r from-transparent via-accent/30 to-transparent" />
            <div className="absolute -bottom-px left-1/2 -translate-x-1/2 w-8 h-px bg-accent/40" />
            <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-4 h-0.5 bg-accent/20 blur-sm" />
          </>
        )}
      </button>
    );
  }

  if (item.kind === "link") {
    // For normal navigation links using Next.js Link but with localized routing
    return (
      <Link
        className={cn(
          "group inline-flex items-center justify-start min-[456px]:justify-center gap-3 w-full",
          "relative h-16 px-5 transition-all duration-300 flex items-center overflow-hidden",
          item.isActive ? "bg-linear-to-t from-transparent via-accent/3 to-transparent" : "",
        )}
        href={item.path}
        // only prefetch the trade page for quicker navigation
        prefetch={item.path === "/trade"}
        onClick={() => {
          if (onDrawerClose) {
            onDrawerClose();
          }
        }}
      >
        <div className="relative">
          <div
            className={cn(
              "transition-all duration-300 h-4 w-4 relative z-10",
              item.isActive ? "text-accent! scale-110" : "text-white! group-hover:text-accent!",
            )}
          >
            {item.icon}
          </div>

          {/* Fancy glow effect */}
          <div
            className={cn(
              "absolute -inset-1 rounded-full opacity-0 blur-md bg-accent/20",
              "transition-all duration-500 ease-in-out",
              item.isActive ? "opacity-100 animate-pulse" : "group-hover:opacity-40",
            )}
          />
        </div>

        <p
          className={cn(
            "text-sm font-medium tracking-wide transition-all duration-300 whitespace-nowrap relative z-10",
            item.isActive
              ? "text-accent font-bold scale-105"
              : "text-white/90 group-hover:text-accent/90",
          )}
        >
          {item.name}
        </p>

        {/* Premium active indicator */}
        {item.isActive && (
          <>
            <div className="absolute top-0 inset-x-0 h-px bg-linear-to-r from-transparent via-accent/50 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 h-px bg-linear-to-r from-transparent via-accent/30 to-transparent" />
            <div className="absolute -bottom-px left-1/2 -translate-x-1/2 w-8 h-px bg-accent/40" />
            <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-4 h-0.5 bg-accent/20 blur-sm" />
          </>
        )}
      </Link>
    );
  }
};

HeaderLink.displayName = "HeaderLink";

export default HeaderLink;
