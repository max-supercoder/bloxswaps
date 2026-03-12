import type { User } from "@bloxswaps/database";
import { IsBoolean, IsDefined } from "class-validator";

export class TogglePublicProfileRequestDto {
  @IsDefined()
  @IsBoolean()
  publicProfile: User["publicProfile"];
}
