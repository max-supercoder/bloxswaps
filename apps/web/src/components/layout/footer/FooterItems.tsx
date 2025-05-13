import {
  DiscordIcon,
  InstagramIcon,
  TikTokIcon,
  TwitterIcon,
  YoutubeIcon,
} from '@web/src/components/ui/icons/SocialIcons';
import env from 'env.mjs';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
interface MenuItem {
  href: string;
  label: string;
}

interface SocialMedia {
  label: string;
  icon: any;
  link: string;
}

export default function FooterItems() {
  const t = useTranslations();

  const menuItems: MenuItem[][] = [
    [
      { href: '/blog', label: 'Blog' },
      //{ href: '/affiliate', label: 'Affiliate' },[]
    ],
    [
      { href: '/faq', label: 'FAQ' },
      { href: env.NEXT_PUBLIC_SITE_DISCORD, label: 'Discord' },
    ],
    [],
  ];

  const socialHandles: SocialMedia[] = [
    {
      label: 'IG',
      icon: (
        <InstagramIcon
          aria-label="instagram"
          className="text-white group-hover:text-accent group-hover:scale-110 transition-all h-4 w-4"
        />
      ),
      link: env.NEXT_PUBLIC_SITE_INSTAGRAM,
    },
    {
      label: 'X',
      icon: (
        <TwitterIcon
          aria-label="x"
          className="text-white group-hover:text-accent group-hover:scale-110 transition-all h-5 w-5"
        />
      ),
      link: env.NEXT_PUBLIC_SITE_X,
    },
    {
      label: 'Tiktok',
      icon: (
        <TikTokIcon
          aria-label="tiktok"
          className="text-white group-hover:text-accent group-hover:scale-110 transition-all h-5 w-5"
        />
      ),
      link: env.NEXT_PUBLIC_SITE_TIKTOK,
    },
    {
      label: 'Youtube',
      icon: (
        <YoutubeIcon
          aria-label="youtube"
          className="text-white group-hover:text-accent group-hover:scale-110 transition-all h-5 w-5"
        />
      ),
      link: env.NEXT_PUBLIC_SITE_YOUTUBE,
    },
    {
      label: 'Discord',
      icon: (
        <DiscordIcon
          aria-label="discord"
          className="text-white group-hover:text-accent group-hover:scale-110 transition-all h-5 w-5"
        />
      ),
      link: env.NEXT_PUBLIC_SITE_DISCORD,
    },
  ];

  return (
    <>
      {menuItems.map((menu, index) => {
        if (index !== 2) {
          return (
            <div key={index} className="w-full lg:w-auto">
              <div className="mb-8 lg:mb-0">
                <h3 className="text-white text-lg font-semibold mb-6 relative before:absolute before:w-8 before:h-[2px] before:bg-accent before:-bottom-2 before:left-0">
                  {index === 0
                    ? t('FOOTER.LABEL_2')
                    : index === 1
                      ? t('FOOTER.LABEL_3')
                      : t('FOOTER.LABEL_4')}
                </h3>
                <ul className="space-y-4">
                  {menu.map(({ href, label }) => (
                    <li key={href} className="group">
                      <Link
                        className="text-white/70 hover:text-accent transition-all duration-300 block relative"
                        href={href}
                        target={href.split('.').pop() === 'com' ? '_blank' : '_parent'}
                      >
                        <span className="absolute -left-4 opacity-0 transform -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 text-accent">
                          ›
                        </span>
                        <span className="inline-block group-hover:translate-x-1 transition-all duration-300">
                          {label}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        }

        return (
          <div key={index} className="w-full lg:w-auto">
            <div className="mb-8 lg:mb-0">
              <h3 className="text-white text-lg font-semibold mb-6 relative before:absolute before:w-8 before:h-[2px] before:bg-accent before:-bottom-2 before:left-0">
                {t('FOOTER.LABEL_4')}
              </h3>
              <div className="flex items-center gap-3 flex-wrap">
                {socialHandles.map((item, idx) => (
                  <Link
                    key={idx}
                    className="group"
                    href={item.link}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <div className="w-10 h-10 bg-white/10 backdrop-blur-sm rounded-full flex items-center justify-center group-hover:bg-accent/20 transition-all duration-300 border border-transparent group-hover:border-accent/40 group-hover:-translate-y-1 group-hover:shadow-[0_0_15px_rgba(234,56,77,0.3)]">
                      {item.icon}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}
