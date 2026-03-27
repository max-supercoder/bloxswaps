"use client";

import { forwardRef, useCallback, useImperativeHandle, useRef } from "react";

interface GearIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  className?: string;
}

interface GearIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

const GearIcon = forwardRef<GearIconHandle, GearIconProps>(
  (
    { size = 24, color = "currentColor", strokeWidth = 2, className = "" },
    ref,
  ) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const isAnimating = useRef(false);

    const start = useCallback(() => {
      if (!svgRef.current || isAnimating.current) return;
      isAnimating.current = true;
      const rotator = svgRef.current.querySelector(
        ".gear-rotator",
      ) as SVGElement | null;
      if (rotator) {
        rotator.style.transition = "transform 0.9s ease-in-out";
        rotator.style.transform = "rotate(360deg)";
      }
    }, []);

    const stop = useCallback(() => {
      if (!svgRef.current) return;
      isAnimating.current = false;
      const rotator = svgRef.current.querySelector(
        ".gear-rotator",
      ) as SVGElement | null;
      if (rotator) {
        rotator.style.transition = "transform 0.2s ease-out";
        rotator.style.transform = "rotate(0deg)";
      }
    }, []);

    useImperativeHandle(ref, () => ({
      startAnimation: start,
      stopAnimation: stop,
    }));

    return (
      <svg
        ref={svgRef}
        aria-hidden="true"
        className={className}
        fill="none"
        height={size}
        stroke={color}
        strokeLinecap="square"
        strokeMiterlimit={10}
        strokeWidth={strokeWidth}
        style={{ overflow: "visible" }}
        viewBox="0 0 32 32"
        width={size}
        xmlns="http://www.w3.org/2000/svg"
        onMouseEnter={start}
        onMouseLeave={stop}
      >
        <g
          className="gear-rotator"
          style={{
            transformOrigin: "50% 50%",
            transformBox: "fill-box",
          }}
        >
          <circle className="gear-center" cx="16" cy="16" r="5" />
          <path
            className="gear-body"
            d="m30,17.5v-3l-3.388-1.355c-.25-.933-.617-1.815-1.089-2.633l1.436-3.351-2.121-2.121-3.351,1.436c-.817-.472-1.7-.838-2.633-1.089l-1.355-3.388h-3l-1.355,3.388c-.933.25-1.815.617-2.633,1.089l-3.351-1.436-2.121,2.121 1.436,3.351c-.472.817-.838,1.7-1.089,2.633l-3.388,1.355v3l3.388,1.355c.25.933.617,1.815,1.089,2.633l-1.436,3.351 2.121,2.121 3.351-1.436c.817.472 1.7.838 2.633,1.089l1.355,3.388h3l1.355-3.388c.933-.25 1.815-.617 2.633-1.089l3.351,1.436 2.121-2.121-1.436-3.351c.472-.817.838-1.7 1.089-2.633l3.388-1.355Z"
          />
        </g>
      </svg>
    );
  },
);

GearIcon.displayName = "GearIcon";
export default GearIcon;
