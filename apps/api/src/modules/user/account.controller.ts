import {
  type SsePingEvent,
  sseKeepalive$,
} from "@api/src/constants/sse.constants";
import { AuthenticatedSession } from "@api/src/modules/auth/auth.types";
import {
  OwnProfileResponseDto,
  PublicProfileResponseDto,
  UpdatePublicProfileRequestDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Get,
  Patch,
  SerializeOptions,
  Session,
  Sse,
  ValidationPipe,
} from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { map, merge, Observable } from "rxjs";
import { BalanceUpdateMessageEvent } from "./balance-update-message-event.interface";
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

  @Sse("balance/updates")
  getBalanceUpdates(
    @Session() session: AuthenticatedSession,
  ): Observable<BalanceUpdateMessageEvent | SsePingEvent> {
    const updates$ = this.userService.getBalanceUpdates(session.user.id).pipe(
      map(
        (siteBalance): BalanceUpdateMessageEvent => ({
          data: plainToInstance(
            UserBalanceResponseDto,
            { siteBalance },
            { excludeExtraneousValues: true },
          ),
        }),
      ),
    );

    return merge(updates$, sseKeepalive$);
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
  @SerializeOptions({ type: OwnProfileResponseDto })
  async getOwnProfile(@Session() session: AuthenticatedSession) {
    return await this.userService.getOwnProfileData(session.user);
  }
}
