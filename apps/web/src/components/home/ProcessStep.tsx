import { Card } from '@nextui-org/react';

interface ProcessStepProps {
  number: number;
  title: string;
  description: string;
}

export const ProcessStep = ({ number, title, description }: ProcessStepProps) => (
  <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20">
    <div className="flex items-start gap-4">
      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-[#EA384D]/20 flex items-center justify-center">
        <span className="text-[#EA384D] font-bold">{number}</span>
      </div>
      <div>
        <h3 className="text-white font-bold mb-2">{title}</h3>
        <p className="text-zinc-400 text-sm">{description}</p>
      </div>
    </div>
  </Card>
);
