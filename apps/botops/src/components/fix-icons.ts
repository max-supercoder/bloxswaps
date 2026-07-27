import type { DiagnosisFixIcon } from "@botops/src/lib/diagnosis";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowClockwiseIcon,
  CookieIcon,
  KeyIcon,
  MonitorArrowUpIcon,
  PlayIcon,
  PowerIcon,
} from "@phosphor-icons/react";

// diagnose() names its fix icon rather than importing one so lib/ stays free of React, exactly like
// NAV_ITEMS. This is where the names become components.
export const FIX_ICONS: Record<DiagnosisFixIcon, Icon> = {
  ArrowClockwise: ArrowClockwiseIcon,
  Cookie: CookieIcon,
  Key: KeyIcon,
  MonitorArrowUp: MonitorArrowUpIcon,
  Play: PlayIcon,
  Power: PowerIcon,
};
