"use client";

import { motion } from "framer-motion";

interface HeartIconProps {
  filled?: boolean;
  size?: number;
  className?: string;
}

export default function HeartIcon({
  filled = false,
  size = 14,
  className = "",
}: HeartIconProps) {
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      animate={{ scale: filled ? [1, 1.3, 1] : 1 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      <path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572" />
    </motion.svg>
  );
}
