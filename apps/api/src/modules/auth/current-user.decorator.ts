import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { AuthenticatedUser } from "./auth.types";

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const { jwtPayload } = ctx.switchToHttp().getRequest<Request>();
    if (!jwtPayload) throw new UnauthorizedException();

    const { sub, robloxUsername, robloxDisplayName, roles, avatarUrl } =
      jwtPayload;
    return { id: sub, robloxUsername, robloxDisplayName, roles, avatarUrl };
  },
);
