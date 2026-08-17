import { locales } from "@bloxswaps/common";
import {
  type Author,
  ContentStatus,
  type Post,
  type PostTranslation,
} from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { OffsetPaginationQueryDto } from "../pagination/offset-pagination-query.dto";

export class PostListQueryDto extends OffsetPaginationQueryDto {
  /** Matches against translation title and slug in any locale. */
  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  /** Narrows to posts this author is credited on — a post can now carry several. */
  @Expose()
  @IsOptional()
  @IsString()
  authorId?: Author["id"];

  @Expose()
  @IsOptional()
  @IsString()
  categoryId?: Post["categoryId"];

  /** Narrows to posts that have a translation in this locale. */
  @Expose()
  @IsOptional()
  @IsIn([...locales])
  locale?: PostTranslation["locale"];

  @Expose()
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: Post["status"];
}
