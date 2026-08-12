import type { Bot } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class FriendChallengeBotResponseDto {
  @Expose()
  id: Bot["id"];

  @Expose()
  name: Bot["name"];

  @Expose()
  image: Bot["image"];
}
