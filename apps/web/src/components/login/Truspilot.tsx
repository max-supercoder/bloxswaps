import { Star, StarHalf, StarIcon } from 'lucide-react';

interface ITrustPilot {
  level: string;
  stars: number;
  totalReviews: number;
}

export default function Trustpilot({ level, stars, totalReviews }: ITrustPilot) {
  return (
    <div className="flex flex-col items-center justify-center">
      <div className="flex items-center gap-1 justify-center">
        <p className="text-center text-white text-sm font-normal font-Rubik">{level} </p>
        {[1, 5].map((i) =>
          i < stars + 1 ? (
            <StarIcon key={i} height={14} width={14} />
          ) : (
            <StarHalf key={i} height={14} width={14} />
          )
        )}
      </div>
      <div className="flex items-center justify-center">
        <p className="text-center text-white/50 text-[11px] font-normal font-rubik">
          {totalReviews} reviews on
        </p>
        <Star className="mx-1" height={12} width={12} />
        <p className="text-center text-white/50 text-[11px] font-normal font-rubik">Trustpilot</p>
      </div>
    </div>
  );
}
