import type { RefreshSession } from "@bloxswaps/common";
import {
  AccessTokenResponseDto,
  FriendChallengeResponseDto,
  RobloxUsernameRequestDto,
  UserResponseDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  SerializeOptions,
  UnauthorizedException,
  ValidationPipe,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";
import {
  REFRESH_TOKEN_COOKIE_KEY,
  REFRESH_TOKEN_TTL_MS,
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

  @Post("login/passphrase")
  @Public()
  @SerializeOptions({ type: AccessTokenResponseDto })
  async loginPassphrase(
    @Body(new ValidationPipe()) args: RobloxUsernameRequestDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const tokens = await this.authService.verifyPassphraseLogin(
      args.robloxUsername,
    );
    this.setRefreshTokenCookie(response, tokens.refreshToken);
    return tokens;
  }

  @Post("login/friend-challenge")
  @Public()
  @SerializeOptions({ type: AccessTokenResponseDto })
  async loginFriendRequest(
    @Body(new ValidationPipe()) args: RobloxUsernameRequestDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const tokens = await this.authService.verifyFriendChallengeLogin(
      args.robloxUsername,
    );
    this.setRefreshTokenCookie(response, tokens.refreshToken);
    return tokens;
  }

  @Post("logout")
  @Public()
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = this.getRefreshTokenCookie(request);
    // Clear first - a caller with a cookie we can no longer resolve still needs it gone
    this.deleteRefreshTokenCookie(response);
    if (!refreshToken) return;
    await this.authService.logout(refreshToken);
  }

  // Authenticated by the refresh cookie rather than a bearer token, so a server render - which
  // cannot see the in-memory access token - can still resolve the user. Deliberately does not
  // rotate: an RSC render has no way to return the replacement cookie to the browser.
  @Get("me")
  @Public()
  @SerializeOptions({ type: UserResponseDto })
  getCurrentUser(@Req() request: Request): Promise<RefreshSession> {
    const refreshToken = this.getRefreshTokenCookie(request);
    if (!refreshToken) throw new UnauthorizedException();
    return this.authService.getRefreshSession(refreshToken);
  }

  @Post("refresh")
  @Public()
  @SerializeOptions({ type: AccessTokenResponseDto })
  async refreshTokens(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = this.getRefreshTokenCookie(request);
    if (!refreshToken) throw new UnauthorizedException();
    try {
      const tokens = await this.authService.refreshTokens(refreshToken);
      this.setRefreshTokenCookie(response, tokens.refreshToken);
      return tokens;
    } catch (e) {
      if (e instanceof UnauthorizedException)
        this.deleteRefreshTokenCookie(response);
      throw e;
    }
  }

  private setRefreshTokenCookie(response: Response, refreshToken: string) {
    response.cookie(REFRESH_TOKEN_COOKIE_KEY, refreshToken, {
      httpOnly: true,
      secure: this.configService.get("NODE_ENV") !== "development",
      sameSite: "strict",
      maxAge: REFRESH_TOKEN_TTL_MS,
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
