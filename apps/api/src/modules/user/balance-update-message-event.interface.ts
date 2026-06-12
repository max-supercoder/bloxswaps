import { UserBalanceResponseDto } from "@bloxswaps/dto";
import { MessageEvent } from "@nestjs/common";

export interface BalanceUpdateMessageEvent extends MessageEvent {
  data: UserBalanceResponseDto;
}
