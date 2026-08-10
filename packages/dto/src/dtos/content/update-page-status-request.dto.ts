import { ContentStatus, type Page } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { IsEnum, IsIn, IsNotEmpty } from "class-validator";

/** Pages have no review or scheduling step, so only the two live/not-live states are accepted. */
export class UpdatePageStatusRequestDto implements Partial<Page> {
  @Expose()
  @IsNotEmpty()
  @IsEnum(ContentStatus)
  @IsIn([ContentStatus.DRAFT, ContentStatus.PUBLISHED])
  status: Page["status"];
}
