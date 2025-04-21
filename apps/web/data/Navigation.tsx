import FAQIcon from '@web/src/components/ui/icons/FaqIcon';
import TradeIcon from '@web/src/components/ui/icons/TradeIcon';
import { FaDiscord } from 'react-icons/fa';

export const Header = (path: string) => {
  return [
    {
      name: 'Trade',
      path: '/trade',
      icon: <TradeIcon />,
      isActive: path.includes('trade') ?? false,
      perms: 0,
    },
    {
      name: 'Discord',
      path: '/discord',
      icon: <FaDiscord />,
      isActive: path.includes('store') ?? false,
      perms: 0,
    },
    {
      name: 'FAQ',
      path: '/#faq',
      icon: <FAQIcon />,
      isActive: path.includes('store') ?? false,
      perms: 0,
    },
  ];
};
