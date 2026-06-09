import { SSE_KEEPALIVE_INTERVAL_MS } from "@api/src/constants/sse.constants";
import { AuthenticatedSession } from "@api/src/modules/auth/auth.types";
import {
  PublicProfileResponseDto,
  UpdatePublicProfileRequestDto,
  UserBalanceResponseDto,
  UserProfileResponseDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Get,
  type MessageEvent,
  Patch,
  SerializeOptions,
  Session,
  Sse,
  ValidationPipe,
} from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { interval, map, merge, Observable } from "rxjs";
import { UserService } from "./user.service";

@Controller("account")
export class AccountController {
  constructor(private userService: UserService) {}

  @Get("balance")
  @SerializeOptions({ type: UserBalanceResponseDto })
  async getUserSiteBalance(@Session() session: AuthenticatedSession) {
    return {
      siteBalance: await this.userService.getUserSiteBalance(session.user.id),
    };
  }

  @Sse("balance-updates")
  getTradeStatusUpdates(
    @Session() session: AuthenticatedSession,
  ): Observable<MessageEvent> {
    const updates$ = this.userService.getBalanceUpdates(session.user.id).pipe(
      map(
        (balanceUpdate): MessageEvent => ({
          data: plainToInstance(UserBalanceResponseDto, {
            siteBalance: balanceUpdate.userBalance,
          }),
        }),
      ),
    );

    // Periodic ping keeps ALB from idle-killing the connection. The global
    // ResponseInterceptor wraps every emission in { success, data }, so the
    // ping reaches the client as a normal message - clients filter it by
    // checking `type === "ping"`.
    const keepalive$ = interval(SSE_KEEPALIVE_INTERVAL_MS).pipe(
      map((): MessageEvent => ({ data: { type: "ping" } })),
    );

    return merge(updates$, keepalive$);
  }

  @Get("profile/public")
  @SerializeOptions({ type: PublicProfileResponseDto })
  async getPublicProfileSetting(@Session() session: AuthenticatedSession) {
    return await this.userService.getPublicProfileSettings(session.user.id);
  }

  @Patch("profile/public")
  @SerializeOptions({ type: PublicProfileResponseDto })
  async updatePublicProfile(
    @Session() session: AuthenticatedSession,
    @Body(ValidationPipe) body: UpdatePublicProfileRequestDto,
  ) {
    return await this.userService.updatePublicProfile(
      session.user.id,
      body.publicProfile,
    );
  }

  @Get("profile")
  @SerializeOptions({ type: UserProfileResponseDto })
  async getOwnProfile(@Session() session: AuthenticatedSession) {
    return await this.userService.getProfileData(session.user);
  }
}
