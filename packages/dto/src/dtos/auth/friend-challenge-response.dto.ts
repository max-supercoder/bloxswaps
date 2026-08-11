import { Expose, Type } from "class-transformer";
import { FriendChallengeBotResponseDto } from "../";

export class FriendChallengeResponseDto {
  @Expose()
  @Type(() => FriendChallengeBotResponseDto)
  bots: FriendChallengeBotResponseDto[];
}
