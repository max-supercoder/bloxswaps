import DeBadge from "@web/public/images/google-preferred-source/de.png";
import EnBadge from "@web/public/images/google-preferred-source/en.png";
import EsBadge from "@web/public/images/google-preferred-source/es.png";
import FrBadge from "@web/public/images/google-preferred-source/fr.png";
import HiBadge from "@web/public/images/google-preferred-source/hi.png";
import JaBadge from "@web/public/images/google-preferred-source/ja.png";
import KoBadge from "@web/public/images/google-preferred-source/ko.png";
import PtBadge from "@web/public/images/google-preferred-source/pt.png";
import RuBadge from "@web/public/images/google-preferred-source/ru.png";
import SvBadge from "@web/public/images/google-preferred-source/sv.png";
import TrBadge from "@web/public/images/google-preferred-source/tr.png";
import type { StaticImport } from "next/dist/shared/lib/get-img-props";
import type { Locale } from "../i18n/utils";

// Google's source preferences tool, prefilled with our domain
export const GOOGLE_PREFERRED_SOURCE_URL =
  "https://google.com/preferences/source?q=bloxswaps.com";

export interface PreferredSourceBadge {
  image: StaticImport;
  // The text baked into the image — kept next to it so the alt matches what's rendered
  label: string;
}

export const DEFAULT_PREFERRED_SOURCE_BADGE: PreferredSourceBadge = {
  image: EnBadge,
  label: "Add as a preferred source on Google",
};

// Locales we're about to ship — drop this once they're part of Locale.
type UpcomingLocale = "hi" | "ja" | "ko" | "sv" | "tr";

// Google only ships official button assets for these languages — every other locale gets the English one.
const preferredSourceBadges: Partial<
  Record<Locale | UpcomingLocale, PreferredSourceBadge>
> = {
  en: DEFAULT_PREFERRED_SOURCE_BADGE,
  de: { image: DeBadge, label: "Als bevorzugte Quelle auf Google hinzufügen" },
  es: { image: EsBadge, label: "Añadir como fuente preferida en Google" },
  fr: {
    image: FrBadge,
    label: "Ajouter en tant que source préférée sur Google",
  },
  hi: { image: HiBadge, label: "Google पर पसंदीदा सोर्स के तौर पर जोड़ें" },
  ja: { image: JaBadge, label: "Google で優先するソースとして追加" },
  ko: { image: KoBadge, label: "Google에서 선호하는 출처로 추가" },
  pt: { image: PtBadge, label: "Adicione como fonte preferencial no Google" },
  ru: {
    image: RuBadge,
    label: "Добавить в список основных источников в Google",
  },
  sv: { image: SvBadge, label: "Lägg till som önskad källa på Google" },
  tr: {
    image: TrBadge,
    label: "Google'da tercih edilen kaynak olarak ekleyin",
  },
};

export default preferredSourceBadges;
