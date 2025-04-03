import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@heroui/react';
import { useTradeStore } from '@web/src/stores/trade';
import { motion } from 'framer-motion';
import { ArrowRight, ExternalLink, RefreshCw } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { SiRoblox } from 'react-icons/si';

interface InventoryRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function InventoryRequestModal({ isOpen, onClose }: InventoryRequestModalProps) {
  const { activeBot } = useTradeStore();

  const botName = useMemo(() => {
    return activeBot?.name || 'BLOXSWAP_BOT';
  }, [activeBot]);

  const botAvatar = useMemo(() => {
    return activeBot?.avatar || '';
  }, [activeBot]);

  const linkCode = useMemo(() => {
    if (!activeBot) return false;
    return `https://www.roblox.com/games/142823291/Murder-Mystery-2?privateServerLinkCode=${activeBot.linkCode}#!/game-instances`;
  }, [activeBot]);

  const handleJoinLobby = useCallback(() => {
    if (linkCode) {
      window.open(linkCode, '_blank');
    }
  }, [linkCode]);

  const handleRefreshPage = useCallback(() => {
    window.location.reload();
  }, []);

  return (
    <Modal
      backdrop="blur"
      classNames={{
        backdrop: 'bg-black/60 backdrop-blur-sm',
        base: 'bg-gradient-to-bl from-black to-dark border border-slate-800 shadow-xl',
        body: 'p-6',
        header: 'border-b border-slate-700',
        footer: 'border-t border-slate-700',
      }}
      isOpen={isOpen}
      placement="center"
      onClose={onClose}
    >
      <ModalContent>
        <ModalHeader className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <SiRoblox className="h-6 w-6 text-[#fa4257]" />
            <span className="text-white font-bold text-lg">Inventory Request</span>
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
                <h3 className="text-white font-semibold mb-2">Step 1: Join the Private Lobby</h3>
                <p className="text-slate-300 text-sm mb-4">
                  Click the button below to join our private Roblox lobby where our bot is waiting.
                </p>
                <Button
                  className="bg-btn-grad border-[#fa4257] border-1 text-white font-semibold"
                  endContent={<ExternalLink size={16} />}
                  onPress={handleJoinLobby}
                >
                  Join Private Lobby
                </Button>
              </div>

              <div className="bg-slate-800/30 p-4 rounded-lg border border-slate-700">
                <h3 className="text-white font-semibold mb-2">Step 2: Send Trade Request</h3>
                <p className="text-slate-300 text-sm mb-2">
                  Once in the lobby, find our bot named{' '}
                  <span className="font-semibold">{botName}</span> and send a trade request.
                </p>
                <p className="text-slate-300 text-sm">
                  The bot will automatically accept your trade request and load your inventory.
                </p>
              </div>

              <div className="bg-slate-800/30 p-4 rounded-lg border border-slate-700">
                <h3 className="text-white font-semibold mb-2">Step 3: Return to Website</h3>
                <p className="text-slate-300 text-sm mb-4">
                  After the trade is initiated, leave the game and return to this website. Your
                  inventory will be automatically loaded.
                </p>
                <Button
                  className="bg-btn-grad border-[#fa4257] border-1 text-white font-semibold"
                  endContent={<RefreshCw size={16} />}
                  onPress={handleRefreshPage}
                >
                  Refresh Page
                </Button>
              </div>
            </div>
          </motion.div>
        </ModalBody>

        <ModalFooter>
          <Button
            fullWidth
            className="bg-btn-grad border-[#fa4257] border-1 text-white font-semibold"
            endContent={<ArrowRight size={16} />}
            onPress={onClose}
          >
            Got it
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
