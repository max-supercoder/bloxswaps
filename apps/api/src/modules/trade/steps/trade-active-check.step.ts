import { Role } from "@bloxswaps/database";
import { CreateTradeRequestDto } from "@bloxswaps/dto";
import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { SettingService } from "../../setting/setting.service";
import { TradeStep } from "../trade.step";
import { TradeStepContext } from "../trade.types";

@Injectable()
export class TradeActiveCheckStep extends TradeStep<
  CreateTradeRequestDto,
  CreateTradeRequestDto
> {
  constructor(private readonly settingService: SettingService) {
    super();
  }

  async execute(
    input: CreateTradeRequestDto,
    { session }: TradeStepContext,
  ): Promise<CreateTradeRequestDto> {
    if (
      !session.user.roles.includes(Role.ADMIN) &&
      !(await this.settingService.getSetting("trade.active"))
    )
      throw new ServiceUnavailableException(
        "Trading is currently unavailable. Please try again later.",
      );

    return input;
  }
}
