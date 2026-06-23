import { type Giveaway, Role } from "@bloxswaps/database";
import {
  CreateGiveawayRequestDto,
  GiveawayResponseDto,
  OffsetPaginatedGiveawaysResponseDto,
  OffsetPaginationQueryDto,
  UpdateGiveawayRequestDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { Roles } from "../auth/role.decorator";
import { GiveawayService } from "../giveaway/giveaway.service";

@Controller("admin/giveaways")
@Roles(Role.ADMIN)
export class GiveawayAdminController {
  constructor(private readonly giveawayService: GiveawayService) {}

  @Get()
  @SerializeOptions({ type: OffsetPaginatedGiveawaysResponseDto })
  async listGiveaways(
    @Query(new ValidationPipe({ transform: true }))
    pagination: OffsetPaginationQueryDto,
  ) {
    return await this.giveawayService.getAllGiveaways(pagination);
  }

  @Post()
  @SerializeOptions({ type: GiveawayResponseDto })
  async createGiveaway(
    @Body(new ValidationPipe({ transform: true }))
    args: CreateGiveawayRequestDto,
  ) {
    return await this.giveawayService.createGiveaway(args);
  }

  @Patch(":giveawayId")
  @SerializeOptions({ type: GiveawayResponseDto })
  async updateGiveaway(
    @Param("giveawayId", ParseIntPipe) giveawayId: Giveaway["id"],
    @Body(new ValidationPipe({ transform: true }))
    args: UpdateGiveawayRequestDto,
  ) {
    return await this.giveawayService.updateGiveaway(giveawayId, args);
  }
}
