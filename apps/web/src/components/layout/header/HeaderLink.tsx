'use client';

import { cn } from '@heroui/react';
import { Link, useRouter } from '@web/src/i18n/navigation';
import { useLocaleStore } from '@web/src/stores/locale';
import { useLocale } from 'next-intl';
import { useEffect } from 'react';

interface Props {
  item: {
    name: string;
    path: string;
    icon: React.ReactNode | null;
    isActive: boolean;
    perms: number;
    onClick?: () => void;
  };
  setIsDrawerOpened: (value: boolean) => void;
}

const HeaderLink = function HeaderLink({ item, setIsDrawerOpened }: Props) {
  const router = useRouter();
  const locale = useLocale();
  const { setPreferredLocale, isEnglishOnlyRoute } = useLocaleStore();

  // Store the user's preferred locale when it changes
  useEffect(() => {
    const pathname = window.location.pathname;

    // Don't store 'en' as a preference if we're on an English-only route
    if (!isEnglishOnlyRoute(pathname)) {
      setPreferredLocale(locale as any);
    }
  }, [locale, setPreferredLocale, isEnglishOnlyRoute]);

  // If this is a special item with onClick handler (like the "Free Godly" item)
  // if (item.onClick || item.path === '#support' || item.path.startsWith('#')) {
  //   return (
  //     <div
  //       className={cn(
  //         'cursor-pointer group inline-flex items-center justify-center gap-3',
  //         'relative h-16 px-5 transition-all duration-300 flex items-center',
  //         item.isActive ? 'bg-gradient-to-t from-transparent via-accent/[0.03] to-transparent' : ''
  //       )}
  //       onClick={() => {
  //         if (item.onClick) {
  //           item.onClick();
  //         }
  //         setIsDrawerOpened(false);
  //       }}
  //     >
  //       <div className="relative">
  //         <div
  //           className={cn(
  //             'transition-all duration-300 h-[15px] w-[15px] relative z-10',
  //             item.isActive ? '!fill-accent scale-110' : '!fill-white group-hover:!fill-accent'
  //           )}
  //         >
  //           {item.icon}
  //         </div>

  //         {/* Fancy glow effect */}
  //         <div
  //           className={cn(
  //             'absolute -inset-1 rounded-full opacity-0 blur-md bg-accent/20',
  //             'transition-all duration-500 ease-in-out',
  //             item.isActive ? 'opacity-100 animate-pulse' : 'group-hover:opacity-40'
  //           )}
  //         />
  //       </div>

  //       <p
  //         className={cn(
  //           'text-sm font-medium tracking-wide transition-all duration-300 whitespace-nowrap relative z-10',
  //           item.isActive
  //             ? 'text-accent font-bold scale-105'
  //             : 'text-white/90 group-hover:text-accent/90'
  //         )}
  //       >
  //         {item.name}
  //       </p>

  //       {/* Premium active indicator */}
  //       {item.isActive && (
  //         <>
  //           <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-accent/50 to-transparent" />
  //           <div className="absolute bottom-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-accent/30 to-transparent" />
  //           <div className="absolute -bottom-[1px] left-1/2 -translate-x-1/2 w-8 h-[1px] bg-accent/40" />
  //           <div className="absolute -bottom-[2px] left-1/2 -translate-x-1/2 w-4 h-[2px] bg-accent/20 blur-sm" />
  //         </>
  //       )}
  //     </div>
  //   );
  // }

  // For normal navigation links using Next.js Link but with localized routing
  return (
    <Link
      className={cn(
        'group inline-flex items-center justify-start min-[456px]:justify-center gap-3 w-full',
        'relative h-16 px-5 transition-all duration-300 flex items-center overflow-hidden',
        item.isActive ? 'bg-gradient-to-t from-transparent via-accent/[0.03] to-transparent' : ''
      )}
      href={item.path as any}
      prefetch={false}
      onClick={() => {
        setIsDrawerOpened(false);
      }}
    >
      <div className="relative">
        <div
          className={cn(
            'transition-all duration-300 h-[16px] w-[16px] relative z-10',
            item.isActive ? '!text-accent scale-110' : '!text-white group-hover:!text-accent'
          )}
        >
          {item.icon}
        </div>

        {/* Fancy glow effect */}
        <div
          className={cn(
            'absolute -inset-1 rounded-full opacity-0 blur-md bg-accent/20',
            'transition-all duration-500 ease-in-out',
            item.isActive ? 'opacity-100 animate-pulse' : 'group-hover:opacity-40'
          )}
        />
      </div>

      <p
        className={cn(
          'text-sm font-medium tracking-wide transition-all duration-300 whitespace-nowrap relative z-10',
          item.isActive
            ? 'text-accent font-bold scale-105'
            : 'text-white/90 group-hover:text-accent/90'
        )}
      >
        {item.name}
      </p>

      {/* Premium active indicator */}
      {item.isActive && (
        <>
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-accent/50 to-transparent" />
          <div className="absolute bottom-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-accent/30 to-transparent" />
          <div className="absolute -bottom-[1px] left-1/2 -translate-x-1/2 w-8 h-[1px] bg-accent/40" />
          <div className="absolute -bottom-[2px] left-1/2 -translate-x-1/2 w-4 h-[2px] bg-accent/20 blur-sm" />
        </>
      )}
    </Link>
  );
};

HeaderLink.displayName = 'HeaderLink';

export default HeaderLink;
