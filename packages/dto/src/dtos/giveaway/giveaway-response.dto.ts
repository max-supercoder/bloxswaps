import { Expose, Type } from "class-transformer";
import { CreateGiveawayRequestDto } from "./create-giveaway-request.dto";
import { GiveawayTaskResponseDto } from "./giveaway-task-response.dto";

export class GiveawayResponseDto extends CreateGiveawayRequestDto {
  @Expose()
  id: number;

  @Expose()
  @Type(() => GiveawayTaskResponseDto)
  tasks: GiveawayTaskResponseDto[];
}
