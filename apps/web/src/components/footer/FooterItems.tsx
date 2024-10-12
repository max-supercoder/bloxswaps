/* eslint-disable no-nested-ternary */
import { DiscordIcon, InstagramIcon, TwitterIcon } from '@web/src/components/icons/SocialIcons';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

interface MenuItem {
    href: string;
    label: string;
}

interface SocialMedia {
    label: string;
    icon: any;
    link: any;
}

export default function FooterItems() {
    const t = useTranslations();

    const menuItems: MenuItem[][] = [
        [
            { href: '/order-lookup', label: "lookup" },
            { href: '/blog', label: "blog" },
            { href: '/affiliate', label: "affiliate" }
        ],
        [
            { href: '/help/frequently-asked-questions', label: "faq" },
            { href: 'https://status.bloxswaps.com', label: "status" },
            { href: 'https://www.trustpilot.com/review/bloxswaps.com', label: "trustpilot-reviews" }
        ],
        []
    ];

    const socialHandles: SocialMedia[] = [
        {
            label: 'IG',
            icon: (
                <InstagramIcon
                    aria-label="instagram"
                    className='text-white group-hover:text-brand-primary group-hover:scale-110 transition-all h-4 w-4'
                />
            ),
            link: 'https://www.instagram.com/bloxswaps/'
        },
        {
            label: 'X',
            icon: (
                <TwitterIcon
                    aria-label="twitter"
                    className='text-white group-hover:text-brand-primary group-hover:scale-110 transition-all h-5 w-5'
                />
            ),
            link: 'https://twitter.com/bloxswaps'
        },
        {
            label: 'Disc',
            icon: (
                <DiscordIcon
                    aria-label="discord"
                    className='text-white group-hover:text-brand-primary group-hover:scale-110 transition-all h-5 w-5'
                />
            ),
            link: 'https://discord.gg/xsUfEYrMWq'
        }
    ];

    return (
        <>
            {menuItems.map((menu, index) => {
                if (index !== 2) {
                    return (
                        <div className={index === 1 ? 'pr-[30px] sm:pr-0' : ''} key={index}>
                            <div className={`widget widget-menu w-max style-${index + 1}`}>
                                <h5 className='text-white text-xl font-semibold mb-5'>
                                    {index === 0
                                        ? t('FOOTER.LABEL_2')
                                        : index === 1
                                            ? t('FOOTER.LABEL_3')
                                            : index === 2
                                                ? t('FOOTER.LABEL_4')
                                                : t('FOOTER.LABEL_4')}
                                </h5>
                                <ul>
                                    {menu.map(({ href, label }) => {

                                        return (
                                            <li
                                                key={href}
                                                className='group pb-4 text-white/70 text-base font-medium leading-normal relative w-fit font-display'
                                            >
                                                <Link href={href} target={href.split('.').pop() === 'com' ? '_blank' : '_parent'}>
                                                    <p className='group-hover:translate-x-1 group-hover:text-brand-primary transition-all group-hover:border-b-1 group-hover:border-brand-primary'>
                                                        {label}
                                                    </p>
                                                </Link>
                                            </li>
                                        );


                                    })}
                                </ul>
                            </div>
                        </div>
                    );
                }
                return (
                    <div className='w-full sm:w-max' key={index}>
                        <div
                            className={`widget widget-menu w-full style-${index + 1} flex justify-between flex-row sm:flex-col gap-5 sm:gap-0`}
                        >
                            <div>
                                <h5 className='text-white text-xl font-semibold mb-5'>{t('FOOTER.LABEL_4')}</h5>
                                <div className='flex items-center gap-2 md:gap-3 w-max max-w-[208px] flex-wrap'>
                                    {socialHandles.map((item, idx) => (
                                        <Link key={idx} href={item.link} className='group'>
                                            <div className='w-10 h-10 bg-white/15 group-hover:bg-white/5 group-hover:shadow-2xl group-hover:drop-shadow-lg rounded-full flex items-center justify-center group-hover:-translate-y-0.5 transition-all border-1 border-transparent group-hover:border-brand-primary font-display'>
                                                {item.icon}
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </div>

                        </div>
                    </div>
                );
            })}
        </>
    );
}
