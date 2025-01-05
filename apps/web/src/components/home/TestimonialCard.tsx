import { Card } from '@nextui-org/react';
import { Star } from 'lucide-react';

interface TestimonialCardProps {
  name: string;
  rating: number;
  comment: string;
}

export const TestimonialCard = ({ name, rating, comment }: TestimonialCardProps) => (
  <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20">
    <div className="flex items-center gap-2 mb-3">
      {Array.from({ length: rating }).map((_, i) => (
        <Star key={i} className="w-4 h-4 text-[#EA384D] fill-[#EA384D]" />
      ))}
    </div>
    <p className="text-zinc-400 text-sm mb-4">{comment}</p>
    <p className="text-white font-semibold">{name}</p>
  </Card>
);
