import { Badge, Card, CardBody } from '@heroui/react';
import type { ProgressSummaryProps } from './types/progress.types';

export const ProgressSummary: React.FC<ProgressSummaryProps> = ({ totalRewardsEarned }) => {
  if (totalRewardsEarned === 0) {
    return null;
  }

  return (
    <Card className="bg-gradient-to-r from-yellow-400/10 to-amber-600/10 border-yellow-500/20">
      <CardBody className="p-3">
        <div className="flex items-center justify-between">
          <span className="text-white text-sm font-medium">Total Rewards Earned</span>
          <Badge className="bg-yellow-400 text-black font-bold" size="lg" variant="solid">
            {totalRewardsEarned} coins
          </Badge>
        </div>
      </CardBody>
    </Card>
  );
};
