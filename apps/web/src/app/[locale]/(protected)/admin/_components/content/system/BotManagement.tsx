'use client';

import { Button, Card } from '@heroui/react';
import { ArrowsClockwiseIcon } from '@phosphor-icons/react';
import { motion } from 'framer-motion';

export default function BotManagement() {
  return (
    <motion.div animate="show" className="space-y-6">
      <Card className="bg-[#0A0A0B] p-5 border border-[#1A1A1D]/50">
        <div className="mb-6 border-b border-[#1A1A1D]/50 pb-3">
          <h3 className="text-white text-base font-semibold mb-1">System Controls</h3>
          <p className="text-xs text-gray-400">Manage trading bot settings and operations</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div className="bg-[#0F0F11] rounded-md p-5 border border-[#1A1A1D]/30 transition-all hover:border-[#1A1A1D]/70 hover:shadow-[0_0_15px_rgba(10,10,11,0.5)]">
            <h4 className="text-white text-sm font-medium mb-4">Trading Status</h4>

            <div className="bg-[#060607] rounded-md p-4 mb-5 flex items-center">
              <div className="w-3 h-3 rounded-full bg-gray-500" />
              <span className="text-white text-sm ml-3">Feature coming soon</span>
            </div>

            <Button
              className="bg-linear-to-r from-gray-600 to-gray-800 w-full"
              isDisabled
              radius="sm"
              variant="shadow"
            >
              Toggle Trading
            </Button>
          </motion.div>

          <motion.div className="bg-[#0F0F11] rounded-md p-5 border border-[#1A1A1D]/30 transition-all hover:border-[#1A1A1D]/70 hover:shadow-[0_0_15px_rgba(10,10,11,0.5)]">
            <h4 className="text-white text-sm font-medium mb-4">Bot Control</h4>

            <div className="bg-[#060607] rounded-md p-4 mb-5">
              <p className="text-sm text-gray-200 mb-1">Restart Trading Bot</p>
              <p className="text-xs text-gray-400 mb-0">Feature coming soon</p>
            </div>

            <Button
              className="bg-linear-to-r from-gray-600 to-gray-800 text-white w-full"
              isDisabled
              radius="sm"
              startContent={<ArrowsClockwiseIcon size={16} />}
              variant="shadow"
            >
              Restart Bot
            </Button>
          </motion.div>
        </div>
      </Card>
    </motion.div>
  );
}
