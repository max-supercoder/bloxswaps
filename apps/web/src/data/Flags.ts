import USFlag from '@web/public/svg/countries/usa.svg';
import FranceFlag from '@web/public/svg/countries/france.svg';
import SpainFlag from '@web/public/svg/countries/spain.svg';
import GermanyFlag from '@web/public/svg/countries/germany.svg';
import ArabicFlag from '@web/public/svg/countries/arabic.svg';
import RussiaFlag from '@web/public/svg/countries/russia.svg';
import PortugalFlag from '@web/public/svg/countries/portugal.svg';
import StaticImageData from 'next/image';
import { Locale } from '@web/src/i18n';

export interface Flag {
    locale: Locale;
    flag: any; //todo: later
    name: string;
}

const flags: Flag[] = [
    { locale: 'en', flag: USFlag, name: 'English' },
    { locale: 'pt', flag: PortugalFlag, name: 'Português' },
    { locale: 'fr', flag: FranceFlag, name: 'Français' },
    { locale: 'es', flag: SpainFlag, name: 'Español' },
    { locale: 'de', flag: GermanyFlag, name: 'Deutsch' },
    { locale: 'ar', flag: ArabicFlag, name: 'العربية' },
    { locale: 'ru', flag: RussiaFlag, name: 'Pусский' }
];

export default flags;
