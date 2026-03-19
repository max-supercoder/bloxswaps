import ArabicFlag from "@web/public/svg/countries/arabic.svg";
import FranceFlag from "@web/public/svg/countries/france.svg";
import GermanyFlag from "@web/public/svg/countries/germany.svg";
import PolandFlag from "@web/public/svg/countries/poland.svg";
import PortugalFlag from "@web/public/svg/countries/portugal.svg";
import RussiaFlag from "@web/public/svg/countries/russia.svg";
import SpainFlag from "@web/public/svg/countries/spain.svg";
import USFlag from "@web/public/svg/countries/usa.svg";
import type { Locale } from "@web/src/i18n/request";
import type { StaticImport } from "next/dist/shared/lib/get-img-props";

export interface Flag {
  locale: Locale;
  flag: StaticImport;
  name: string;
  abbr: string;
}

export const DEFAULT_FLAG: Flag = {
  locale: "en",
  flag: USFlag,
  name: "English",
  abbr: "EN",
};

const flags: Flag[] = [
  { locale: "en", flag: USFlag, name: "English", abbr: "EN" },
  { locale: "pt", flag: PortugalFlag, name: "Português", abbr: "PT" },
  { locale: "fr", flag: FranceFlag, name: "Français", abbr: "FR" },
  { locale: "es", flag: SpainFlag, name: "Español", abbr: "ES" },
  { locale: "de", flag: GermanyFlag, name: "Deutsch", abbr: "DE" },
  { locale: "ar", flag: ArabicFlag, name: "عربي", abbr: "عربي" },
  { locale: "pl", flag: PolandFlag, name: "Polski", abbr: "PL" },
  { locale: "ru", flag: RussiaFlag, name: "Pусский", abbr: "RU" },
];

export default flags;
