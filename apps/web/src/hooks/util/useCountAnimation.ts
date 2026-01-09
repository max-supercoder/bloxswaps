import { useMotionValue, useSpring } from 'framer-motion';
import { useEffect, useState } from 'react';

export const useCountAnimation = (endValue: number) => {
  const [currentValue, setCurrentValue] = useState(0);
  const motionValue = useMotionValue(0);
  const springValue = useSpring(motionValue, { damping: 50, stiffness: 100 });

  useEffect(() => {
    motionValue.set(endValue);
    const unsubscribe = springValue.on('change', (latest) => {
      setCurrentValue(Math.round(latest));
    });
    return () => unsubscribe();
  }, [endValue, motionValue, springValue]);

  return currentValue;
};
