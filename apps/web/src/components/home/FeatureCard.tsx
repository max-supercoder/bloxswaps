import { Card } from '@nextui-org/react';
import { LucideIcon } from 'lucide-react';

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

export const FeatureCard = ({ icon: Icon, title, description }: FeatureCardProps) => (
  <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20">
    <Icon className="h-8 w-8 text-[#EA384D] mb-4" />
    <h3 className="text-white font-bold mb-2">{title}</h3>
    <p className="text-zinc-400 text-sm">{description}</p>
  </Card>
);
