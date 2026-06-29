import type { SsePingEvent } from "@api/src/constants/sse.constants";
import type { RealtimeEvent as RealtimeDataEvent } from "@bloxswaps/dto";

export type RealtimeEvent = RealtimeDataEvent | SsePingEvent;
