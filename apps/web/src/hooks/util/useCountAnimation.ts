import { useEffect, useRef, useState } from "react";

export const useCountAnimation = (endValue: number) => {
  const [currentValue, setCurrentValue] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const currentValueRef = useRef(0);

  useEffect(() => {
    currentValueRef.current = currentValue;
  });

  useEffect(() => {
    const startValue = currentValueRef.current;
    startTimeRef.current = null;

    const duration = 600; // ms

    const step = (timestamp: number) => {
      if (startTimeRef.current === null) {
        startTimeRef.current = timestamp;
      }

      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);
      // easeOutExpo
      const eased = progress === 1 ? 1 : 1 - 2 ** (-10 * progress);
      const value = Math.round(startValue + (endValue - startValue) * eased);

      setCurrentValue(value);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [endValue]);

  return currentValue;
};
