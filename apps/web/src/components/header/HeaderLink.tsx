'use client';

// import { useTranslations } from 'next-intl';
import { joinClasses } from '@web/src/utls/joinClasses';
import Link from 'next/link';
// import OrderStatusDropdown from './OrderStatusDropdown';

interface Props {
    item: {
        name: string;
        path: string;
        icon: JSX.Element | null;
        isActive: boolean;
        perms: number;
    };
    setIsDrawerOpened: (value: boolean) => void;
}

export default function HeaderLink({ item, setIsDrawerOpened }: Props) {

    // if (item.name === t('HEADER.NAVIGATION.ORDER_STATUS')) {
    //     return (
    //         <div className='font-display font-medium'>
    //             <OrderStatusDropdown isActive={item.isActive} />
    //         </div>
    //     );
    // }

    if (item.path === '#support') {
        return (
            <div
                className={joinClasses(
                    'px-1 2xl:pb-6 font-display cursor-pointer group inline-flex items-center justify-center gap-1.5 text-white/80 text-lg md:text-sm font-medium 2xl:hover:border-b-3 2xl:hover:border-brand-primary/60',
                    item.isActive && '2xl:border-b-3 border-brand-primary'
                )}
            >
                <div
                    className={joinClasses(
                        'group-hover:text-brand-primary transition-all',
                        item.isActive ? 'text-brand-primary' : 'text-white/80'
                    )}
                >
                    {item.icon}
                </div>
                <p
                    className={joinClasses(
                        'text-end transition group-hover:text-brand-primary whitespace-nowrap',
                        item.isActive ? 'text-brand-primary' : 'text-white/80'
                    )}
                >
                    {item.name}
                </p>
            </div>
        );
    }

    return (
        <Link
            className={joinClasses(
                'px-1 2xl:pb-6 font-display group inline-flex items-center justify-center gap-1.5 text-white/80 text-lg md:text-sm font-medium 2xl:hover:border-b-3 2xl:hover:border-brand-primary/75',
                item.isActive && '2xl:border-b-3 border-brand-primary',
                item.icon === null && '!text-base',
                item.name === 'Shop Anime Defenders' && 'mb-2'
            )}
            href={item.path}
            onClick={() => {
                setIsDrawerOpened(false);
            }}
        >
            <div
                className={joinClasses(
                    'group-hover:text-brand-primary/75 transition-all',
                    item.isActive ? 'text-brand-primary' : 'text-white/80'
                )}
            >
                {item.icon}
            </div>
            <p
                className={joinClasses(
                    'text-end transition group-hover:text-brand-primary/75 whitespace-nowrap',
                    item.isActive ? 'text-brand-primary' : 'text-white/80'
                )}
            >
                {item.name}
            </p>
        </Link>
    );
}
