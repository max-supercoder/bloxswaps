import {
  ArrowsLeftRightIcon,
  CoinsIcon,
  GiftIcon,
  LifebuoyIcon,
  MagnifyingGlassIcon,
  SparkleIcon,
  SwapIcon,
} from "@phosphor-icons/react";
import type { Link } from "@web/src/i18n/navigation";
import type { Locale } from "@web/src/i18n/utils";
import type { ComponentProps } from "react";
export type Href = ComponentProps<typeof Link>["href"];

type BaseItem = {
  name: string;
  icon: React.ReactNode;
  isActive: boolean;
  perms: number;
};

export type NavLinkItem = BaseItem & {
  kind: "link";
  path: Href;
};

export type NavActionItem = BaseItem & {
  kind: "action";
  onClick: () => void;
};

export type NavDropdownItem = {
  kind: "dropdown";
  name: string;
  icon?: React.ReactNode;
  perms: number;
  children: NavLinkItem[];
};

export type NavigationItem = NavLinkItem | NavActionItem | NavDropdownItem;

export const Header = (
  path: string,
  onCodeModalOpen: () => void,
  hasAppliedCode: boolean,
  t: (key: string) => string,
  locale: Locale,
) => {
  const isPathActive = (segment: string) =>
    locale === "en"
      ? path.split("/")[1] === segment
      : path.split("/")[2] === segment;

  const navItems: NavigationItem[] = [
    {
      kind: "link",
      name: t("COMMON.TRADE"),
      path: "/trade-mm2",
      icon: <SwapIcon size={18} weight="duotone" />,
      isActive: isPathActive("trade-mm2"),
      perms: 0,
    },
    {
      kind: "dropdown",
      name: t("NAV.VALUES"),
      icon: <CoinsIcon size={18} weight="duotone" />,
      perms: 0,
      children: [
        {
          kind: "link",
          name: t("PAGES.VALUE_SHEET.TITLE"),
          path: "/mm2-values",
          icon: <CoinsIcon size={18} weight="duotone" />,
          isActive: isPathActive("mm2-values"),
          perms: 0,
        },
        {
          kind: "link",
          name: t("NAV.TRADE_CHECKER"),
          path: "/mm2-trade-checker",
          icon: <ArrowsLeftRightIcon size={18} weight="duotone" />,
          isActive: isPathActive("mm2-trade-checker"),
          perms: 0,
        },
        {
          kind: "link",
          name: t("NAV.INVENTORY_TRACKER"),
          path: "/inventory-tracker",
          icon: <MagnifyingGlassIcon size={18} weight="duotone" />,
          isActive: isPathActive("inventory-tracker"),
          perms: 0,
        },
      ],
    },
    {
      kind: "link",
      name: t("NAV.FAQ"),
      path: "/faq",
      icon: <LifebuoyIcon size={18} weight="duotone" />,
      isActive: isPathActive("faq"),
      perms: 0,
    },
    {
      kind: "link",
      name: t("NAV.FREE_MM2_ITEMS"),
      path: "/free-mm2-items",
      icon: <GiftIcon size={18} weight="duotone" />,
      isActive: isPathActive("free-mm2-items"),
      perms: 0,
    },
  ];

  if (!hasAppliedCode) {
    navItems.push({
      kind: "action",
      name: t("NAV.CREATOR_CODE"),
      onClick: onCodeModalOpen,
      icon: <SparkleIcon size={18} weight="duotone" />,
      isActive: false,
      perms: 0,
    });
  }

  return navItems;
};
