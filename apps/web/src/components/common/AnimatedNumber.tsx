'use client';

import { animate, useMotionValue } from 'framer-motion';
import { useEffect, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  className?: string;
}

export function AnimatedNumber({ value, className }: AnimatedNumberProps) {
  const [displayValue, setDisplayValue] = useState(value.toFixed(2));
  const motionValue = useMotionValue(value);

  useEffect(() => {
    const animation = animate(motionValue, value, {
      duration: 0.5,
      ease: 'easeOut',
      onUpdate: (latest) => {
        setDisplayValue(latest.toFixed(2));
      },
    });

    return animation.stop;
  }, [motionValue, value]);

  return <span className={className}>${displayValue}</span>;
}
