import { ItemQuantityMessageDto } from "@bloxswaps/dto";
import { MessageEvent } from "@nestjs/common";

export interface ItemQuantityMessageEvent extends MessageEvent {
  data: ItemQuantityMessageDto;
}
