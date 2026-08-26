import { REFRESH_TOKEN_COOKIE_KEY } from "@bloxswaps/common";
import {
  AccessTokenResponseDto,
  FriendChallengeResponseDto,
  RobloxUsernameRequestDto,
} from "@bloxswaps/dto";
import {
  Body,
  Controller,
  Post,
  Req,
  Res,
  SerializeOptions,
  UnauthorizedException,
  ValidationPipe,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { CookieOptions, Request, Response } from "express";
import { REFRESH_TOKEN_TTL_MS } from "./auth.constants";
import { AuthService } from "./auth.service";
import { Public } from "./public.decorator";

@Controller("auth")
export class AuthController {
  // One shape for both set and clear - clearCookie only matches a cookie whose domain and path
  // match what set it, so two separate literals drift into a logout that does not log out
  private readonly refreshCookieOptions: CookieOptions;

  constructor(
    private configService: ConfigService,
    private authService: AuthService,
  ) {
    const isProduction = this.configService.get("NODE_ENV") === "production";

    this.refreshCookieOptions = {
      httpOnly: true,
      secure: isProduction,
      // "none" requires Secure, so it is only usable in production
      sameSite: isProduction ? "none" : "lax",
      domain: isProduction
        ? this.configService.getOrThrow<string>("COOKIE_DOMAIN")
        : undefined,
      path: "/",
      maxAge: REFRESH_TOKEN_TTL_MS,
    };
  }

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
    // Clear first - a caller holding a cookie we can no longer resolve still needs it gone
    this.deleteRefreshTokenCookie(response);
    if (!refreshToken) return;
    await this.authService.logout(refreshToken);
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
    response.cookie(
      REFRESH_TOKEN_COOKIE_KEY,
      refreshToken,
      this.refreshCookieOptions,
    );
  }

  private deleteRefreshTokenCookie(response: Response) {
    response.clearCookie(REFRESH_TOKEN_COOKIE_KEY, this.refreshCookieOptions);
  }

  private getRefreshTokenCookie(request: Request) {
    return (request.cookies as Record<string, string | undefined>)[
      REFRESH_TOKEN_COOKIE_KEY
    ];
  }
}
