import { TradeResponseDto } from "@bloxswaps/dto";
import { MessageEvent } from "@nestjs/common";

export interface TradeStatusMessageEvent extends MessageEvent {
  data: TradeResponseDto;
}
