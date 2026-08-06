import { OffsetPaginationMetaDto } from "../pagination/offset-pagination-meta.dto";
import { PaginatedResponseDto } from "../pagination/paginated-response.dto";
import { PublicPostListItemResponseDto } from "./public-post-list-item-response.dto";

export class OffsetPaginatedPublicPostsResponseDto extends PaginatedResponseDto(
  PublicPostListItemResponseDto,
  OffsetPaginationMetaDto,
) {}
