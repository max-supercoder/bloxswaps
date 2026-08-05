import ArabicFlag from "@web/public/svg/countries/arabic.svg";
import CzechiaFlag from "@web/public/svg/countries/czechia.svg";
import FranceFlag from "@web/public/svg/countries/france.svg";
import GermanyFlag from "@web/public/svg/countries/germany.svg";
import GreeceFlag from "@web/public/svg/countries/greece.svg";
import IndiaFlag from "@web/public/svg/countries/india.svg";
import IndonesiaFlag from "@web/public/svg/countries/indonesia.svg";
import ItalyFlag from "@web/public/svg/countries/italy.svg";
import JapanFlag from "@web/public/svg/countries/japan.svg";
import KoreaFlag from "@web/public/svg/countries/korea.svg";
import MalaysiaFlag from "@web/public/svg/countries/malaysia.svg";
import NetherlandsFlag from "@web/public/svg/countries/netherlands.svg";
import PhilippinesFlag from "@web/public/svg/countries/philippines.svg";
import PolandFlag from "@web/public/svg/countries/poland.svg";
import PortugalFlag from "@web/public/svg/countries/portugal.svg";
import RomaniaFlag from "@web/public/svg/countries/romania.svg";
import RussiaFlag from "@web/public/svg/countries/russia.svg";
import SpainFlag from "@web/public/svg/countries/spain.svg";
import SwedenFlag from "@web/public/svg/countries/sweden.svg";
import TurkeyFlag from "@web/public/svg/countries/turkey.svg";
import USFlag from "@web/public/svg/countries/usa.svg";
import type { StaticImport } from "next/dist/shared/lib/get-img-props";
import type { Locale } from "../i18n/utils";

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
  { locale: "ro", flag: RomaniaFlag, name: "Română", abbr: "RO" },
  { locale: "ph", flag: PhilippinesFlag, name: "Filipino", abbr: "PH" },
  { locale: "my", flag: MalaysiaFlag, name: "Melayu", abbr: "MY" },
  { locale: "it", flag: ItalyFlag, name: "Italiano", abbr: "IT" },
  { locale: "id", flag: IndonesiaFlag, name: "Indonesia", abbr: "ID" },
  { locale: "nl", flag: NetherlandsFlag, name: "Nederlands", abbr: "NL" },
  { locale: "hi", flag: IndiaFlag, name: "हिन्दी", abbr: "HI" },
  { locale: "tr", flag: TurkeyFlag, name: "Türkçe", abbr: "TR" },
  { locale: "ko", flag: KoreaFlag, name: "한국어", abbr: "KO" },
  { locale: "ja", flag: JapanFlag, name: "日本語", abbr: "JA" },
  { locale: "sv", flag: SwedenFlag, name: "Svenska", abbr: "SV" },
  { locale: "el", flag: GreeceFlag, name: "Ελληνικά", abbr: "EL" },
  { locale: "cs", flag: CzechiaFlag, name: "Čeština", abbr: "CS" },
];

export default flags;
