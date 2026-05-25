import { OffsetPaginationMetaDto } from "../pagination/offset-pagination-meta.dto";
import { PaginatedResponseDto } from "../pagination/paginated-response.dto";
import { TradeResponseDto } from "./trade-response.dto";

export class OffsetPaginatedTradesResponseDto extends PaginatedResponseDto(
  TradeResponseDto,
  OffsetPaginationMetaDto,
) {}
