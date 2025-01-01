import { Star, StarHalf, StarIcon } from 'lucide-react';
import React from 'react';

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
            <StarIcon height={14} width={14} key={i} />
          ) : (
            <StarHalf height={14} width={14} key={i} />
          )
        )}
      </div>
      <div className="flex items-center justify-center">
        <p className="text-center text-white/50 text-[11px] font-normal font-rubik">
          {totalReviews} reviews on
        </p>
        <Star height={12} width={12} className="mx-1" />
        <p className="text-center text-white/50 text-[11px] font-normal font-rubik">Trustpilot</p>
      </div>
    </div>
  );
}
