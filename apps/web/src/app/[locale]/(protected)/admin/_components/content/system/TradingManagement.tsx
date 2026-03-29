"use client";

import { Button, Card, Modal, Spinner } from "@heroui/react";
import { PowerIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToggleTradingStatus } from "@web/src/hooks/admin/useAdminMutations";
import { admin } from "@web/src/lib/api/admin";
import { motion } from "motion/react";

export default function TradingManagement() {
  const queryClient = useQueryClient();

  const { data: settingsData, isPending: isLoadingSettings } = useQuery({
    queryKey: ["adminSettings"],
    queryFn: () => admin.getSettings(),
    staleTime: 30 * 1000,
  });

  const tradingEnabled = settingsData?.data?.["trade.active"] ?? true;
  const toggleTrading = useToggleTradingStatus();

  const handleToggleConfirm = (close: () => void) => {
    toggleTrading.mutate(!tradingEnabled, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["adminSettings"] });
        close();
      },
    });
  };

  return (
    <motion.div animate="show" className="space-y-6">
      <Card className="border border-[#1A1A1D]/50 bg-[#0A0A0B] p-5">
        <div className="mb-6 border-b border-[#1A1A1D]/50 pb-3">
          <h3 className="mb-1 text-base font-semibold text-white">
            Trading Controls
          </h3>
          <p className="text-xs text-gray-400">
            Manage platform trading availability
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <motion.div className="rounded-md border border-[#1A1A1D]/30 bg-[#0F0F11] p-5 transition-all hover:border-[#1A1A1D]/70 hover:shadow-[0_0_15px_rgba(10,10,11,0.5)]">
            <h4 className="mb-4 text-sm font-medium text-white">
              Trading Status
            </h4>

            <div className="mb-5 flex items-center rounded-md bg-[#060607] p-4">
              {isLoadingSettings ? (
                <>
                  <Spinner color="current" size="sm" />
                  <span className="ml-3 text-sm text-gray-400">Loading...</span>
                </>
              ) : (
                <>
                  <div
                    className={`h-3 w-3 rounded-full ${
                      tradingEnabled ? "bg-emerald-500" : "bg-red-500"
                    }`}
                  />
                  <span className="ml-3 text-sm text-white">
                    Trading is {tradingEnabled ? "Enabled" : "Disabled"}
                  </span>
                </>
              )}
            </div>

            <Modal>
              <Modal.Trigger>
                <Button
                  className={`h-10 w-full rounded-[12px] px-4 ${
                    tradingEnabled
                      ? "bg-linear-to-r from-red-600 to-red-500"
                      : "bg-linear-to-r from-emerald-600 to-emerald-500"
                  }`}
                  isDisabled={isLoadingSettings}
                  variant="primary"
                >
                  <PowerIcon size={16} />
                  {tradingEnabled ? "Disable Trading" : "Enable Trading"}
                </Button>
              </Modal.Trigger>
              <Modal.Backdrop className="bg-black/80" variant="opaque">
                <Modal.Container
                  className="w-full max-w-md"
                  placement="center"
                  size="md"
                >
                  <Modal.Dialog className="relative w-full overflow-hidden rounded-[14px] border border-[#1A1A1D]/50 bg-[#0A0A0B] shadow-xl">
                    {({ close }) => (
                      <>
                        <Modal.CloseTrigger className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
                        <Modal.Header className="flex items-center gap-3 border-b border-[#1A1A1D]/50 px-6 py-4">
                          <div className="rounded-[12px] bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 p-2">
                            <WarningCircleIcon
                              className="text-[#EA384D]"
                              size={24}
                            />
                          </div>
                          <div>
                            <h3 className="text-lg font-bold text-white">
                              Confirm Trading Status Change
                            </h3>
                            <p className="text-sm font-normal text-gray-400">
                              You are about to{" "}
                              {tradingEnabled ? "disable" : "enable"} trading
                            </p>
                          </div>
                        </Modal.Header>
                        <Modal.Body className="px-6 py-6">
                          <div className="space-y-3 rounded-[12px] border border-[#1A1A1D]/40 bg-[#060607] p-4 text-sm text-gray-300">
                            <p>
                              {tradingEnabled
                                ? "Disabling trading will prevent all users from creating new trades on the platform."
                                : "Enabling trading will allow users to create new trades on the platform."}
                            </p>
                            {tradingEnabled && (
                              <p className="rounded-[12px] border border-amber-500/20 bg-amber-500/10 p-3 text-amber-400">
                                Users with trades currently in progress will
                                still be able to complete their ongoing trades
                                with the bot.
                              </p>
                            )}
                            <p className="text-xs text-gray-500">
                              This change takes effect immediately.
                            </p>
                          </div>
                        </Modal.Body>
                        <Modal.Footer className="flex justify-end gap-2 border-t border-[#1A1A1D]/50 px-6 py-4">
                          <Button
                            className="h-10 rounded-[12px] bg-transparent px-4 text-gray-300"
                            isDisabled={toggleTrading.isPending}
                            variant="ghost"
                            onPress={close}
                          >
                            Cancel
                          </Button>
                          <Button
                            className={`h-10 rounded-[12px] px-4 text-white ${
                              tradingEnabled
                                ? "bg-linear-to-r from-red-600 to-red-500"
                                : "bg-linear-to-r from-emerald-600 to-emerald-500"
                            }`}
                            isPending={toggleTrading.isPending}
                            onPress={() => handleToggleConfirm(close)}
                          >
                            {tradingEnabled ? "Disable" : "Enable"} Trading
                          </Button>
                        </Modal.Footer>
                      </>
                    )}
                  </Modal.Dialog>
                </Modal.Container>
              </Modal.Backdrop>
            </Modal>
          </motion.div>
        </div>
      </Card>
    </motion.div>
  );
}
