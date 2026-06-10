import {
  type SsePingEvent,
  sseKeepalive$,
} from "@api/src/constants/sse.constants";
import { AuthenticatedSession } from "@api/src/modules/auth/auth.types";
import { Role } from "@bloxswaps/database";
import {
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  InventoryRequestResponseDto,
} from "@bloxswaps/dto";
import {
  Controller,
  Get,
  Param,
  Post,
  SerializeOptions,
  Session,
  Sse,
} from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { map, merge, Observable } from "rxjs";
import { InventoryService } from "./inventory.service";
import { InventoryRequestMessageEvent } from "./inventory-request-message-event.interface";

@Controller("inventory")
export class InventoryController {
  constructor(private userInventoryService: InventoryService) {}

  @Post("request")
  @SerializeOptions({ type: InventoryRequestBotResponseDto })
  async createInventoryRequest(@Session() session: AuthenticatedSession) {
    return await this.userInventoryService.createInventoryRequest(
      session.user.id,
      session.user.roles.includes(Role.ADMIN),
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
  ): Observable<InventoryRequestMessageEvent | SsePingEvent> {
    const updates$ = this.userInventoryService
      .getInventoryRequestUpdates(requestId, session.user.id)
      .pipe(
        map(
          (request): InventoryRequestMessageEvent => ({
            data: plainToInstance(InventoryRequestResponseDto, request, {
              excludeExtraneousValues: true,
            }),
          }),
        ),
      );

    return merge(updates$, sseKeepalive$);
  }

  @Get()
  @SerializeOptions({ type: InventoryItemDetailsResponseDto })
  async getUserInventory(@Session() session: AuthenticatedSession) {
    return await this.userInventoryService.getUserInventory(session.user.id);
  }
}
