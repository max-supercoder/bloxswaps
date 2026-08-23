import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { RobloxClientModule } from "../roblox/roblox-client.module";
import { UserModule } from "../user/user.module";
import { ACCESS_TOKEN_EXPIRES } from "./auth.constants";
import { AuthController } from "./auth.controller";
import { AuthGuard } from "./auth.guard";
import { AuthService } from "./auth.service";
import { RoleGuard } from "./role.guard";

@Module({
  imports: [
    UserModule,
    RobloxClientModule,
    ConfigModule,
    // Signing and verifying both read the secret from here, so the guard and the service can never drift apart
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>("JWT_ACCESS_SECRET"),
        signOptions: { expiresIn: ACCESS_TOKEN_EXPIRES },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RoleGuard },
    AuthService,
  ],
})
export class AuthModule {}
