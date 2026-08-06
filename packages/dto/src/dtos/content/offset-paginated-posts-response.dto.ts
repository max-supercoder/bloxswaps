import { OffsetPaginationMetaDto } from "../pagination/offset-pagination-meta.dto";
import { PaginatedResponseDto } from "../pagination/paginated-response.dto";
import { PostListItemResponseDto } from "./post-list-item-response.dto";

export class OffsetPaginatedPostsResponseDto extends PaginatedResponseDto(
  PostListItemResponseDto,
  OffsetPaginationMetaDto,
) {}
