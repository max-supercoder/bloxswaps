import { ItemCategory, PrismaClient } from '../generated/client';
import * as fs from 'fs';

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

interface Pet {
  Type: string;
  Image: string;
  Name: string;
  TorsoID: number;
  Price: string;
  Rarity: string;
  Year?: string;
  ChinaID?: number;
  Event?: string;
  ChristmasDescription?: string;
  Season1?: number;
  Chroma?: boolean;
  RelativeImage?: string;
}

async function main() {
  // Read JSON file
  const rawData = fs.readFileSync('./data/item-details-seed.json', 'utf8');
  const jsonData = JSON.parse(rawData);

  // Extract items and pets from JSON
  const items: Item[] = jsonData.data.Items;
  // const pets: Pet[] = jsonData.data.Pets;

  // Transform items data to match Prisma schema
  const itemDetails = Object.values(items)
    .filter(
      (item) => !(!item.ItemName || !item.ItemID || !item.Image || !item.ItemType || !item.Rarity)
    )
    .map((item) => {
      return {
        inGameName: item.ItemName,
        displayName: item.ItemName,
        rarity: item.Rarity || null,
        category: ItemCategory.WEAPON,
        assetId: item.ItemID?.toString(),
        totalQuantity: 0, // Default value
        availableQuantity: 0, // Default value
        type: item.ItemType,
        image: item.Image,
      };
    });

  // Transform pets data to match Prisma schema, using TorsoID as AssetID
  // const petDetails = Object.values(pets).filter(pet => !(!pet.Type || !pet.Image || !pet.Name || !pet.TorsoID || !pet.Price || !pet.Rarity)).map((pet) => {
  //   return {
  //     inGameName: pet.Name,
  //     displayName: pet.Name,
  //     rarity: pet.Rarity || null,
  //     category: ItemCategory.PET,
  //     assetId: pet.TorsoID?.toString(),
  //     totalQuantity: 0, // Default value
  //     availableQuantity: 0 // Default value
  //   };
  // });

  // Combine items and pets into one array
  const allDetails = [...itemDetails];

  // Insert into the database
  await prisma.itemDetails.createMany({
    data: allDetails,
    skipDuplicates: true, // Avoid inserting duplicates
  });

  console.log('Data inserted successfully!');
}

// Execute and close Prisma connection
main()
  .catch((error) => {
    console.error('Error inserting data:', error);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
