import type { BotResponseDto } from "@bloxswaps/dto/dist/dtos/bot/bot-response.dto";
import { Button, cn, Modal } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  LinkSimpleIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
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
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="blur"
        onOpenChange={(open) => {
          if (!open) onClose(false);
        }}
      >
        <Modal.Container size="md">
          <Modal.Dialog className="rounded-[14px] border border-border shadow-xl">
            <Modal.CloseTrigger />
            <Modal.Header className="pr-10">
              <Modal.Heading>
                {t("PAGES.TRADE.INVENTORY_REQUEST.TITLE")}
              </Modal.Heading>
              <p className="text-sm leading-5 text-muted">
                {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.BODY")}
              </p>
            </Modal.Header>

            <Modal.Body className="space-y-3">
              {/* Step 1 — Add Bot */}
              <div className="overflow-hidden rounded-[12px] border border-white/6">
                <div className="flex items-center justify-between border-b border-white/6 bg-white/2 px-3 py-2">
                  <span className="text-[10px] font-semibold tracking-wider uppercase text-accent">
                    {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TITLE")}
                  </span>
                </div>

                <div className="space-y-3 p-3">
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-3 rounded-[12px] border border-white/6 bg-white/2 p-2.5 transition-colors hover:bg-white/4"
                    onClick={handleViewBotProfile}
                  >
                    <RobloxAvatar
                      alt={botName}
                      className="h-10 w-10 shrink-0 ring-1 ring-white/10"
                      src={botAvatar}
                    />
                    <div className="min-w-0 flex-1 text-left">
                      <p className="truncate text-sm font-semibold text-white/90">
                        {botName}
                      </p>
                      <p className="text-[11px] text-white/30">
                        {t(
                          "PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_NAME",
                        )}
                      </p>
                    </div>
                    {botProfileLink && (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[12px] bg-white/4">
                        <ArrowSquareOutIcon
                          className="text-white/40"
                          size={14}
                        />
                      </div>
                    )}
                  </button>

                  <p className="text-[11px] leading-snug text-white/30">
                    {t(
                      "PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_DESCRIPTION",
                    )}
                  </p>
                </div>
              </div>

              {/* Step 2 — Refresh */}
              <div className="overflow-hidden rounded-[12px] border border-white/6">
                <div className="flex items-center justify-between border-b border-white/6 bg-white/2 px-3 py-2">
                  <span className="text-[10px] font-semibold tracking-wider uppercase text-emerald-500">
                    {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.TITLE")}
                  </span>
                </div>

                <div className="space-y-2.5 p-3">
                  <p className="text-xs leading-snug text-white/40">
                    {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.BODY")}
                  </p>
                  <p className="text-xs leading-snug text-white/40">
                    {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.BODY_2")}
                  </p>

                  <Button variant="ghost" onPress={handleRefreshPage}>
                    <ArrowsClockwiseIcon size={14} />
                    {t(
                      "PAGES.TRADE.INVENTORY_REQUEST.STEP_2.REFRESH_INVENTORY",
                    )}
                  </Button>
                </div>
              </div>
            </Modal.Body>

            <Modal.Footer className="justify-between">
              <Button
                slot="close"
                variant="ghost"
                onPress={() => onClose(false)}
              >
                {t("COMMON.CLOSE")}
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  className={cn(
                    !joinLobbyLink && "cursor-not-allowed opacity-50",
                  )}
                  isDisabled={!joinLobbyLink}
                  onPress={handleJoinLobby}
                >
                  <LinkSimpleIcon size={14} />
                  {t("PAGES.TRADE.JOIN_TRADE_LOBBY.JOIN_LOBBY")}
                </Button>
                <Button
                  className={cn(
                    !botProfileLink && "cursor-not-allowed opacity-50",
                  )}
                  isDisabled={!botProfileLink}
                  variant="secondary"
                  onPress={handleViewBotProfile}
                >
                  <UserPlusIcon size={14} />
                  {t("PAGES.TRADE.JOIN_TRADE_LOBBY.ADD_BOT")}
                </Button>
              </div>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
