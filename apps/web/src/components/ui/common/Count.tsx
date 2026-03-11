"use client";

import { useEffect, useState } from "react";
import AnimatedNumber from "./AnimatedNumber";

export default function CountUp({ to }: { to: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(to);
  }, [to]);

  return (
    <AnimatedNumber
      scaleUpOnChange
      value={count}
      decimals={0}
      prefix=""
      suffix="+"
      duration={1}
    />
  );
}
