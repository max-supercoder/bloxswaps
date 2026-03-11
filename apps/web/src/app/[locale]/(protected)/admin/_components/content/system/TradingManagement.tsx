"use client";

import {
  Button,
  Card,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Spinner,
  useDisclosure,
} from "@heroui/react";
import { PowerIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToggleTradingStatus } from "@web/src/hooks/admin/useAdminMutations";
import { admin } from "@web/src/lib/api/admin";
import { motion } from "framer-motion";

export default function TradingManagement() {
  const { isOpen, onOpen, onClose, onOpenChange } = useDisclosure();
  const queryClient = useQueryClient();

  const { data: settingsData, isPending: isLoadingSettings } = useQuery({
    queryKey: ["adminSettings"],
    queryFn: () => admin.getSettings(),
    staleTime: 30 * 1000,
  });

  const tradingEnabled = settingsData?.data?.["trade.active"] ?? true;

  const toggleTrading = useToggleTradingStatus();

  const handleToggleConfirm = () => {
    toggleTrading.mutate(!tradingEnabled, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["adminSettings"] });
        onClose();
      },
    });
  };

  return (
    <motion.div animate="show" className="space-y-6">
      <Card className="bg-[#0A0A0B] p-5 border border-[#1A1A1D]/50">
        <div className="mb-6 border-b border-[#1A1A1D]/50 pb-3">
          <h3 className="text-white text-base font-semibold mb-1">
            Trading Controls
          </h3>
          <p className="text-xs text-gray-400">
            Manage platform trading availability
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div className="bg-[#0F0F11] rounded-md p-5 border border-[#1A1A1D]/30 transition-all hover:border-[#1A1A1D]/70 hover:shadow-[0_0_15px_rgba(10,10,11,0.5)]">
            <h4 className="text-white text-sm font-medium mb-4">
              Trading Status
            </h4>

            <div className="bg-[#060607] rounded-md p-4 mb-5 flex items-center">
              {isLoadingSettings ? (
                <>
                  <Spinner color="current" size="sm" />
                  <span className="text-gray-400 text-sm ml-3">Loading...</span>
                </>
              ) : (
                <>
                  <div
                    className={`w-3 h-3 rounded-full ${
                      tradingEnabled ? "bg-emerald-500" : "bg-red-500"
                    }`}
                  />
                  <span className="text-white text-sm ml-3">
                    Trading is {tradingEnabled ? "Enabled" : "Disabled"}
                  </span>
                </>
              )}
            </div>

            <Button
              className={
                tradingEnabled
                  ? "bg-linear-to-r from-red-600 to-red-500 w-full"
                  : "bg-linear-to-r from-emerald-600 to-emerald-500 w-full"
              }
              isDisabled={isLoadingSettings}
              radius="sm"
              variant="shadow"
              startContent={<PowerIcon size={16} />}
              onPress={onOpen}
            >
              {tradingEnabled ? "Disable Trading" : "Enable Trading"}
            </Button>
          </motion.div>
        </div>
      </Card>

      <Modal
        backdrop="opaque"
        classNames={{
          base: "bg-[#0A0A0B] border border-[#1A1A1D]/50",
          backdrop: "bg-black/80",
          header: "border-b border-[#1A1A1D]/50",
        }}
        isOpen={isOpen}
        placement="center"
        size="md"
        onOpenChange={onOpenChange}
      >
        <ModalContent>
          <ModalHeader className="flex items-center gap-3">
            <div className="p-2 bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
              <WarningCircleIcon className="text-[#EA384D]" size={24} />
            </div>
            <div>
              <h3 className="text-white text-lg font-bold">
                Confirm Trading Status Change
              </h3>
              <p className="text-sm text-gray-400 font-normal">
                You are about to {tradingEnabled ? "disable" : "enable"} trading
              </p>
            </div>
          </ModalHeader>
          <ModalBody className="py-6">
            <div className="bg-[#060607] border border-[#1A1A1D]/40 rounded-md p-4 text-sm text-gray-300 space-y-3">
              <p>
                {tradingEnabled
                  ? "Disabling trading will prevent all users from creating new trades on the platform."
                  : "Enabling trading will allow users to create new trades on the platform."}
              </p>
              {tradingEnabled && (
                <p className="text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-md p-3">
                  Users with trades currently in progress will still be able to
                  complete their ongoing trades with the bot.
                </p>
              )}
              <p className="text-xs text-gray-500">
                This change takes effect immediately.
              </p>
            </div>
          </ModalBody>
          <ModalFooter className="flex justify-end gap-2">
            <Button
              className="bg-transparent text-gray-300"
              variant="flat"
              onPress={onClose}
              isDisabled={toggleTrading.isPending}
            >
              Cancel
            </Button>
            <Button
              className={
                tradingEnabled
                  ? "bg-linear-to-r from-red-600 to-red-500 text-white"
                  : "bg-linear-to-r from-emerald-600 to-emerald-500 text-white"
              }
              isLoading={toggleTrading.isPending}
              onPress={handleToggleConfirm}
            >
              {tradingEnabled ? "Disable" : "Enable"} Trading
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </motion.div>
  );
}
