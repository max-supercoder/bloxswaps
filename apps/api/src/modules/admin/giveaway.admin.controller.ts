import { CreateGiveawayRequestResponseDto } from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Post,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { GiveawayService } from "../giveaway/giveaway.service";

@Controller("admin/giveaways")
// @Roles(Role.ADMIN)
export class GiveawayAdminController {
  constructor(private readonly giveawayService: GiveawayService) {}

  @Post()
  @SerializeOptions({ type: CreateGiveawayRequestResponseDto })
  createGiveaway(
    @Body(new ValidationPipe({ transform: true }))
    args: CreateGiveawayRequestResponseDto,
  ) {
    return this.giveawayService.createGiveaway(args);
  }
}
