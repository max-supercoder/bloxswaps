import { Expose } from "class-transformer";
import { CreateGiveawayRequestDto } from "./create-giveaway-request.dto";

export class GiveawayResponseDto extends CreateGiveawayRequestDto {
  @Expose()
  id: number;
}
