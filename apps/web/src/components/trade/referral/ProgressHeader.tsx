import { Card, CardBody } from '@heroui/react';
import { Crown } from 'lucide-react';
import type { ProgressHeaderProps } from './types/progress.types';

export const ProgressHeader: React.FC<ProgressHeaderProps> = ({
  title = 'Creator Code Progress',
  subtitle = 'Track your trading milestones',
}) => {
  return (
    <Card className="bg-gradient-to-r from-yellow-400/5 to-amber-600/5 border-yellow-500/20">
      <CardBody className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-gradient-to-br from-yellow-400/20 to-amber-600/20">
              <Crown className="w-5 h-5 text-yellow-400" />
            </div>
            <div>
              <h3 className="text-white font-bold text-lg">{title}</h3>
              <p className="text-gray-400 text-xs">{subtitle}</p>
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
};
