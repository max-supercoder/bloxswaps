import type { ItemDetails } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import { CONFUSABLE, GENERATED_FOR } from "./lookalikes.generated";

/** One catalogue item a screen-reading bot could mistake for another. */
export interface Lookalike {
  itemDetailsId: ItemDetails["id"];
  image: ItemDetails["image"];
}

/**
 * How the generated table addresses an item: `${inGameName}|${type}`.
 *
 * The table is keyed by name so a person can read it. Name alone is not unique
 * - Bunny, Snowman, Ghosty, Santa and Doge each name two different items - so
 * the key is the pair the database itself calls unique,
 * `@@unique([inGameName, type])`.
 */
const keyOf = (item: Pick<ItemDetails, "inGameName" | "type">) =>
  `${item.inGameName}|${item.type}`;

/**
 * Items the agent's own gates cannot tell apart, so the artwork has to.
 *
 * A trade window prints a display name, a rarity plate and a chroma chip, and
 * nothing else. Two ways that fails:
 *
 * - The cards are identical. `Stickers_G_2025` is a Gun,
 *   `Summer_Stickers_K_2023` is a Knife, and both render as "Stickers" on a
 *   grey plate. Measured live: a leg for the Gun was settled with the Knife,
 *   because the bot had one candidate, the text matched it, and nothing looked
 *   at the picture.
 * - The cards differ but the READING does not. The label is OCR'd as fragments
 *   and joined, so a lost fragment gives a shorter name that lands exactly on a
 *   different item: `Eternal II` read as `Eternal`, `Sparkle10` as `Sparkle1`,
 *   `Green Luger` as `Luger`. Those print different names, so grouping on the
 *   name leaves them unguarded - and an exact-looking name is then taken as
 *   proof and the picture never consulted.
 *
 * Which pairs those are is a property of the AGENT'S matcher, not of this
 * service, so it is not restated here: `apps/screen-trader/scripts/build_lookalikes.py` runs the
 * real gate chain over the real catalogue and writes `lookalikes.generated.ts`.
 * Only this side can know any of it - the bot sees a card, not a catalogue.
 */
@Injectable()
export class LookalikesService {
  private readonly logger = new Logger(LookalikesService.name);
  private groups: Map<ItemDetails["id"], Lookalike[]> | null = null;
  /** Catalogue items the shipped table has never seen. See load(). */
  private unguarded = new Set<ItemDetails["id"]>();
  /** Items the database says a screen reader may not be given, as ids. */
  private unservable = new Set<ItemDetails["id"]>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Siblings of ``itemDetailsId``, excluding itself. Empty when unambiguous.
   *
   * The WHOLE catalogue group, never a subset of it. Narrowing this to what the
   * holder is believed to own was measured turning a right answer into a
   * confident wrong one: the bot's grid held a `Summer_Stickers_G_2023` that
   * its inventory snapshot did not list, and with that item filtered out of the
   * field the card was decided as `Stickers_G_2024` at well over the refusal
   * margin. Deleting the true item from a forced choice does not produce a tie,
   * it produces a wrong winner - and the same narrowed field feeds both the
   * pick and the check of the pick, so the check cannot catch it.
   */
  async siblingsOf(itemDetailsId: ItemDetails["id"]): Promise<Lookalike[]> {
    const groups = await this.load();
    if (this.unguarded.has(itemDetailsId))
      // Newer than the shipped table, so nothing knows what it can be confused
      // with. Answering "no lookalikes" would be a claim we cannot support, and
      // the agent takes that as licence to name the item on its label alone.
      // One rival with no render says the honest thing instead: there IS
      // something to rank against and it cannot be ranked, which the agent
      // already treats as a refusal. Throwing here would take the lobby loop
      // down with it for every other player.
      return [{ itemDetailsId, image: "" }];
    return groups.get(itemDetailsId) ?? [];
  }

  /**
   * Of ``items``, the ones a screen-reading bot can never identify.
   *
   * Measured offline by apps/screen-trader/scripts/measure_servable.py: their own card cannot beat
   * their own lookalike field by the artwork's margin at either geometry.
   * `Sandy_G_2024` fits its own render at 0.978 with a `CandyCorn_G_2022` at
   * 0.860 and lands three thousandths under the floor - every frame, forever.
   *
   * So a leg naming one of these does not fail sometimes. It fails after the
   * window is open and the whole inventory has been walked, with the trade's
   * clock spent, which is the most expensive place to find out.
   *
   * Takes the whole list because the table's names have to be resolved against
   * the catalogue first, and that is one await for a leg rather than one per
   * item.
   */
  async unidentifiable<T extends { itemDetailsId: ItemDetails["id"] }>(
    items: T[],
  ): Promise<T[]> {
    await this.load();
    return items.filter((item) => this.unservable.has(item.itemDetailsId));
  }

  private async load(): Promise<Map<ItemDetails["id"], Lookalike[]>> {
    if (this.groups) return this.groups;

    const items = await this.prisma.itemDetails.findMany({
      select: {
        id: true,
        inGameName: true,
        type: true,
        displayName: true,
        rarity: true,
        chroma: true,
        image: true,
        tradable: true,
      },
    });

    const byKey = new Map(items.map((item) => [keyOf(item), item]));
    const groups = new Map<ItemDetails["id"], Lookalike[]>();
    for (const [key, rivals] of Object.entries(CONFUSABLE)) {
      const item = byKey.get(key);
      if (!item) continue;
      const renderable = rivals
        .map((rival) => byKey.get(rival))
        .filter((other) => other?.image);
      if (renderable.length !== rivals.length)
        // An empty list and a list whose members have no render are the same
        // thing to the agent - "nothing to rank against" - and it then names
        // the item on its label alone, which is the one case we KNOW is
        // ambiguous. Said out loud, because the fix is to give the item a
        // render, not to let it through.
        this.logger.warn(
          `${item.displayName}: ${rivals.length - renderable.length} of ` +
            `${rivals.length} lookalikes are missing from the catalogue or have no render`,
        );
      groups.set(
        item.id,
        renderable.map((other) => ({
          itemDetailsId: (other as (typeof items)[number]).id,
          image: (other as (typeof items)[number]).image,
        })),
      );
    }

    // From the DATABASE, not from the generated table.
    //
    // Where two items share a name, a rarity, a type and a picture, only one of
    // them can ever be traded, and which one is an operational decision - so it
    // has to be editable as data rather than requiring a regenerate, a rebuild
    // and a deploy. `StickersX25` and `StickersT2025` are exactly that pair:
    // byte-identical renders, both printing "Stickers" on a COMMON knife.
    //
    // The generated UNSERVABLE list seeded this column and is no longer read.
    this.unservable = new Set(
      items.filter((item) => !item.tradable).map((item) => item.id),
    );

    // Catalogue items the shipped rival table has never seen. Still generated,
    // because WHICH items can be confused with which is a property of the
    // agent's matcher; only the tradable decision moved to the database.
    const seen = new Set(GENERATED_FOR);
    const unseen = items.filter((item) => !seen.has(keyOf(item)));
    if (unseen.length) {
      // Logged AND remembered. Detecting the staleness and then serving the
      // stale table anyway leaves those items guarded by nothing, which is the
      // failure this check exists to prevent - so siblingsOf refuses for them
      // instead, and a refused item is a retried trade rather than a wrong one.
      this.unguarded = new Set(unseen.map((item) => item.id));
      this.logger.error(
        `Lookalike table is stale: ${unseen.length} catalogue item(s) it has never seen, ` +
          `starting with ${unseen[0].displayName}. They will be refused. ` +
          "Run scripts/export-catalogue.mjs then apps/screen-trader/scripts/build_lookalikes.py.",
      );
    }

    this.logger.log(
      `Lookalike map: ${groups.size} of ${items.length} items can be confused with another`,
    );
    this.groups = groups;
    return groups;
  }
}
