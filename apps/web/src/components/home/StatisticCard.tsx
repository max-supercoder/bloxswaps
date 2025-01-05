import { Card } from '@nextui-org/react';
import { useCountAnimation } from '@web/src/hooks/useCountAnimation';
import { motion } from 'framer-motion';

interface StatisticCardProps {
  value: number | string;
  label: string;
  delay?: number;
  icon: React.ElementType;
}

export const StatisticCard = ({ value, label, delay = 0, icon: Icon }: StatisticCardProps) => {
  const animatedCount = useCountAnimation(typeof value === 'number' ? value : 0);
  const displayValue = typeof value === 'number' ? animatedCount.toLocaleString() : value;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      transition={{ delay }}
      viewport={{ once: true }}
      whileInView={{ opacity: 1, y: 0 }}
    >
      <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20 hover:border-[#EA384D]/40 transition-all duration-300">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="p-3 rounded-full bg-[#EA384D]/10">
            <Icon className="w-6 h-6 text-[#EA384D]" />
          </div>
          <div>
            <div className="text-3xl font-bold text-white mb-2">
              <motion.span className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent">
                {displayValue}
              </motion.span>
            </div>
            <div className="text-sm text-zinc-400">{label}</div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
};
