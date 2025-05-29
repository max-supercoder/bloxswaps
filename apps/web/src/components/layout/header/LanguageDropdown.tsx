import { Button, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger } from '@heroui/react';
import flags, { DEFAULT_FLAG } from '@web/src/constants/flags';
import { usePathname, useRouter } from '@web/src/i18n/navigation';
import { Locale } from '@web/src/i18n/request';
import { useLocaleStore } from '@web/src/stores/locale';
import { ChevronDown } from 'lucide-react';
import { useLocale } from 'next-intl';
import Image from 'next/image';
import { useEffect, useState } from 'react';

export default function LanguageDropdown() {
  const pathname = usePathname();
  const router = useRouter();
  const currentLocale = useLocale() as Locale;
  const [selectedLocale, setSelectedLocale] = useState<Locale>(currentLocale);

  // Connect to our locale store
  const { preferredLocale, setPreferredLocale, isEnglishOnlyRoute } = useLocaleStore();

  // Calculate the effective locale
  const effectiveLocale = isEnglishOnlyRoute(pathname) ? ('en' as Locale) : selectedLocale;

  // Find the current flag to display based on the selected locale
  const currentFlag = flags.find((flag) => flag.locale === effectiveLocale) ?? DEFAULT_FLAG;

  // Update local state when the URL locale changes
  useEffect(() => {
    setSelectedLocale(currentLocale);

    // Update the store if not on English-only route
    if (!isEnglishOnlyRoute(pathname)) {
      setPreferredLocale(currentLocale);
    }
  }, [currentLocale, pathname, setPreferredLocale, isEnglishOnlyRoute]);

  const onAction = (key: React.Key) => {
    const locale = key as Locale;

    // Immediately update the local state
    setSelectedLocale(locale);

    // Update the store
    setPreferredLocale(locale);

    // Navigate to the new locale
    router.push(pathname, { locale: locale });
  };

  return (
    <Dropdown shouldBlockScroll={false}>
      <DropdownTrigger>
        <Button
          aria-label="Select language"
          className="w-fit flex p-[11px] bg-grad-1 shadow-custom-light rounded-md cursor-pointer items-center justify-center"
        >
          <Image
            alt={currentFlag.locale}
            className="h-full w-full max-h-[18px] max-w-[18px]"
            src={currentFlag.flag}
          />
          <span className="text-white text-sm font-semibold ">
            {currentFlag.name.substring(0, 3).toUpperCase()}
          </span>
          <ChevronDown className="h-3 w-3" />
        </Button>
      </DropdownTrigger>
      <DropdownMenu
        aria-label="Language selection"
        className="overflow-auto max-h-96 text-white rounded-lg"
        items={flags}
        selectedKeys={[effectiveLocale]}
        selectionMode="single"
        variant="flat"
        onAction={onAction}
      >
        {(item) => (
          <DropdownItem
            key={item.locale}
            startContent={
              <Image
                alt={item.locale}
                className="max-w-4 max-h-4 md:max-w-5 md:max-h-5"
                src={item.flag}
              />
            }
            textValue={item.name}
          >
            <span className="text-white text-xs md:text-sm font-semibold leading-tight">
              {item.name}
            </span>
          </DropdownItem>
        )}
      </DropdownMenu>
    </Dropdown>
  );
}
