import FAQIcon from "@web/src/components/ui/icons/FaqIcon";
import TradeIcon from "@web/src/components/ui/icons/TradeIcon";
import { Link } from "@web/src/i18n/navigation";
import { Coins, Sparkles } from "lucide-react";
import { ComponentProps } from "react";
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

export type NavigationItem = NavLinkItem | NavActionItem;

export const Header = (
  path: string,
  onCodeModalOpen: () => void,
  hasAppliedCode: boolean,
  t: (key: string) => string,
) => {
  const isPathActive = (segment: string) => path.includes(segment);

  const navItems: NavigationItem[] = [
    {
      kind: "link",
      name: t("COMMON.TRADE"),
      path: "/trade",
      icon: <TradeIcon />,
      isActive: isPathActive("trade"),
      perms: 0,
    },
    {
      kind: "link",
      name: t("NAV.FAQ"),
      path: "/faq",
      icon: <FAQIcon />,
      isActive: isPathActive("faq"),
      perms: 0,
    },
    {
      kind: "link",
      name: t("PAGES.VALUE_SHEET.TITLE"),
      path: "/values",
      icon: <Coins className="h-4 w-4" />,
      isActive: isPathActive("values"),
      perms: 0,
    },
  ];

  if (!hasAppliedCode) {
    navItems.push({
      kind: "action",
      name: t("NAV.FREE_GODLY"),
      onClick: onCodeModalOpen,
      icon: <Sparkles className="h-4 w-4" />,
      isActive: false,
      perms: 0,
    });
  }

  return navItems;
};
