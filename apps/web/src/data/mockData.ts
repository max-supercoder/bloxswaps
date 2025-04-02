import items from './items.json';

export interface ClientData {
  variant: string;
  color: string;
  item: Item;
}

export interface Item {
  id: string;
  title: string;
  type: string;
  price: number;
  image: string;
  quantity: number;
  rarity: string;
}

interface JsonItem {
  id: string;
  assetID: string;
  displayName: string;
  inGameName: string;
  rarityId: string;
  type: string;
  year: number | null;
  event: string | null;
  chroma: boolean;
  season: number | null;
  image: string;
  obtainable: boolean;
}

// Rarity mapping to use for identifying items by rarity
const rarityMappings: Record<string, string> = {
  '72df167b-8966-4220-a697-b8ac6f1b6a15': 'Ancient',
  '7a2bbadd-b8cd-4826-bbab-b3a05f97d582': 'Christmas',
  'a61e9e38-e6cf-4674-9dd0-794fd2a9af0e': 'Classic',
  '10d6c050-8138-462e-bf80-f9c8477c063d': 'Common',
  '92748ec5-729b-4f96-8fca-f868c14f9036': 'Godly',
  '28e48f69-aa6a-474e-8240-194a5a5e1976': 'Halloween',
  'ab521e09-ed47-4d57-af47-78614579c850': 'Legendary',
  'a362fc4b-d267-417c-b85d-819c03e74acc': 'Rare',
  'ffc388e1-b387-416e-84db-d278fcaaf5ab': 'Uncommon',
  '33c890f4-0bf0-47ca-b8bd-68c4885d24b8': 'Unique',
};

// Color mapping for each rarity
const colorMap: Record<string, { variant: string; color: string }> = {
  Ancient: { variant: 'purple', color: '#9932CC' },
  Christmas: { variant: 'red', color: '#D22730' },
  Classic: { variant: 'gold', color: '#A57C00' },
  Common: { variant: 'gray', color: '#C0C0C0' },
  Godly: { variant: 'purple', color: '#5d3bb0' },
  Halloween: { variant: 'orange', color: '#FF8C00' },
  Legendary: { variant: 'red', color: '#8B0000' },
  Rare: { variant: 'blue', color: '#4169E1' },
  Uncommon: { variant: 'green', color: '#00FF7F' },
  Unique: { variant: 'gold', color: '#A57C00' },
  Vintage: { variant: 'gold', color: '#FFD700' },
  Chroma: { variant: 'rainbow', color: '#FE02D3' },
};

// Define how many Vintage items we'll need
const VINTAGE_COUNT = 10;
// Number of items to include per rarity category
const ITEMS_PER_RARITY = 15;

// Filter to weapons only with images and obtainable items
const filteredItems = (items as JsonItem[])
  .filter((item) => item.type === 'Knife' || item.type === 'Gun')
  .filter((item) => item.image && item.image.length > 0)
  .filter((item) => item.obtainable === true);

// Group items by rarities
const groupedItems: Record<string, JsonItem[]> = {};

// Initialize arrays for each rarity
const requiredRarities = [
  'Unique',
  'Godly',
  'Ancient',
  'Legendary',
  'Rare',
  'Uncommon',
  'Common',
  'Chroma',
  'Vintage',
];

requiredRarities.forEach((rarity) => {
  groupedItems[rarity] = [];
});

// Sort items into rarity groups
filteredItems.forEach((item) => {
  if (item.chroma) {
    if (groupedItems['Chroma']) {
      groupedItems['Chroma'].push(item);
    }
  } else {
    const rarity = rarityMappings[item.rarityId] || 'Common';
    if (groupedItems[rarity]) {
      groupedItems[rarity].push(item);
    }
  }
});

// Create a collection for Vintage items (from Rare)
const rareItems = groupedItems['Rare'] || [];
if (rareItems && rareItems.length > VINTAGE_COUNT) {
  // Use some Rare items as Vintage (up to VINTAGE_COUNT)
  groupedItems['Vintage'] = rareItems.slice(0, VINTAGE_COUNT);
  // Remove those items from Rare
  groupedItems['Rare'] = rareItems.slice(VINTAGE_COUNT);
}

// Price multipliers by rarity (higher for rarer items)
const priceMultipliers: Record<string, number> = {
  Unique: 15,
  Chroma: 12,
  Godly: 10,
  Ancient: 8,
  Vintage: 6,
  Legendary: 5,
  Rare: 3,
  Uncommon: 1.5,
  Common: 1,
};

// Item count by rarity (fewer for rarer items)
const itemCounts: Record<string, number> = {
  Unique: 1,
  Chroma: 3,
  Godly: 5,
  Ancient: 7,
  Vintage: 10,
  Legendary: 12,
  Rare: 20,
  Uncommon: 30,
  Common: 50,
};

// Helper to get client data from an item
const createClientData = (item: JsonItem, forceRarity?: string): ClientData => {
  // Determine rarity - check for Chroma items first
  let rarityName: string;
  if (forceRarity) {
    rarityName = forceRarity;
  } else if (item.chroma === true) {
    rarityName = 'Chroma';
  } else {
    rarityName = rarityMappings[item.rarityId] || 'Common';
  }

  // Ensure we have a valid color mapping
  const style = (colorMap[rarityName] || colorMap['Common']) as { variant: string; color: string };
  const { variant, color } = style;

  // Calculate price based on rarity (higher for rarer items)
  const basePrice = Math.random() * 2 + 0.25;
  const multiplier = priceMultipliers[rarityName] || 1;
  const price = parseFloat((basePrice * multiplier).toFixed(2));

  return {
    variant,
    color,
    item: {
      id: item.inGameName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      title: item.displayName,
      type: item.type,
      price: price,
      image: item.image || '',
      quantity: Math.floor(Math.random() * 10) + 1, // Fewer per item
      rarity: rarityName,
    },
  };
};

// Create the final mock items array
const mockItems: ClientData[] = [];

// Add items for each rarity with variable amounts
Object.entries(groupedItems).forEach(([rarity, items]) => {
  // Get the target count for this rarity
  const targetCount = itemCounts[rarity] || 5;

  // Shuffle the items for variety
  const shuffled = [...items].sort(() => 0.5 - Math.random());

  // Take up to the target count, or all available if less
  const itemsToUse = shuffled.slice(0, targetCount);

  // Ensure at least one item if available
  if (itemsToUse.length > 0) {
    if (rarity === 'Vintage') {
      // Special handling for Vintage items
      mockItems.push(...itemsToUse.map((item) => createClientData(item, 'Vintage')));
    } else {
      mockItems.push(...itemsToUse.map((item) => createClientData(item)));
    }
  }
});

// Export the resulting data
// export const data: ClientData[] = mockItems;
