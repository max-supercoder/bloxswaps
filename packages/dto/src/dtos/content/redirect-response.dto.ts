import type { Redirect } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class RedirectResponseDto implements Partial<Redirect> {
  @Expose()
  id: Redirect["id"];

  @Expose()
  fromPath: Redirect["fromPath"];

  @Expose()
  toPath: Redirect["toPath"];

  @Expose()
  statusCode: Redirect["statusCode"];

  @Expose()
  createdAt: Redirect["createdAt"];
}
