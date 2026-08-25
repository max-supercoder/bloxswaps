import { describe, expect, it } from "vitest";
import {
  hasAnyMovement,
  quantitiesFor,
  unexplainedLosses,
  verifyTradeSettlement,
} from "./inventory-verification";

const item = (inGameName: string, quantity: number, type = "Knife") => ({
  inGameName,
  quantity,
  type,
});
const traded = (name: string, quantity: number, category = "Knife") => ({
  name,
  quantity,
  category,
});

describe("quantitiesFor", () => {
  it("projects only the items asked about, keyed as the baseline is", () => {
    const inventory = [item("Nova", 2), item("Chroma", 1, "Gun")];

    expect(
      quantitiesFor(inventory, [traded("Nova", 1), traded("Chroma", 1, "Gun")]),
    ).toEqual({ "Nova:Knife": 2, "Chroma:Gun": 1 });
  });

  it("sums duplicate rows for one item rather than taking the last", () => {
    expect(
      quantitiesFor([item("Nova", 2), item("Nova", 3)], [traded("Nova", 1)]),
    ).toEqual({ "Nova:Knife": 5 });
  });

  it("separates items that share a name across categories", () => {
    const inventory = [item("Stickers", 4), item("Stickers", 1, "Gun")];

    expect(
      quantitiesFor(inventory, [
        traded("Stickers", 1),
        traded("Stickers", 1, "Gun"),
      ]),
    ).toEqual({ "Stickers:Knife": 4, "Stickers:Gun": 1 });
  });
});

describe("unexplainedLosses", () => {
  const baseline = [item("Nova", 1), item("Chroma", 2), item("Bat", 1, "Gun")];

  it("passes a read where only the traded item moved", () => {
    const after = [item("Chroma", 2), item("Bat", 1, "Gun")];

    expect(unexplainedLosses(baseline, after, [traded("Nova", 1)])).toEqual([]);
  });

  it("catches a read that dropped items the trade never touched", () => {
    // getUserInventorySnapshot skips anything findItemType cannot resolve, and
    // the diagnostic saying so never leaves the emulator. Without this the
    // absent items read as quantity 0, which is indistinguishable from the bot
    // having handed them over.
    const partial = [item("Bat", 1, "Gun")];

    expect(unexplainedLosses(baseline, partial, [traded("Nova", 1)])).toEqual([
      "Chroma:Knife",
    ]);
  });

  it("ignores growth, because leftover claims land between the two reads", () => {
    const after = [item("Nova", 1), item("Chroma", 5), item("Bat", 1, "Gun")];

    expect(unexplainedLosses(baseline, after, [])).toEqual([]);
  });

  it("catches a partial quantity loss, not just a vanished row", () => {
    const after = [item("Nova", 1), item("Chroma", 1), item("Bat", 1, "Gun")];

    expect(unexplainedLosses(baseline, after, [])).toEqual(["Chroma:Knife"]);
  });
});

describe("hasAnyMovement", () => {
  it("sees a net loss, which is what a give-only leg produces", () => {
    expect(
      hasAnyMovement([
        { name: "Nova", category: "Knife", expected: -1, actual: -1 },
      ]),
    ).toBe(true);
  });

  it("reports stillness only when nothing moved at all", () => {
    expect(
      hasAnyMovement([
        { name: "Nova", category: "Knife", expected: -1, actual: 0 },
      ]),
    ).toBe(false);
  });
});

describe("verifyTradeSettlement", () => {
  // The reported bug: the user accepted, then declined at the second confirm.
  // Nothing moved, but the trade window closed exactly as a settled trade does.
  it("refuses a withdrawal whose stock never moved", () => {
    const baseline = [item("Nova", 1)];

    expect(
      verifyTradeSettlement({
        initialBotInventory: baseline,
        currentBotQuantities: quantitiesFor(baseline, [traded("Nova", 1)]),
        expectedUserItems: [],
        expectedBotItems: [traded("Nova", 1)],
      }).tradeSettled,
    ).toBe(false);
  });

  it("settles a withdrawal whose item actually left", () => {
    expect(
      verifyTradeSettlement({
        initialBotInventory: [item("Nova", 1)],
        currentBotQuantities: { "Nova:Knife": 0 },
        expectedUserItems: [],
        expectedBotItems: [traded("Nova", 1)],
      }).tradeSettled,
    ).toBe(true);
  });

  it("refuses a deposit whose stock never grew", () => {
    expect(
      verifyTradeSettlement({
        initialBotInventory: [item("Bat", 1, "Gun")],
        currentBotQuantities: { "Nova:Knife": 0 },
        expectedUserItems: [traded("Nova", 1)],
        expectedBotItems: [],
      }).tradeSettled,
    ).toBe(false);
  });

  it("settles a deposit whose item arrived", () => {
    expect(
      verifyTradeSettlement({
        initialBotInventory: [item("Bat", 1, "Gun")],
        currentBotQuantities: { "Nova:Knife": 1 },
        expectedUserItems: [traded("Nova", 1)],
        expectedBotItems: [],
      }).tradeSettled,
    ).toBe(true);
  });

  it("refuses an exchange where only one direction moved", () => {
    expect(
      verifyTradeSettlement({
        initialBotInventory: [item("Nova", 1)],
        currentBotQuantities: { "Nova:Knife": 0, "Bat:Gun": 0 },
        expectedUserItems: [traded("Bat", 1, "Gun")],
        expectedBotItems: [traded("Nova", 1)],
      }).tradeSettled,
    ).toBe(false);
  });

  it("settles an exchange where both directions moved", () => {
    expect(
      verifyTradeSettlement({
        initialBotInventory: [item("Nova", 1)],
        currentBotQuantities: { "Nova:Knife": 0, "Bat:Gun": 1 },
        expectedUserItems: [traded("Bat", 1, "Gun")],
        expectedBotItems: [traded("Nova", 1)],
      }).tradeSettled,
    ).toBe(true);
  });

  // A swap allocates the user's items to whichever bot already owed one, so one
  // leg naming the same item on BOTH sides is the normal shape. Checked as a
  // gain AND a loss on one scalar it is arithmetically unsatisfiable, and a
  // perfectly settled swap was refused.
  it("settles a leg that gives and receives the same item", () => {
    expect(
      verifyTradeSettlement({
        initialBotInventory: [item("Nova", 5)],
        currentBotQuantities: { "Nova:Knife": 4 },
        expectedUserItems: [traded("Nova", 1)],
        expectedBotItems: [traded("Nova", 2)],
      }).tradeSettled,
    ).toBe(true);
  });

  it("refuses that same leg when the stock did not net out", () => {
    expect(
      verifyTradeSettlement({
        initialBotInventory: [item("Nova", 5)],
        currentBotQuantities: { "Nova:Knife": 5 },
        expectedUserItems: [traded("Nova", 1)],
        expectedBotItems: [traded("Nova", 2)],
      }).tradeSettled,
    ).toBe(false);
  });

  it("refuses a leg that expects nothing to move", () => {
    expect(
      verifyTradeSettlement({
        initialBotInventory: [item("Nova", 1)],
        currentBotQuantities: { "Nova:Knife": 1 },
        expectedUserItems: [],
        expectedBotItems: [],
      }).tradeSettled,
    ).toBe(false);
  });

  it("refuses when the bot lost MORE than the leg says", () => {
    expect(
      verifyTradeSettlement({
        initialBotInventory: [item("Nova", 3)],
        currentBotQuantities: { "Nova:Knife": 0 },
        expectedUserItems: [],
        expectedBotItems: [traded("Nova", 1)],
      }).tradeSettled,
    ).toBe(false);
  });
});
