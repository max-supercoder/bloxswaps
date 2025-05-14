import { Button, Card } from '@heroui/react';
import { motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: 'spring',
      stiffness: 150,
      damping: 20,
    },
  },
};

interface BotManagementProps {
  tradingEnabled: boolean;
  isLoading: {
    toggleTrading: boolean;
    restartBot: boolean;
  };
  onToggleTrading: () => void;
  onRestartBot: () => void;
}

export default function BotManagement({
  tradingEnabled,
  isLoading,
  onToggleTrading,
  onRestartBot,
}: BotManagementProps) {
  // Format date for display
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  return (
    <motion.div animate="show" className="space-y-6" initial="hidden" variants={containerVariants}>
      <Card className="bg-[#0A0A0B] p-5 border border-[#1A1A1D]/50">
        <div className="mb-6 border-b border-[#1A1A1D]/50 pb-3">
          <h3 className="text-white text-base font-semibold mb-1">System Controls</h3>
          <p className="text-xs text-gray-400">Manage trading bot settings and operations</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div
            className="bg-[#0F0F11] rounded-md p-5 border border-[#1A1A1D]/30 transition-all hover:border-[#1A1A1D]/70 hover:shadow-[0_0_15px_rgba(10,10,11,0.5)]"
            variants={cardVariants}
          >
            <h4 className="text-white text-sm font-medium mb-4">Trading Status</h4>

            <div className="bg-[#060607] rounded-md p-4 mb-5 flex items-center">
              <div
                className={`w-3 h-3 rounded-full ${tradingEnabled ? 'bg-green-500' : 'bg-red-500'}`}
              >
                <div
                  className={`w-3 h-3 rounded-full ${tradingEnabled ? 'bg-green-500' : 'bg-red-500'} animate-ping opacity-75 absolute`}
                />
              </div>
              <span className="text-white text-sm ml-3">
                Trading is currently{' '}
                <span className={tradingEnabled ? 'text-green-400' : 'text-red-400'}>
                  {tradingEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </span>
            </div>

            <Button
              className={
                tradingEnabled
                  ? 'bg-gradient-to-r from-red-600 to-red-800 w-full'
                  : 'bg-gradient-to-r from-green-600 to-green-800 w-full'
              }
              isLoading={isLoading.toggleTrading}
              radius="sm"
              variant="shadow"
              onPress={onToggleTrading}
            >
              {tradingEnabled ? 'Disable Trading' : 'Enable Trading'}
            </Button>
          </motion.div>

          <motion.div
            className="bg-[#0F0F11] rounded-md p-5 border border-[#1A1A1D]/30 transition-all hover:border-[#1A1A1D]/70 hover:shadow-[0_0_15px_rgba(10,10,11,0.5)]"
            variants={cardVariants}
          >
            <h4 className="text-white text-sm font-medium mb-4">Bot Control</h4>

            <div className="bg-[#060607] rounded-md p-4 mb-5">
              <p className="text-sm text-gray-200 mb-1">Restart Trading Bot</p>
              <p className="text-xs text-gray-400 mb-0">
                If the trading bot is not responding or experiencing issues, you can restart it
                here. This will restart all active bot processes.
              </p>
            </div>

            <Button
              className="bg-gradient-to-r from-amber-600 to-amber-800 text-white w-full"
              isLoading={isLoading.restartBot}
              radius="sm"
              startContent={<RefreshCw size={16} />}
              variant="shadow"
              onPress={onRestartBot}
            >
              Restart Bot
            </Button>
          </motion.div>
        </div>
      </Card>
    </motion.div>
  );
}
