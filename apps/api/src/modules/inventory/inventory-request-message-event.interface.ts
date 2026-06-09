import { InventoryRequestResponseDto } from "@bloxswaps/dto";
import { MessageEvent } from "@nestjs/common";

export interface InventoryRequestMessageEvent extends MessageEvent {
  data: InventoryRequestResponseDto;
}
