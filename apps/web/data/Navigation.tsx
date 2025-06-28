import FAQIcon from '@web/src/components/ui/icons/FaqIcon';
import TradeIcon from '@web/src/components/ui/icons/TradeIcon';
import { Sparkles } from 'lucide-react';

export interface NavigationItem {
  name: string;
  path: string;
  icon: React.ReactNode;
  isActive: boolean;
  perms: number;
  onClick?: () => void;
}

export const Header = (
  path: string,
  onCodeModalOpen: () => void,
  hasAppliedCode: boolean,
  t?: (key: string) => string
) => {
  // Simplify active detection by checking if the path includes the route segment
  const isPathActive = (segment: string) => path.includes(segment);

  const navItems: NavigationItem[] = [
    {
      name: t ? t('COMMON.TRADE') : 'Trade',
      path: '/trade',
      icon: <TradeIcon />,
      isActive: isPathActive('trade'),
      perms: 0,
    },
    {
      name: t ? t('NAV.FAQ') : 'FAQ',
      path: '/faq',
      icon: <FAQIcon />,
      isActive: isPathActive('faq'),
      perms: 0,
    },
  ];

  if (!hasAppliedCode) {
    navItems.push({
      name: t ? t('NAV.FREE_GODLY') : 'Free Godly',
      path: '#',
      icon: <Sparkles className="h-4 w-4" />,
      isActive: false,
      onClick: () => onCodeModalOpen(),
      perms: 0,
    });
  }

  return navItems;
};
