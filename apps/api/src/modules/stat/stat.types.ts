import { PriceHistoryPointResponseDto } from "@bloxswaps/dto";

// Storage-shaped row that backs PriceHistoryPointResponseDto. The DTO renames
// `createdAt` -> `timestamp` via class-transformer at the wire boundary; this
// type lets the service operate in storage vocabulary (matches Prisma rows).
export type PriceHistorySnapshot = Omit<
  PriceHistoryPointResponseDto,
  "timestamp"
> & {
  createdAt: PriceHistoryPointResponseDto["timestamp"];
};
