import type { Bot, BotCookie } from "@bloxswaps/database";
import { cookies } from "@botops/src/lib/api/cookies";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fleetKeys } from "../fleet/useFleetQuery";

export const cookieKeys = {
  all: ["cookies"] as const,
  list: (botId: Bot["id"]) => [...cookieKeys.all, botId] as const,
};

// Fetched only when the operator opens the panel — a cookie is a credential, not fleet state
export const useBotCookies = (botId: Bot["id"], enabled: boolean) =>
  useQuery({
    queryKey: cookieKeys.list(botId),
    queryFn: () => cookies.list(botId),
    enabled,
  });

const useCookieMutation = <TArgs>(
  botId: Bot["id"],
  run: (args: TArgs) => Promise<unknown>,
  success: string,
) => {
  const queryClient = useQueryClient();
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cookieKeys.list(botId) });
      // cookieCount rides on the fleet payload, so the row and the panel would otherwise disagree
      queryClient.invalidateQueries({ queryKey: fleetKeys.all });
      pushToast({ tone: "success", title: success, body: "" });
    },
    onError: (error) =>
      pushToast({
        tone: "danger",
        title: "Nothing changed",
        body: error.message,
      }),
  });
};

export const useAddCookie = (botId: Bot["id"]) =>
  useCookieMutation<BotCookie["cookie"]>(
    botId,
    (cookie) => cookies.add(botId, cookie),
    "Cookie added",
  );

export const useUpdateCookie = (botId: Bot["id"]) =>
  useCookieMutation<{ cookieId: BotCookie["id"]; cookie: BotCookie["cookie"] }>(
    botId,
    ({ cookieId, cookie }) => cookies.update(botId, cookieId, cookie),
    "Cookie saved",
  );

export const useDeleteCookie = (botId: Bot["id"]) =>
  useCookieMutation<BotCookie["id"]>(
    botId,
    (cookieId) => cookies.remove(botId, cookieId),
    "Cookie deleted",
  );

// Not cached and not polled — a check is a live call out to Roblox, made only when asked for
export const useCheckCookie = (botId: Bot["id"]) =>
  useMutation({
    mutationFn: (cookieId: BotCookie["id"]) => cookies.check(botId, cookieId),
  });
