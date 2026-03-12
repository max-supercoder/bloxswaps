import { AuthenticatedSession } from "@api/src/common/types/session.types";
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
  Patch,
  SerializeOptions,
  Session,
  ValidationPipe,
} from "@nestjs/common";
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
    return await this.userService.getUserProfile(session.user.id);
  }
}
