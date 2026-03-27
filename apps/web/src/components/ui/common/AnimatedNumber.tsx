"use client";

import { cn } from "@heroui/react";
import type { CountUp, CountUpOptions } from "countup.js";
import { useEffect, useRef, useState } from "react";

interface AnimatedNumberProps {
  value: number;
  className?: string;
  duration?: number;
  decimals?: number;
  prefix?: string | React.ReactNode;
  suffix?: string | React.ReactNode;
  formatter?: (value: number) => string;
  scaleUpOnChange?: boolean;
  glowOnChange?: boolean;
  showChangeIndicator?: boolean;
  changeIndicatorDuration?: number;
  indicatorDirection?: "up" | "down";
  enableInView?: boolean;
  separator?: string;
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
  formatter,
  separator = ",",
}: AnimatedNumberProps) {
  const countupRef = useRef<HTMLSpanElement>(null);
  const countUpAnim = useRef<CountUp | null>(null);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const isInitialMount = useRef(true);
  const initialColor = useRef<string | null>(null);
  const previousValue = useRef(value);

  const [changeInfo, setChangeInfo] = useState<{
    amount: number;
    direction: "increase" | "decrease";
  } | null>(null);

  // Capture initial color
  useEffect(() => {
    if (countupRef.current && !initialColor.current) {
      initialColor.current =
        window.getComputedStyle(countupRef.current).color || "inherit";
    }
  }, []);

  // Initialize CountUp
  useEffect(() => {
    async function initCountUp() {
      if (!countupRef.current) return;

      const countUpModule = await import("countup.js");

      const options: CountUpOptions = {
        duration,
        decimalPlaces: decimals,
        separator: separator,
        decimal: ".",
        useEasing: true,
        easingFn: (t, b, c, d) => {
          if (t <= 0) return b;
          if (t >= d) return b + c;
          // easeOutExpo
          return c * (-(2 ** ((-10 * t) / d)) + 1) + b;
        },
      };

      // Use custom formatter if provided
      if (formatter) {
        options.formattingFn = formatter;
      }

      countUpAnim.current = new countUpModule.CountUp(
        countupRef.current,
        value,
        options,
      );

      if (!countUpAnim.current.error) {
        countUpAnim.current.start();
      } else {
        console.error(countUpAnim.current.error);
      }
    }

    initCountUp();
  }, [duration, decimals, separator, formatter, value]);

  // Handle value changes with CSS transitions
  useEffect(() => {
    if (!countUpAnim.current || isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    const oldValue = previousValue.current;
    const change = value - oldValue;
    const direction = change > 0 ? "increase" : change < 0 ? "decrease" : null;
    let indicatorTimeoutId: NodeJS.Timeout | null = null;

    if (direction && wrapperRef.current) {
      const el = wrapperRef.current;
      const targetColor =
        direction === "increase" ? "rgb(34 197 94)" : "rgb(239 68 68)";

      if (scaleUpOnChange) {
        const changeAbs = Math.abs(change);
        const relativeChange =
          oldValue === 0
            ? changeAbs > 0
              ? 1
              : 0
            : changeAbs / Math.abs(oldValue);
        const scaleIncrease = Math.min(
          0.3,
          Math.log1p(relativeChange * 5) * 0.2,
        );
        const targetScale = 1 + scaleIncrease;
        if (targetScale > 1.01) {
          el.style.transition = `transform ${duration * 0.4}s ease-out`;
          el.style.transform = `scale(${targetScale})`;
          setTimeout(() => {
            el.style.transform = "scale(1)";
          }, duration * 400);
        }
      }

      if (glowOnChange && initialColor.current) {
        el.style.transition = `color ${duration * 0.4}s ease-out, text-shadow ${duration * 0.4}s ease-out`;
        el.style.color = targetColor;
        el.style.textShadow =
          direction === "increase"
            ? "0 0 10px rgba(34, 197, 94, 1)"
            : "0 0 10px rgba(239, 68, 68, 1)";
        setTimeout(() => {
          el.style.color = initialColor.current ?? "inherit";
          el.style.textShadow = "none";
        }, duration * 400);
      }

      if (showChangeIndicator) {
        setChangeInfo({ amount: change, direction });
        indicatorTimeoutId = setTimeout(
          () => setChangeInfo(null),
          changeIndicatorDuration * 1000,
        );
      }
    }

    // Update the count animation
    countUpAnim.current.update(value);
    previousValue.current = value;

    return () => {
      if (indicatorTimeoutId) {
        clearTimeout(indicatorTimeoutId);
      }
    };
  }, [
    value,
    duration,
    scaleUpOnChange,
    glowOnChange,
    showChangeIndicator,
    changeIndicatorDuration,
  ]);

  const yMovement = indicatorDirection === "up" ? -1 : 1;

  const indicatorPositionStyle =
    indicatorDirection === "up"
      ? { top: "-1.6em", textShadow: "0 1px 2px rgba(0,0,0,0.5)" }
      : { bottom: "-1.6em", textShadow: "0 1px 2px rgba(0,0,0,0.5)" };

  return (
    <div
      className="relative inline-flex items-center"
      style={{ fontSize: "inherit" }}
    >
      <span
        ref={wrapperRef}
        className={cn("inline-flex font-medium items-center", className)}
        style={{
          color: initialColor.current ?? "inherit",
          willChange:
            scaleUpOnChange || glowOnChange
              ? "transform, color, text-shadow"
              : "auto",
        }}
      >
        {prefix}
        <span
          ref={countupRef}
          style={{
            display: "inline-block",
            backfaceVisibility: "hidden",
            WebkitFontSmoothing: "antialiased",
          }}
        >
          0
        </span>
        {suffix}
      </span>

      {showChangeIndicator && changeInfo && (
        <span
          className={cn(
            "absolute left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 z-1000",
            "text-xl font-black z-10",
            "animate-slide-fade-in",
            changeInfo.direction === "increase"
              ? "text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.7)]"
              : "text-rose-400 drop-shadow-[0_0_8px_rgba(251,113,133,0.7)]",
          )}
          style={{
            ...indicatorPositionStyle,
            transform: `translateX(-50%) translateY(${35 * yMovement}px)`,
          }}
        >
          {changeInfo.direction === "increase" ? "+" : ""}
          {formatter
            ? formatter(changeInfo.amount)
            : changeInfo.amount.toLocaleString("en-US", {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
              })}
        </span>
      )}
    </div>
  );
}
