import FAQIcon from '@web/src/components/ui/icons/FaqIcon';
import TradeIcon from '@web/src/components/ui/icons/TradeIcon';
import { Sparkles } from 'lucide-react';

export const Header = (path: string, onCodeModalOpen: () => void) => {
  return [
    {
      name: 'Trade',
      path: '/trade',
      icon: <TradeIcon />,
      isActive: path.includes('trade') ?? false,
      perms: 0,
    },
    {
      name: 'FAQ',
      path: '/faq',
      icon: <FAQIcon />,
      isActive: path.includes('faq') ?? false,
      perms: 0,
    },
    {
      name: 'Free Godly',
      path: '#',
      icon: <Sparkles className="h-4 w-4" />,
      isActive: false,
      onClick: onCodeModalOpen,
      perms: 0,
    },
  ];
};
