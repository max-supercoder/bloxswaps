import type { Bot } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class BotResponseDto {
  @Expose()
  id: Bot["id"];

  @Expose()
  linkCode: Bot["linkCode"];

  @Expose()
  name: Bot["name"];

  @Expose()
  image: Bot["image"];
}
