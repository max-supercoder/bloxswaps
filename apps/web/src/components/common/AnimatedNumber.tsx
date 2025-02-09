'use client';

import { animate, useMotionValue } from 'framer-motion';
import { useEffect, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  className?: string;
  duration?: number;
  decimals?: number;
  prefix?: string | React.ReactNode;
  suffix?: string | React.ReactNode;
  ease?: 'easeOut' | 'easeIn' | 'easeInOut' | 'linear';
  formatter?: (value: number) => string;
}

export function AnimatedNumber({
  value,
  className,
  duration = 0.5,
  decimals = 2,
  prefix = '$',
  suffix = '',
  ease = 'easeOut',
  formatter,
}: AnimatedNumberProps) {
  const [displayValue, setDisplayValue] = useState(
    formatter ? formatter(value) : value.toFixed(decimals)
  );
  const motionValue = useMotionValue(value);

  useEffect(() => {
    const animation = animate(motionValue, value, {
      duration,
      ease,
      onUpdate: (latest) => {
        setDisplayValue(formatter ? formatter(latest) : latest.toFixed(decimals));
      },
    });

    return animation.stop;
  }, [motionValue, value, duration, decimals, formatter, ease]);

  return (
    <span className={className}>
      {prefix}
      {displayValue}
      {suffix}
    </span>
  );
}
