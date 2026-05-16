import { SSE_KEEPALIVE_INTERVAL_MS } from "@api/src/constants/sse.constants";
import { AuthenticatedSession } from "@api/src/modules/auth/auth.types";
import {
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  InventoryRequestResponseDto,
} from "@bloxswaps/dto";
import {
  Controller,
  Get,
  type MessageEvent,
  Param,
  Post,
  SerializeOptions,
  Session,
  Sse,
} from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { interval, map, merge, Observable } from "rxjs";
import { InventoryService } from "./inventory.service";

@Controller("inventory")
export class InventoryController {
  constructor(private userInventoryService: InventoryService) {}

  @Post("request")
  @SerializeOptions({ type: InventoryRequestBotResponseDto })
  async createInventoryRequest(@Session() session: AuthenticatedSession) {
    return await this.userInventoryService.createInventoryRequest(
      session.user.id,
    );
  }

  @Get("request")
  @SerializeOptions({ type: InventoryRequestBotResponseDto })
  async getActiveInventoryRequest(@Session() session: AuthenticatedSession) {
    return await this.userInventoryService.getActiveInventoryRequest(
      session.user.id,
    );
  }

  @Get("request/:requestId")
  @SerializeOptions({ type: InventoryRequestResponseDto })
  async getUserInventoryRequest(
    @Param("requestId") requestId: string,
    @Session() session: AuthenticatedSession,
  ) {
    return await this.userInventoryService.getUserInventoryRequest(
      requestId,
      session.user.id,
    );
  }

  @Sse("request/:requestId/updates")
  getInventoryRequestUpdates(
    @Param("requestId") requestId: string,
    @Session() session: AuthenticatedSession,
  ): Observable<MessageEvent> {
    const updates$ = this.userInventoryService
      .getInventoryRequestUpdates(requestId, session.user.id)
      .pipe(
        map(
          (request): MessageEvent => ({
            data: plainToInstance(InventoryRequestResponseDto, request, {
              excludeExtraneousValues: true,
            }),
          }),
        ),
      );

    // Typed 'ping' events keep ALB from idle-killing the connection without
    // surfacing to the client's onmessage handler.
    const keepalive$ = interval(SSE_KEEPALIVE_INTERVAL_MS).pipe(
      map((): MessageEvent => ({ type: "ping", data: "" })),
    );

    return merge(updates$, keepalive$);
  }

  @Get()
  @SerializeOptions({ type: InventoryItemDetailsResponseDto })
  async getUserInventory(@Session() session: AuthenticatedSession) {
    return await this.userInventoryService.getUserInventory(session.user.id);
  }
}
