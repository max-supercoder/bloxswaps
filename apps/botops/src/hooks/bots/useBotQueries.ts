import { bots } from "@botops/src/lib/api/bots";
import { useQuery } from "@tanstack/react-query";

const botKeys = {
  all: ["bots"] as const,
  identities: () => [...botKeys.all, "identities"] as const,
};

// A device identity is minted with the account and never edited afterwards, so this is read once
// per mount rather than polled
export const useBotIdentities = () =>
  useQuery({ queryKey: botKeys.identities(), queryFn: bots.identities });
