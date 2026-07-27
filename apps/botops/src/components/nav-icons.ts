import type { NAV_ITEMS } from "@botops/src/constants/nav";
import type { Icon } from "@phosphor-icons/react";
import {
  CookieIcon,
  GaugeIcon,
  HardDrivesIcon,
  ListChecksIcon,
  ListDashesIcon,
  PulseIcon,
  ShieldWarningIcon,
  SirenIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";

// NAV_ITEMS names its icons rather than importing them so constants/ stays free of React, exactly
// like DiagnosisFixIcon. This is where the names become components.
export const NAV_ICONS: Record<(typeof NAV_ITEMS)[number]["icon"], Icon> = {
  Gauge: GaugeIcon,
  ListDashes: ListDashesIcon,
  UsersThree: UsersThreeIcon,
  Pulse: PulseIcon,
  HardDrives: HardDrivesIcon,
  Cookie: CookieIcon,
  ShieldWarning: ShieldWarningIcon,
  Siren: SirenIcon,
  ListChecks: ListChecksIcon,
};
