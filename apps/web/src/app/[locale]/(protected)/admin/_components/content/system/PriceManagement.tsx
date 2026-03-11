"use client";

import { Button, Card } from "@heroui/react";
import { ArrowCounterClockwiseIcon, SparkleIcon } from "@phosphor-icons/react";
import { useRescrapePrices } from "@web/src/hooks/admin/useAdminMutations";
import { motion } from "framer-motion";

export default function PriceManagement() {
  const rescrapePrices = useRescrapePrices();

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={{ show: { opacity: 1 }, hidden: { opacity: 0 } }}
    >
      <Card className="bg-[#0A0A0B] p-6 border border-[#1A1A1D]/50 shadow-2xl shadow-black/30">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
              <SparkleIcon className="text-[#EA384D]" size={20} />
            </div>
            <div>
              <h3 className="text-white text-lg font-semibold">
                Price Management
              </h3>
              <p className="text-sm text-gray-400">
                Trigger a fresh scrape of item values.
              </p>
            </div>
          </div>

          <div className="bg-[#060607] border border-[#1A1A1D]/40 rounded-md p-5 space-y-3 text-sm text-gray-300">
            <p>
              Launching a rescrape will queue the price scraper to fetch the
              latest item values. This can take several minutes.
            </p>
            <p className="text-xs text-gray-500">
              While the scraper is running, existing prices remain available to
              users.
            </p>
          </div>

          <Button
            className="bg-linear-to-r from-accent to-red-600 h-11 text-white font-medium border border-accent/30 shadow-lg hover:shadow-accent/30 transition-all"
            isLoading={rescrapePrices.isPending}
            radius="sm"
            startContent={
              !rescrapePrices.isPending && (
                <ArrowCounterClockwiseIcon size={18} />
              )
            }
            onPress={() => rescrapePrices.mutate()}
          >
            {!rescrapePrices.isPending && "Rescrape Prices"}
          </Button>
        </div>
      </Card>
    </motion.div>
  );
}
