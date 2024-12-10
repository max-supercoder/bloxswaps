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
    //         <div className='font-rubik font-medium'>
    //             <OrderStatusDropdown isActive={item.isActive} />
    //         </div>
    //     );
    // }

    if (item.path === '#support') {
        return (
            <div
                className={joinClasses(
                    'cursor-pointer group inline-flex items-center justify-center gap-1.5',
                    item.isActive && '2xl:border-b-3 border-accent'
                )}
            >
                <div
                    className={joinClasses(
                        'group-hover:text-accent transition-all h-[15px] w-[15px]',
                        item.isActive ? '!fill-accent' : '!fill-white'
                    )}
                >
                    {item.icon}
                </div>
                <p
                    className={joinClasses(
                        'text-sm font-bold text-end transition group-hover:text-accent whitespace-nowrap',
                        item.isActive ? 'text-accent' : 'text-white'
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
                'group inline-flex items-center justify-start min-[456px]:justify-center gap-1.5 w-full',
            )}
            href={item.path}
            onClick={() => {
                setIsDrawerOpened(false);
            }}
        >
            <div
                className={joinClasses(
                    'group-hover:text-accent/75 transition-all',
                    item.isActive ? 'text-accent' : 'text-white'
                )}
            >
                {item.icon}
            </div>
            <p
                className={joinClasses(
                    'text-end transition group-hover:text-accent/75 whitespace-nowrap',
                    item.isActive ? 'text-accent' : 'text-white'
                )}
            >
                {item.name}
            </p>
        </Link>
    );
}
