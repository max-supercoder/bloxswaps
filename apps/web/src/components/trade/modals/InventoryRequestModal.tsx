import type { BotResponseDto } from "@bloxswaps/dto/dist/dtos/bot/bot-response.dto";
import { Avatar, Button, cn } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  LinkSimpleIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import ModalContainer from "@web/src/components/ui/modals/ModalContainer";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";

interface InventoryRequestModalProps {
  botInfo: BotResponseDto | null;
  isOpen: boolean;
  onClose: (isRefresh?: boolean) => void;
}

export default function InventoryRequestModal({
  isOpen,
  onClose,
  botInfo,
}: InventoryRequestModalProps) {
  const t = useTranslations();
  const isMobile = useIsMobile();

  const botName = useMemo(() => botInfo?.name || "BLOXSWAP_BOT", [botInfo]);
  const botAvatar = useMemo(() => botInfo?.image || "", [botInfo]);

  const botProfileLink = useMemo(() => {
    if (!botInfo) return null;
    return isMobile
      ? `roblox://navigation/profile_card?userId=${botInfo.id}`
      : `https://www.roblox.com/users/${botInfo.id}/profile`;
  }, [botInfo, isMobile]);

  const joinLobbyLink = useMemo(() => {
    if (!botInfo?.linkCode) return null;
    return isMobile
      ? `roblox://experiences/start?placeId=142823291&linkCode=${botInfo.linkCode}`
      : `https://www.roblox.com/games/142823291/Murder-Mystery-2?privateServerLinkCode=${botInfo.linkCode}#!/game-instances`;
  }, [botInfo, isMobile]);

  const handleViewBotProfile = useCallback(() => {
    if (botProfileLink) window.open(botProfileLink, "_blank");
  }, [botProfileLink]);

  const handleJoinLobby = useCallback(() => {
    if (joinLobbyLink) window.open(joinLobbyLink, "_blank");
  }, [joinLobbyLink]);

  const handleRefreshPage = useCallback(() => {
    onClose(true);
  }, [onClose]);

  return (
    <ModalContainer
      classes="flex justify-end min-[786px]:justify-center items-center relative max-w-max"
      isDrawerOpened={isOpen}
      onClose={() => onClose(false)}
      onOpenChange={() => onClose(false)}
    >
      <div className="w-full min-[786px]:w-[440px] bg-[#0c0f18] border border-white/8 rounded-xl overflow-hidden flex flex-col max-h-[85dvh]">
        {/* Header */}
        <div className="px-5 pt-5 pb-3">
          <p className="text-white/90 text-sm font-semibold">
            {t("PAGES.TRADE.INVENTORY_REQUEST.TITLE")}
          </p>
          <p className="text-white/30 text-xs mt-0.5">
            {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.BODY")}
          </p>
        </div>

        <div className="w-full h-px bg-white/5" />

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 min-h-0 space-y-3">
          {/* Step 1 — Add Bot */}
          <div className="rounded-lg border border-white/6 overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-white/6 bg-white/2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#EA384D]">
                {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TITLE")}
              </span>
            </div>

            <div className="p-3 space-y-3">
              {/* Bot card */}
              <button
                type="button"
                className="w-full flex items-center gap-3 p-2.5 rounded-lg bg-white/2 border border-white/6 hover:bg-white/4 transition-colors cursor-pointer"
                onClick={handleViewBotProfile}
              >
                <Avatar
                  alt={botName}
                  className="h-10 w-10 shrink-0 ring-1 ring-white/10"
                  src={botAvatar}
                />
                <div className="flex-1 min-w-0 text-left">
                  <p className="text-white/90 text-sm font-semibold truncate">
                    {botName}
                  </p>
                  <p className="text-white/30 text-[11px]">
                    {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_NAME")}
                  </p>
                </div>
                {botProfileLink && (
                  <div className="shrink-0 w-7 h-7 rounded-md bg-white/4 flex items-center justify-center">
                    <ArrowSquareOutIcon className="text-white/40" size={14} />
                  </div>
                )}
              </button>

              <p className="text-white/30 text-[11px] leading-snug">
                {t(
                  "PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_DESCRIPTION",
                )}
              </p>
            </div>
          </div>

          {/* Step 2 — Refresh */}
          <div className="rounded-lg border border-white/6 overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-white/6 bg-white/2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-500">
                {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.TITLE")}
              </span>
            </div>

            <div className="p-3 space-y-2.5">
              <p className="text-white/40 text-xs leading-snug">
                {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.BODY")}
              </p>
              <p className="text-white/40 text-xs leading-snug">
                {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.BODY_2")}
              </p>

              <Button
                className="h-8 px-3 text-xs font-semibold rounded-lg bg-white/4 border border-white/8 text-white/70 hover:bg-white/6 transition-colors"
                variant="flat"
                onPress={handleRefreshPage}
              >
                <span className="flex items-center gap-1.5">
                  <ArrowsClockwiseIcon size={14} />
                  <span>
                    {t(
                      "PAGES.TRADE.INVENTORY_REQUEST.STEP_2.REFRESH_INVENTORY",
                    )}
                  </span>
                </span>
              </Button>
            </div>
          </div>
        </div>

        <div className="w-full h-px bg-white/5" />

        {/* Footer */}
        <div className="px-5 py-3 flex items-center justify-between gap-2">
          <Button
            className="h-9 px-4 bg-white/4 border border-white/8 text-white/60 text-xs font-semibold rounded-lg hover:bg-white/6 transition-colors"
            variant="flat"
            onPress={() => onClose(false)}
          >
            {t("COMMON.CLOSE")}
          </Button>

          <div className="flex items-center gap-2">
            <Button
              className={cn(
                "h-9 px-4 text-xs font-semibold rounded-lg transition-colors",
                joinLobbyLink
                  ? "bg-btn-grad text-white shadow-sm"
                  : "bg-white/2 border border-white/6 text-white/20 cursor-not-allowed",
              )}
              disabled={!joinLobbyLink}
              onPress={handleJoinLobby}
            >
              <span className="flex items-center gap-1.5">
                <LinkSimpleIcon size={14} />
                <span>{t("PAGES.TRADE.JOIN_TRADE_LOBBY.JOIN_LOBBY")}</span>
              </span>
            </Button>
            <Button
              className={cn(
                "h-9 px-4 text-xs font-semibold rounded-lg transition-colors",
                botProfileLink
                  ? "bg-white/6 border border-white/8 text-white/70 hover:bg-white/10"
                  : "bg-white/2 border border-white/6 text-white/20 cursor-not-allowed",
              )}
              disabled={!botProfileLink}
              onPress={handleViewBotProfile}
            >
              <span className="flex items-center gap-1.5">
                <UserPlusIcon size={14} />
                <span>{t("PAGES.TRADE.JOIN_TRADE_LOBBY.ADD_BOT")}</span>
              </span>
            </Button>
          </div>
        </div>
      </div>
    </ModalContainer>
  );
}
