import {
  FriendChallengeResponseDto,
  LoginRequestDto,
  RobloxUsernameRequestDto,
} from "@bloxswaps/dto";
import { AccessTokenResponseDto } from "@bloxswaps/dto/src/dtos/auth/access-token-response.dto";
import {
  Body,
  Controller,
  Post,
  Res,
  SerializeOptions,
  ValidationPipe,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Response } from "express";
import {
  REFRESH_TOKEN_COOKIE_KEY,
  REFRESH_TOKEN_COOKIE_MAX_AGE,
} from "./auth.constants";
import { AuthService } from "./auth.service";
import { Public } from "./public.decorator";

@Controller("auth")
export class AuthController {
  constructor(
    private configService: ConfigService,
    private authService: AuthService,
  ) {}

  @Post("passphrase")
  @Public()
  createPassphrase(@Body(new ValidationPipe()) args: RobloxUsernameRequestDto) {
    return this.authService.createPassphrase(args.robloxUsername);
  }

  @Post("friend-challenge")
  @Public()
  @SerializeOptions({ type: FriendChallengeResponseDto })
  createFriendChallenge(
    @Body(new ValidationPipe()) args: RobloxUsernameRequestDto,
  ) {
    return this.authService.createFriendChallenge(args.robloxUsername);
  }

  @Post()
  @Public()
  @SerializeOptions({ type: AccessTokenResponseDto })
  async login(
    @Body(new ValidationPipe()) args: LoginRequestDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const tokens = await this.authService.verifyLogin(
      args.robloxUsername,
      args.loginMethod,
    );
    this.setRefreshTokenCookie(response, tokens.refreshToken);
    return tokens;
  }

  private setRefreshTokenCookie(response: Response, refreshToken: string) {
    response.cookie(REFRESH_TOKEN_COOKIE_KEY, refreshToken, {
      httpOnly: true,
      secure: this.configService.get("NODE_ENV") !== "development",
      sameSite: "strict",
      maxAge: REFRESH_TOKEN_COOKIE_MAX_AGE,
    });
  }

  private deleteRefreshTokenCookie(response: Response) {
    response.clearCookie(REFRESH_TOKEN_COOKIE_KEY);
  }

  private getRefreshTokenCookie(request: Request) {
    return (request.cookies as Record<string, string | undefined>)[
      REFRESH_TOKEN_COOKIE_KEY
    ];
  }
}
