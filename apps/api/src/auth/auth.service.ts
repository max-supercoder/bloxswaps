import { handleSendError } from '@api/src/helper/responder';
import { LocalJwtService } from '@api/src/jwtr/jwt.service';
import { TokenResponse } from '@api/src/user/user.service';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  constructor(
    // private readonly jwtService: JwtService
    private readonly localJWTService: LocalJwtService
  ) {}

  public async handleCreateRobloxOAuthAccessToken(
    robloxId: string,
    robloxUsername: string,
    rank: string
  ): Promise<string | TokenResponse> {
    const payload: { robloxId: string; robloxUsername: string; rank: string } = {
      robloxId: robloxId.toString(),
      robloxUsername,
      rank,
    };

    const token: { code: number; data: string } = await this.localJWTService.sign(payload, '60m');
    if (token.code !== 201) {
      console.log('Error creating token', token);
      return token;
    }
    return token.data;
  }
}
