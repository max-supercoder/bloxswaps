"use client";

import { cn } from "@heroui/theme";
import {
  animate,
  AnimatePresence,
  motion,
  useAnimationControls,
  useMotionValue,
} from "framer-motion";
import { useEffect, useRef, useState } from "react";

interface AnimatedNumberProps {
  value: number;
  className?: string;
  duration?: number;
  decimals?: number;
  prefix?: string | React.ReactNode;
  suffix?: string | React.ReactNode;
  ease?: "easeOut" | "easeIn" | "easeInOut" | "linear";
  formatter?: (value: number) => string;
  scaleUpOnChange?: boolean;
  glowOnChange?: boolean;
  showChangeIndicator?: boolean;
  changeIndicatorDuration?: number;
  indicatorDirection?: "up" | "down";
}

export default function AnimatedNumber({
  value,
  className,
  duration = 0.5,
  decimals = 2,
  scaleUpOnChange = false,
  glowOnChange = false,
  showChangeIndicator = false,
  changeIndicatorDuration = 0.8,
  indicatorDirection = "up",
  prefix = "$",
  suffix = "",
  ease = "easeOut",
  formatter,
}: AnimatedNumberProps) {
  const [displayValue, setDisplayValue] = useState(
    formatter
      ? formatter(value)
      : value.toLocaleString("en-US", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }),
  );
  const motionValue = useMotionValue(value);
  const controls = useAnimationControls();
  const isInitialMount = useRef(true);
  const initialColor = useRef<string | null>(null);

  const [changeInfo, setChangeInfo] = useState<{
    amount: number;
    direction: "increase" | "decrease";
  } | null>(null);

  const spanRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (spanRef.current && !initialColor.current) {
      initialColor.current = window.getComputedStyle(spanRef.current).color || "inherit";
    }
  }, []);

  useEffect(() => {
    const oldValue = motionValue.get();
    const change = value - oldValue;
    const direction = change > 0 ? "increase" : change < 0 ? "decrease" : null;
    let indicatorTimeoutId: NodeJS.Timeout | null = null;

    if (!isInitialMount.current && direction) {
      const targetColor = direction === "increase" ? "rgb(34 197 94)" : "rgb(239 68 68)";
      const targetShadow =
        direction === "increase"
          ? "0 0 10px rgba(34, 197, 94, 1)"
          : "0 0 10px rgba(239, 68, 68, 1)";

      let scaleAnimation = {};
      if (scaleUpOnChange) {
        const changeAbs = Math.abs(change);
        const relativeChange =
          oldValue === 0 ? (changeAbs > 0 ? 1 : 0) : changeAbs / Math.abs(oldValue);
        const scaleIncrease = Math.min(0.3, Math.log1p(relativeChange * 5) * 0.2);
        const targetScale = 1 + scaleIncrease;
        if (targetScale > 1.01) {
          scaleAnimation = { scale: [1, targetScale, 1] };
        }
      }

      let colorAnimation = {};
      if (glowOnChange && initialColor.current) {
        colorAnimation = {
          color: [initialColor.current, targetColor, initialColor.current],
          textShadow: ["none", targetShadow, "none"],
        };
      }
      // } else if (glowOnChange) {
      //   console.warn('[AnimatedNumber] glowOnChange is true, but initialColor is not set.');
      // }

      controls.start({
        ...scaleAnimation,
        ...colorAnimation,
        transition: { duration: duration * 0.8, ease: "easeOut", times: [0, 0.5, 1] },
      });

      if (showChangeIndicator) {
        setChangeInfo({ amount: change, direction });
        indicatorTimeoutId = setTimeout(() => setChangeInfo(null), changeIndicatorDuration * 1000);
      }
    }

    const numberAnimation = animate(motionValue, value, {
      duration,
      ease,
      onUpdate: (latest) => {
        setDisplayValue(
          formatter
            ? formatter(latest)
            : latest.toLocaleString("en-US", {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
              }),
        );
      },
    });

    isInitialMount.current = false;

    return () => {
      numberAnimation.stop();
      if (indicatorTimeoutId) {
        clearTimeout(indicatorTimeoutId);
      }
    };
  }, [
    motionValue,
    value,
    duration,
    decimals,
    formatter,
    ease,
    scaleUpOnChange,
    glowOnChange,
    showChangeIndicator,
    changeIndicatorDuration,
    controls,
  ]);

  const yMovement = indicatorDirection === "up" ? -1 : 1;
  const changeIndicatorVariants = {
    initial: { opacity: 0, y: 0 },
    animate: {
      opacity: 1,
      y: 35 * yMovement,
      transition: { duration: changeIndicatorDuration, ease: "easeOut" },
    },
    exit: {
      opacity: 0,
      y: 50 * yMovement,
      transition: { duration: changeIndicatorDuration * 0.5, ease: "easeIn" },
    },
  };

  const indicatorPositionStyle =
    indicatorDirection === "up"
      ? { top: "-1.6em", textShadow: "0 1px 2px rgba(0,0,0,0.5)" }
      : { bottom: "-1.6em", textShadow: "0 1px 2px rgba(0,0,0,0.5)" };

  return (
    <div className="relative inline-flex items-center" style={{ fontSize: "inherit" }}>
      <motion.span
        ref={spanRef}
        animate={controls}
        className={cn("inline-flex font-medium items-center", className)}
        style={{ color: initialColor.current ?? "inherit" }}
      >
        {prefix}
        {displayValue}
        {suffix}
      </motion.span>

      <AnimatePresence>
        {showChangeIndicator && changeInfo && (
          <motion.span
            animate="animate"
            className={cn(
              "absolute left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 z-[1000]",
              "text-xl font-black z-10",
              changeInfo.direction === "increase"
                ? "text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.7)]"
                : "text-rose-400 drop-shadow-[0_0_8px_rgba(251,113,133,0.7)]",
            )}
            exit="exit"
            initial="initial"
            style={indicatorPositionStyle}
            variants={changeIndicatorVariants}
          >
            {changeInfo.direction === "increase" ? "+" : ""}
            {formatter
              ? formatter(changeInfo.amount)
              : changeInfo.amount.toLocaleString("en-US", {
                  minimumFractionDigits: decimals,
                  maximumFractionDigits: decimals,
                })}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
