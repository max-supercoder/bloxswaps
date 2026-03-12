import type { User } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class PublicProfileSettingsResponseDto implements Partial<User> {
  @Expose()
  publicProfile: User["publicProfile"];
}
