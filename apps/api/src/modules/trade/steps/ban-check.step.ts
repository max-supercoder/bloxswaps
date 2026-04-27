import { CreateTradeRequestDto } from "@bloxswaps/dto";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { UserService } from "../../user/user.service";
import { TradeStep } from "../trade.step";
import { TradeStepContext } from "../trade.types";

@Injectable()
export class BanCheckStep extends TradeStep<
  CreateTradeRequestDto,
  CreateTradeRequestDto
> {
  constructor(private readonly userService: UserService) {
    super();
  }

  async execute(
    input: CreateTradeRequestDto,
    { session }: TradeStepContext,
  ): Promise<CreateTradeRequestDto> {
    if (await this.userService.userIsBanned(session.user.id))
      throw new ForbiddenException(
        "You are banned from trading for misconduct",
      );

    return input;
  }
}
