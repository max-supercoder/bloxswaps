import { Expose, Type } from "class-transformer";
// Imported from the sibling rather than the barrel, which would close an import cycle
import { FriendChallengeBotResponseDto } from "./friend-challenge-bot-response.dto";

export class FriendChallengeResponseDto {
  @Expose()
  @Type(() => FriendChallengeBotResponseDto)
  bots: FriendChallengeBotResponseDto[];
}
