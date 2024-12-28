import { Button, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger } from '@nextui-org/react';
import { usePathname, useRouter } from '@web/navigation';
import flags from '@web/src/data/Flags';
import { Locale } from '@web/src/i18n';
import { ChevronDown } from 'lucide-react';
import Image from 'next/image';
import { useLocale } from 'next-intl';

export default function LanguageDropdown() {
    const pathname = usePathname();
    const router = useRouter();
    const currentLocale = useLocale();
    const currentFlag = flags.find(flag => flag.locale === currentLocale);

    function changeLocale(locale: Locale) {
        document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000`;
        router.push(pathname, { locale });
    }

    return (
        <Dropdown
            aria-labelledby="language-selector"
            className='overflow-auto max-h-full p-0 bg-grad-1 shadow-custom-light rounded-md transition-all duration-500 ease-in-out'
        >
            <DropdownTrigger>
                <Button
                    aria-label="language-selector"
                    className='w-fit flex p-[11px] bg-grad-1 shadow-custom-light rounded-md cursor-pointer items-center justify-center'
                >
                    <Image 
                        src={currentFlag?.flag} 
                        className='h-full w-full max-h-[18px] max-w-[18px]' 
                        alt={currentFlag?.locale || ''} 
                    />
                    <span className='text-white text-sm font-semibold font-rubik'>
                        {currentFlag?.name.substring(0, 3).toUpperCase()}
                    </span>
                    <span><ChevronDown height={10} width={10} /></span>
                </Button>
            </DropdownTrigger>
            <DropdownMenu
                aria-label="language-selector"
                className='overflow-auto max-h-96 bg-[#212c46] text-white border-1 border-white-12 rounded-lg'
                disallowEmptySelection
                selectionMode='single'
                variant='flat'
            >
                {flags.map(locale => (
                    <DropdownItem
                        textValue={locale.name}
                        key={locale.locale}
                        className='hover:bg-white/15'
                        aria-label={locale.name}
                        onPress={() => changeLocale(locale.locale)}
                    >
                        <div className='flex items-center gap-2 my-0.5 md:my-1 w-full'>
                            <Image src={locale.flag} className='max-w-4 max-h-4 md:max-w-5 md:max-h-5' alt={locale.locale} />
                            <p className='text-white text-xs md:text-sm font-semibold leading-tight'>{locale.name}</p>
                        </div>
                    </DropdownItem>
                ))}
            </DropdownMenu>
        </Dropdown>
    );
}
