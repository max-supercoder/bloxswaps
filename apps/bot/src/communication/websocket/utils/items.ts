import { prisma } from "@bloxswaps/database";

const ALL_ITEM_DETAILS = await prisma.itemDetails.findMany();

export function getDisplayName(inGameName: string): string {
  const itemDetails = ALL_ITEM_DETAILS.find((i) => i.inGameName === inGameName);
  const isChroma = itemDetails?.chroma ? " (Chroma) " : "";
  return (isChroma + itemDetails?.displayName)?.toLowerCase() || inGameName.toLowerCase();
}
