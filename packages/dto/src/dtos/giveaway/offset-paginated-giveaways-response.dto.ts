import { OffsetPaginationMetaDto } from "../pagination/offset-pagination-meta.dto";
import { PaginatedResponseDto } from "../pagination/paginated-response.dto";
import { GiveawayResponseDto } from "./giveaway-response.dto";

export class OffsetPaginatedGiveawaysResponseDto extends PaginatedResponseDto(
  GiveawayResponseDto,
  OffsetPaginationMetaDto,
) {}
