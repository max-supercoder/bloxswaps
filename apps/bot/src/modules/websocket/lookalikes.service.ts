import type { ItemDetails } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";

/** One catalogue item a screen-reading bot could mistake for another. */
export interface Lookalike {
  itemDetailsId: ItemDetails["id"];
  image: NonNullable<ItemDetails["image"]>;
}

/**
 * Items that are indistinguishable on screen from one another.
 *
 * A trade window prints a display name, a rarity plate and a chroma chip, and
 * nothing else. 388 items share all three with at least one other item and
 * differ only in artwork - `Stickers_G_2025` is a Gun, `Summer_Stickers_K_2023`
 * is a Knife, and both render as "Stickers" on a grey plate.
 *
 * Measured live: a leg for the Gun was settled with the Knife, because the bot
 * had one candidate, the text matched it, and nothing looked at the picture.
 * Knowing an item HAS lookalikes is what makes that check possible, and only
 * this side can know it - the bot sees a card, not a catalogue.
 */
@Injectable()
export class LookalikesService {
  private readonly logger = new Logger(LookalikesService.name);
  private groups: Map<ItemDetails["id"], Lookalike[]> | null = null;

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
    return groups.get(itemDetailsId) ?? [];
  }

  private async load(): Promise<Map<ItemDetails["id"], Lookalike[]>> {
    if (this.groups) return this.groups;

    const items = await this.prisma.itemDetails.findMany({
      select: {
        id: true,
        displayName: true,
        rarity: true,
        chroma: true,
        image: true,
      },
    });

    // Grouped on exactly what the screen can read, so the key mirrors the
    // agent's own gates. Derived from the catalogue on every boot rather than
    // curated, because a hand-maintained list goes stale silently and a missed
    // row is an unguarded item.
    const byKey = new Map<string, typeof items>();
    for (const item of items) {
      const key = `${item.displayName.toLowerCase().replace(/[^a-z0-9]/g, "")}|${item.rarity}|${item.chroma}`;
      const bucket = byKey.get(key);
      if (bucket) bucket.push(item);
      else byKey.set(key, [item]);
    }

    const groups = new Map<ItemDetails["id"], Lookalike[]>();
    let ambiguous = 0;
    for (const bucket of byKey.values()) {
      if (bucket.length < 2) continue;
      ambiguous += bucket.length;
      for (const item of bucket) {
        groups.set(
          item.id,
          bucket
            .filter((other) => other.id !== item.id && other.image)
            .map((other) => ({
              itemDetailsId: other.id,
              image: other.image as string,
            })),
        );
      }
    }

    this.logger.log(
      `Lookalike map: ${ambiguous} of ${items.length} items share display name, rarity and chroma`,
    );
    this.groups = groups;
    return groups;
  }
}
