import { Button, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger } from '@heroui/react';
import flags, { DEFAULT_FLAG } from '@web/src/constants/flags';
import { usePathname, useRouter } from '@web/src/i18n/navigation';
import { Locale } from '@web/src/i18n/request';
import { ChevronDown } from 'lucide-react';
import { useLocale } from 'next-intl';
import Image from 'next/image';

export default function LanguageDropdown() {
  const pathname = usePathname();
  const router = useRouter();
  const currentLocale = useLocale();
  const currentFlag = flags.find((flag) => flag.locale === currentLocale) ?? DEFAULT_FLAG;

  const onAction = (key: React.Key) => {
    const locale = key as Locale;
    document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000`;
    router.push(pathname, { locale });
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
        selectedKeys={[currentLocale]}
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
