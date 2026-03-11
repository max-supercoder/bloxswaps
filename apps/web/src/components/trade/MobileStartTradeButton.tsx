import CooldownCircle from "@web/src/components/trade/CooldownCircle";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import Logo from "@web/src/components/ui/icons/Logo";
import { type MobileCartTab, useCartStore } from "@web/src/stores/cart";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { memo, useCallback, useMemo } from "react";
import { PiHandTapDuotone } from "react-icons/pi";
import AnimatedNumber from "../ui/common/AnimatedNumber";

interface MobileTradeButtonProps {
  openCartModal: () => void;
  cancelCooldownRemainingSeconds: number | null;
  cancelCooldownInitialSeconds: number | null;
}

const MobileTradeButton: React.FC<MobileTradeButtonProps> = ({
  openCartModal,
  cancelCooldownRemainingSeconds,
  cancelCooldownInitialSeconds,
}) => {
  const { selectedSendItems, selectedReceiveItems, setMobileCartTab } =
    useCartStore();
  const t = useTranslations();
  const isCooldownActive = cancelCooldownRemainingSeconds != null;
  const totalSendValue = useMemo(() => {
    return selectedSendItems.reduce(
      (acc, item) =>
        acc +
        (Number(item.currentPrices.buyPrice) || 0) * item.selectedQuantity,
      0,
    );
  }, [selectedSendItems]);

  const totalReceiveValue = useMemo(() => {
    return selectedReceiveItems.reduce(
      (acc, item) =>
        acc +
        (Number(item.currentPrices.sellPrice) || 0) * item.selectedQuantity,
      0,
    );
  }, [selectedReceiveItems]);

  const totalSendItemCount = useMemo(() => {
    return selectedSendItems.reduce(
      (acc, item) => acc + item.selectedQuantity,
      0,
    );
  }, [selectedSendItems]);

  const totalReceiveItemCount = useMemo(() => {
    return selectedReceiveItems.reduce(
      (acc, item) => acc + item.selectedQuantity,
      0,
    );
  }, [selectedReceiveItems]);

  const handleOpenCartModal = useCallback(
    (tab?: MobileCartTab) => {
      setMobileCartTab(tab ?? "you-offer");
      openCartModal();
    },
    [openCartModal, setMobileCartTab],
  );

  return (
    <div className="flex justify-center items-center bg-transparent px-3 pb-2 absolute bottom-0 left-0 w-full h-18 z-30 will-change-transform">
      <div className="relative w-full h-full">
        {/* Animated pulsing ring */}
        <div
          className={`absolute inset-0 mb-1 rounded-lg h-full w-full ring-2 ${
            isCooldownActive ? "ring-white/15" : "ring-accent animate-pulse"
          }`}
        />
        <div className="mb-1 w-full rounded-lg h-full overflow-visible relative border border-white/8 bg-linear-to-r from-[#D31027] to-[#EA384D]">
          <div className="grid grid-cols-3 w-full h-full py-1.5 px-3">
            <button
              className="relative flex flex-col items-start text-xs justify-center w-full bg-transparent p-0 text-left cursor-pointer"
              type="button"
              onClick={() => handleOpenCartModal("you-offer")}
            >
              <p className="text-white/60 text-[10px] uppercase tracking-wider font-medium">
                {t("PAGES.TRADE.COMMON.YOU_PROVIDE")}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="min-w-20 inline-block text-left">
                  <AnimatedNumber
                    className="gap-1"
                    prefix={<CoinIcon />}
                    value={totalSendValue}
                  />
                </span>
                <div className="h-5 w-5 flex items-center justify-center rounded-full bg-black/30">
                  <p className="text-center text-white text-xs font-bold">
                    {totalSendItemCount}
                  </p>
                </div>
              </div>
              {/* Divider line */}
              <div className="absolute -translate-y-1/2 top-1/2 right-0 h-8 w-px bg-white/20" />
            </button>

            <button
              className={`flex flex-col items-center justify-center w-full min-w-0 bg-transparent p-0 ${
                isCooldownActive
                  ? "cursor-not-allowed opacity-65"
                  : "cursor-pointer"
              }`}
              disabled={isCooldownActive}
              type="button"
              onClick={() => {
                if (isCooldownActive) return;
                handleOpenCartModal();
              }}
            >
              {isCooldownActive ? (
                <CooldownCircle
                  seconds={cancelCooldownRemainingSeconds ?? 0}
                  size={30}
                  strokeWidth={3}
                  totalSeconds={
                    cancelCooldownInitialSeconds ??
                    cancelCooldownRemainingSeconds ??
                    1
                  }
                  valueClassName="text-[8px]"
                />
              ) : (
                <>
                  <Logo className="text-white" />
                  <p className="text-white text-[11px] font-semibold tracking-wide">
                    {t("COMMON.START_TRADE")}
                  </p>
                  <motion.div
                    animate={{
                      scale: [1, 1.2, 1],
                      opacity: [1, 0.8, 1],
                      transition: {
                        duration: 1.5,
                        repeat: Infinity,
                        repeatType: "loop",
                        ease: "easeInOut",
                      },
                    }}
                  >
                    <PiHandTapDuotone className="text-white/80" size={14} />
                  </motion.div>
                </>
              )}
            </button>

            <button
              className="relative flex flex-col items-end text-xs justify-center w-full bg-transparent p-0 text-right cursor-pointer"
              type="button"
              onClick={() => handleOpenCartModal("you-receive")}
            >
              <p className="text-white/60 text-[10px] uppercase tracking-wider font-medium">
                {t("PAGES.TRADE.COMMON.YOU_RECEIVE")}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <div className="h-5 w-5 flex items-center justify-center rounded-full bg-black/30">
                  <p className="text-center text-white text-xs font-bold">
                    {totalReceiveItemCount}
                  </p>
                </div>
                <span className="min-w-20 inline-block text-right">
                  <AnimatedNumber
                    className="gap-1"
                    prefix={null}
                    suffix={<CoinIcon />}
                    value={totalReceiveValue}
                  />
                </span>
              </div>
              {/* Divider line */}
              <div className="absolute -translate-y-1/2 top-1/2 left-0 h-8 w-px bg-white/20" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default memo(MobileTradeButton);
