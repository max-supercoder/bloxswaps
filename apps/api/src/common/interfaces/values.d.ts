namespace CosmicValuesApi {
  interface CosmicValuesItem {
    name: string;
    category: string;
    rarity: string;
    value: string;
    demand: number;
    metadata: {
      tier: string;
      type: string;
      tradable: boolean;
      origin: string;
    };
  }

  interface CosmicValuesResponse {
    items: CosmicValuesItem[];
  }
}
