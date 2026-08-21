import { describe, expect, it } from "vitest";
import { HandoverRegistryService } from "./handover-registry.service";

const session = {
  transferId: 1,
  handoverId: 7,
  fromBotId: "111",
  toBotId: "222",
  items: [{ name: "Chroma Luger", quantity: 3, category: "Gun" }],
};

describe("HandoverRegistryService", () => {
  it("resolves both directions of the same in-game trade to one session", () => {
    const registry = new HandoverRegistryService();
    const opened = registry.open(session);

    // Each bot's client reports the trade as its own with the other as counterparty.
    expect(registry.getByCounterparty("111", "222")).toBe(opened);
    expect(registry.getByCounterparty("222", "111")).toBe(opened);
  });

  it("ignores a counterparty that is not the other side of the transfer", () => {
    const registry = new HandoverRegistryService();
    registry.open(session);

    expect(registry.getByCounterparty("111", "999")).toBeUndefined();
    expect(registry.getByCounterparty("999", "111")).toBeUndefined();
    registry.close(session.transferId);
  });

  it("refuses to open a second transfer for a bot already in one", () => {
    const registry = new HandoverRegistryService();
    registry.open(session);

    expect(() => registry.open({ ...session, transferId: 2 })).toThrow(
      /already in a transfer/,
    );
    registry.close(session.transferId);
  });

  it("frees both bots when the transfer closes", () => {
    const registry = new HandoverRegistryService();
    registry.open(session);
    registry.close(session.transferId);

    expect(registry.get(session.transferId)).toBeUndefined();
    expect(registry.getByBot("111")).toBeUndefined();
    expect(registry.getByBot("222")).toBeUndefined();
    expect(() => registry.open(session)).not.toThrow();
    registry.close(session.transferId);
  });
});
