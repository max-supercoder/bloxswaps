import { Module } from "@nestjs/common";
import { HandoverRegistryService } from "./handover-registry.service";

// Dependency-free on purpose: both the websocket handlers (which resolve inbound trade events onto
// a transfer) and the handover runtime (which drives it) need this state, and a shared module with
// no imports keeps that from becoming a circular one.
@Module({
  providers: [HandoverRegistryService],
  exports: [HandoverRegistryService],
})
export class HandoverRegistryModule {}
