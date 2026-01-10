import type { BotResponseDto } from "@bloxswaps/dto/dist/dtos/bot/bot-response.dto";
import {
  Avatar,
  Button,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@heroui/react";
import { ArrowSquareOutIcon, ArrowsClockwiseIcon } from "@phosphor-icons/react";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import { SiRoblox } from "react-icons/si";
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
  const botName = useMemo(() => {
    return botInfo?.name || "BLOXSWAP_BOT";
  }, [botInfo]);

  const botAvatar = useMemo(() => {
    return botInfo?.image || "";
  }, [botInfo]);

  const botProfileLink = useMemo(() => {
    if (!botInfo) return false;
    if (isMobile) {
      return `roblox://navigation/profile_card?userId=${botInfo.id}`;
    }
    return `https://www.roblox.com/users/${botInfo.id}/profile`;
  }, [botInfo, isMobile]);

  const linkCode = useMemo(() => {
    if (!botInfo) return false;
    if (isMobile) {
      return `roblox://experiences/start?placeId=142823291&linkCode=${botInfo.linkCode}`;
    }
    return `https://www.roblox.com/games/142823291/Murder-Mystery-2?privateServerLinkCode=${botInfo.linkCode}#!/game-instances`;
  }, [botInfo, isMobile]);

  const handleJoinLobby = useCallback(() => {
    if (linkCode) {
      window.open(linkCode, "_blank");
    }
  }, [linkCode]);

  const handleViewBotProfile = useCallback(() => {
    if (botProfileLink) {
      window.open(botProfileLink, "_blank");
    }
  }, [botProfileLink]);

  const handleRefreshPage = useCallback(() => {
    onClose(true);
  }, [onClose]);

  return (
    <Modal
      backdrop="blur"
      classNames={{
        backdrop: "bg-black/60 backdrop-blur-sm",
        base: "bg-gradient-to-bl from-black to-dark border border-slate-800 shadow-xl",
        body: "p-6",
        header: "border-b border-slate-700",
        footer: "border-t border-slate-700",
      }}
      isDismissable={true}
      isKeyboardDismissDisabled={false}
      isOpen={isOpen}
      placement="center"
      size={isMobile ? "full" : "lg"}
      onClose={onClose}
    >
      <ModalContent>
        <ModalHeader className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <SiRoblox className="h-6 w-6 text-roblox" />
            <span className="text-white font-bold text-lg">
              {t("PAGES.TRADE.INVENTORY_REQUEST.TITLE")}
            </span>
          </div>
        </ModalHeader>

        <ModalBody>
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-6"
            initial={{ opacity: 0, y: 10 }}
          >
            <div className="flex flex-col gap-4">
              <div className="bg-slate-800/30 p-4 rounded-lg border border-slate-700">
                <h3 className="text-white font-semibold mb-3">
                  {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TITLE")}
                </h3>
                <p className="text-slate-300 text-sm mb-4">
                  {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.BODY")}
                </p>
                <button
                  type="button"
                  className="flex items-center gap-4 bg-slate-900/50 p-3 rounded-lg border border-slate-600 mb-4 hover:cursor-pointer"
                  onClick={handleViewBotProfile}
                >
                  <Avatar
                    className="h-12 w-12 ring-2 ring-roblox ring-offset-2 ring-offset-slate-900"
                    src={botAvatar}
                  />
                  <div className="flex-1">
                    <h4 className="text-white font-bold">{botName}</h4>
                    <p className="text-slate-300 text-xs">
                      {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_NAME")}
                    </p>
                  </div>
                  {botProfileLink && (
                    <Button
                      isIconOnly
                      aria-label="View Bot Profile on Roblox"
                      className="bg-linear-to-r from-roblox to-[#d70308] border-none text-white"
                      size="sm"
                      onPress={handleViewBotProfile}
                    >
                      <ArrowSquareOutIcon size={16} />
                    </Button>
                  )}
                </button>
                <p className="text-slate-300 text-sm mb-3">
                  {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_DESCRIPTION")}
                </p>
                <Button
                  className="bg-btn-grad border-roblox border-1 text-white font-semibold"
                  endContent={<ArrowSquareOutIcon size={16} />}
                  onPress={handleJoinLobby}
                >
                  {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_LINK")}
                </Button>
              </div>

              <div className="bg-slate-800/30 p-4 rounded-lg border border-slate-700">
                <h3 className="text-white font-semibold mb-2">
                  {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.TITLE")}
                </h3>
                <p className="text-slate-300 text-sm mb-3">
                  {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.BODY")}
                </p>
                <p className="text-slate-300 text-sm mb-4">
                  {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.BODY_2")}
                </p>
                <Button
                  className="bg-btn-grad border-roblox border-1 text-white font-semibold"
                  endContent={<ArrowsClockwiseIcon size={16} />}
                  onPress={handleRefreshPage}
                >
                  {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.REFRESH_INVENTORY")}
                </Button>
              </div>
            </div>
          </motion.div>
        </ModalBody>

        <ModalFooter>
          <Button
            fullWidth
            className="bg-btn-grad border-roblox border-1 text-white font-semibold"
            onPress={() => onClose(false)}
          >
            {t("COMMON.CLOSE")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
