"use client";
import Clarity from "@microsoft/clarity";
import { env } from "@web/env.mjs";
import { useEffect } from "react";

export default function MicrosoftClarity() {
  useEffect(() => {
    if (typeof window !== "undefined" && env.NEXT_PUBLIC_CLARITY_PROJECT_ID) {
      Clarity.init(env.NEXT_PUBLIC_CLARITY_PROJECT_ID);
    }
  }, []);

  return null;
}
