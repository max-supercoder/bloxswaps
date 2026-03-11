import * as fs from "node:fs";
import path from "node:path";
import { ItemRarity, PrismaClient } from "../generated/client";

const prisma = new PrismaClient();

interface ItemAngles {
  Y: number;
  X: number;
  Z: number;
}

interface Item {
  ItemName: string;
  ItemID: number;
  Image: string;
  ItemType: string;
  Rarity: string;
  Season?: number;
  Year?: string;
  Event?: string;
  Angles?: ItemAngles;
  Chroma?: boolean;
  RadioOffset?: ItemAngles;
  RadioAngles?: ItemAngles;
}

function getItemRarity(item: Item): ItemRarity {
  if (item.Rarity === "Classic") {
    return ItemRarity.VINTAGE;
  }
  return (item.Rarity.toUpperCase() as ItemRarity) || undefined;
}

async function main() {
  // Read JSON file
  const rawData = fs.readFileSync(
    path.join(process.cwd(), "data", "item-details-seed.json"),
    "utf8",
  );
  const jsonData = JSON.parse(rawData);

  // Extract items and pets from JSON
  const items: Item[] = jsonData.data.Items;
  // const pets: Pet[] = jsonData.data.Pets;

  // Transform items data to match Prisma schema
  const itemDetails = Object.entries(items)
    .filter(
      ([_, item]) =>
        !(
          // Year can be undefined so don't check for this
          (
            !item.ItemName ||
            !item.ItemID ||
            !item.Image ||
            !item.ItemType ||
            !item.Rarity ||
            !getItemRarity(item)
          )
        ),
    )
    .map(([inGameName, item]) => {
      return {
        inGameName: inGameName,
        displayName: item.ItemName,
        rarity: getItemRarity(item),
        assetId: item.ItemID.toString(),
        totalQuantity: 0, // Default value
        availableQuantity: 0, // Default value
        type: item.ItemType,
        image: item.Image,
        year: Number(item.Year) || null,
        chroma: item.Chroma,
        stockLimit: 10,
      };
    });

  // Combine items and pets into one array
  const allDetails = [...itemDetails];

  // Insert into the database
  await prisma.itemDetails.createMany({
    data: allDetails,
    skipDuplicates: true, // Avoid inserting duplicates
  });

  console.log("Data inserted successfully!");
}

// Execute and close Prisma connection
main()
  .catch((error) => {
    console.error("Error inserting data:", error);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
