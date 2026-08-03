import type { DiagnosisFixIcon } from "@botops/src/lib/diagnosis";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowClockwiseIcon,
  KeyIcon,
  MonitorArrowUpIcon,
  PlayIcon,
  PowerIcon,
} from "@phosphor-icons/react";

// diagnose() names its icon so lib/ stays free of React — this is where names become components
export const FIX_ICONS: Record<DiagnosisFixIcon, Icon> = {
  ArrowClockwise: ArrowClockwiseIcon,
  Key: KeyIcon,
  MonitorArrowUp: MonitorArrowUpIcon,
  Play: PlayIcon,
  Power: PowerIcon,
};
