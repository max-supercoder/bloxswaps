"use client";

import type { FriendChallengeBotResponseDto } from "@bloxswaps/dto";
import { Button, Spinner } from "@heroui/react";
import { ArrowsClockwiseIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import ChallengeBotRow from "./ChallengeBotRow";
import { VerifyHint } from "./Hints";
import type { RequestState } from "./types";

export default function FriendRequestsStep({
  bots,
  isRefreshing,
  onAdd,
  onRefresh,
  received,
}: {
  bots: FriendChallengeBotResponseDto[];
  isRefreshing: boolean;
  onAdd: (botId: FriendChallengeBotResponseDto["id"]) => void;
  onRefresh: () => void;
  received: Record<FriendChallengeBotResponseDto["id"], boolean> | null;
}) {
  const t = useTranslations("LOGIN_MODAL");

  const stateOf = (
    botId: FriendChallengeBotResponseDto["id"],
  ): RequestState => {
    const answer = received?.[botId];
    if (answer === undefined) return "idle";
    return answer ? "received" : "missing";
  };

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-4"
      initial={{ opacity: 0, y: 10 }}
    >
      <p className="text-sm text-white/80">{t("FRIEND_INSTRUCTIONS")}</p>

      <ol className="flex flex-col">
        {bots.map((bot, index) => (
          <ChallengeBotRow
            key={bot.id}
            addLabel={t("FRIEND_ADD")}
            bot={bot}
            index={index}
            isLast={index === bots.length - 1}
            onAdd={() => onAdd(bot.id)}
            state={stateOf(bot.id)}
            statusLabel={t(
              stateOf(bot.id) === "received"
                ? "FRIEND_STATUS_RECEIVED"
                : stateOf(bot.id) === "missing"
                  ? "FRIEND_STATUS_MISSING"
                  : "FRIEND_STATUS_IDLE",
            )}
          />
        ))}
      </ol>

      <div className="flex items-center justify-between gap-2">
        {received ? (
          <p className="text-xs text-white/50 tabular-nums">
            {t("FRIEND_PROGRESS", {
              received: bots
                .filter((bot) => stateOf(bot.id) === "received")
                .length.toString(),
              total: bots.length.toString(),
            })}
          </p>
        ) : (
          <span />
        )}

        <Button
          className="h-8 gap-1.5 rounded-[10px] border border-border bg-transparent px-2.5 text-xs text-white/70 hover:bg-default"
          isPending={isRefreshing}
          size="sm"
          onPress={onRefresh}
        >
          {({ isPending }) => (
            <>
              {isPending ? (
                <Spinner color="current" size="sm" />
              ) : (
                <ArrowsClockwiseIcon size={13} />
              )}
              <span>{t("GET_NEW_BOTS")}</span>
            </>
          )}
        </Button>
      </div>

      <VerifyHint />
    </motion.div>
  );
}
