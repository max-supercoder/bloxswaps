"use client";

import { Button, Card, Input } from "@heroui/react";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, Gift, Sparkles, TrendingUp, X, Zap } from "lucide-react";
import { useCallback, useState } from "react";

interface DevAnimationControlsProps {
  isVisible: boolean;
  onClose: () => void;
  onTriggerProgress: (amount: number) => void;
  onTriggerCheckpoint: (checkpoint: number) => void;
  onTriggerFinale?: () => void;
}

export const DevAnimationControls: React.FC<DevAnimationControlsProps> = ({
  isVisible,
  onClose,
  onTriggerProgress,
  onTriggerCheckpoint,
  onTriggerFinale,
}) => {
  const [customAmount, setCustomAmount] = useState("50");

  const handleTriggerCustomProgress = useCallback(() => {
    const amount = parseInt(customAmount);
    if (!isNaN(amount) && amount > 0) {
      onTriggerProgress(amount);
    }
  }, [customAmount, onTriggerProgress]);

  const quickProgressAmounts = [10, 25, 50, 100, 250];
  const checkpoints = [100, 500, 1000];

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
          exit={{ opacity: 0 }}
          initial={{ opacity: 0 }}
        >
          <motion.div
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            initial={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", duration: 0.3 }}
          >
            <Card className="w-full max-w-md bg-gradient-to-br from-[#1A1D26] to-[#0F121C] border border-yellow-500/30 p-6">
              {/* Header */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-gradient-to-br from-yellow-400/20 to-amber-600/20">
                    <Zap className="w-5 h-5 text-yellow-400" />
                  </div>
                  <div>
                    <h2 className="text-white font-bold text-lg">Dev Animation Controls</h2>
                    <p className="text-gray-400 text-xs">Test progress and checkpoint animations</p>
                  </div>
                </div>
                <Button
                  isIconOnly
                  className="text-gray-400 hover:text-white"
                  variant="ghost"
                  onPress={onClose}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {/* Progress Animations */}
              <div className="mb-6">
                <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-yellow-400" />
                  Progress Gain Animations
                </h3>

                {/* Quick amounts */}
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {quickProgressAmounts.map((amount) => (
                    <Button
                      key={amount}
                      className="border-yellow-500/30 text-yellow-400 hover:bg-yellow-400/10"
                      size="sm"
                      variant="bordered"
                      onPress={() => onTriggerProgress(amount)}
                    >
                      +{amount}
                    </Button>
                  ))}
                </div>

                {/* Custom amount */}
                <div className="flex gap-2">
                  <Input
                    classNames={{
                      input: "text-white",
                      inputWrapper: "border-yellow-500/30 bg-black/20",
                    }}
                    placeholder="Custom amount"
                    size="sm"
                    type="number"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                  />
                  <Button
                    className="bg-gradient-to-r from-yellow-400 to-amber-500 text-black font-semibold"
                    size="sm"
                    onPress={handleTriggerCustomProgress}
                  >
                    Trigger
                  </Button>
                </div>
              </div>

              {/* Checkpoint Animations */}
              <div>
                <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
                  <Crown className="w-4 h-4 text-yellow-400" />
                  Checkpoint Celebrations
                </h3>

                <div className="grid grid-cols-1 gap-2">
                  {checkpoints.map((checkpoint, index) => {
                    const icons = [
                      <Gift key="gift" className="w-4 h-4" />,
                      <TrendingUp key="trending" className="w-4 h-4" />,
                      <Crown key="crown" className="w-4 h-4" />,
                    ];
                    const colors = ["text-yellow-400", "text-orange-400", "text-amber-400"];

                    return (
                      <Button
                        key={checkpoint}
                        className={`border-yellow-500/30 ${colors[index]} hover:bg-yellow-400/10 justify-start`}
                        startContent={icons[index]}
                        variant="bordered"
                        onPress={() => onTriggerCheckpoint(checkpoint)}
                      >
                        {checkpoint} Coins Milestone (+{[5, 25, 50][index]} reward)
                      </Button>
                    );
                  })}
                </div>

                {/* Finale Animation */}
                {onTriggerFinale && (
                  <div className="mt-4 pt-4 border-t border-gray-700/30">
                    <Button
                      className="w-full bg-gradient-to-r from-yellow-400 via-amber-500 to-yellow-600 text-black font-bold hover:from-yellow-500 hover:via-amber-600 hover:to-yellow-700"
                      size="lg"
                      startContent={<Sparkles className="w-5 h-5" />}
                      onPress={onTriggerFinale}
                    >
                      🎆 FINALE EXPLOSION 🎆
                    </Button>
                    <p className="text-center text-gray-400 text-xs mt-2">
                      Trigger the ultimate celebration effect!
                    </p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="mt-6 pt-4 border-t border-gray-700/50">
                <p className="text-gray-500 text-xs text-center">
                  💡 Tip: Press{" "}
                  <kbd className="px-1.5 py-0.5 bg-gray-800 rounded text-yellow-400">
                    Ctrl+Shift+A
                  </kbd>{" "}
                  to toggle this panel
                </p>
              </div>
            </Card>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default DevAnimationControls;
