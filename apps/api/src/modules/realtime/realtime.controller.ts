import { AuthenticatedSession } from "@api/src/modules/auth/auth.types";
import { Controller, type MessageEvent, Session, Sse } from "@nestjs/common";
import { map, type Observable } from "rxjs";
import { RealtimeService } from "./realtime.service";
import type { RealtimeEvent } from "./realtime-event.interface";

@Controller("realtime")
export class RealtimeController {
  constructor(private readonly realtime: RealtimeService) {}

  @Sse("updates")
  getRealtimeUpdates(
    @Session() session: AuthenticatedSession,
  ): Observable<MessageEvent> {
    return this.realtime
      .getRealtimeUpdates(session.user.id)
      .pipe(map(toMessageEvent));
  }
}

function toMessageEvent(event: RealtimeEvent): MessageEvent {
  if (event.type === "ping") return { type: "ping", data: "ping" };
  return { type: event.type, data: JSON.stringify(event.data) };
}
