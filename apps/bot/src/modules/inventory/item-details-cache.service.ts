import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

interface CachedItemDetails {
  inGameName: string;
  displayName: string | null;
  chroma: boolean;
}

@Injectable()
export class ItemDetailsCacheService implements OnModuleInit {
  private readonly logger = new Logger(ItemDetailsCacheService.name);
  private itemDetailsMap = new Map<string, CachedItemDetails>();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.refresh();
  }

  async refresh(): Promise<void> {
    const allItems = await this.prisma.itemDetails.findMany({
      select: { inGameName: true, displayName: true, chroma: true },
    });

    this.itemDetailsMap.clear();
    for (const item of allItems) {
      this.itemDetailsMap.set(item.inGameName, item);
    }

    this.logger.log(`Loaded ${allItems.length} item details into cache`);
  }

  getDisplayName(inGameName: string): string {
    const itemDetails = this.itemDetailsMap.get(inGameName);
    const isChroma = itemDetails?.chroma ? " (Chroma) " : "";
    return (
      (isChroma + itemDetails?.displayName)?.toLowerCase() ||
      inGameName.toLowerCase()
    );
  }
}
