// import { CartIcon } from '@web/components/icons';
import { usePathname } from '@web/navigation';
import FAQIcon from '@web/src/components/icons/FaqIcon';
import LiveSupportIcon from '@web/src/components/icons/LiveSupportIcon';
import TradeIcon from '@web/src/components/icons/TradeIcon';
import { useTranslations } from 'next-intl';

export const Header = () => {
    const t = useTranslations();
    const path = usePathname();

    return [
        {
            name: "Trade",
            path: '/trade',
            icon: <TradeIcon />,
            isActive: path.includes('trade') ?? false,
            perms: 0
        },
        {
            name: "Live support",
            path: '/',
            icon: <LiveSupportIcon />,
            isActive: path.includes('store') ?? false,
            perms: 0
        },
        {
            name: "FAQ",
            path: '/#faq',
            icon: <FAQIcon />,
            isActive: path.includes('store') ?? false,
            perms: 0
        },
    ];
};
