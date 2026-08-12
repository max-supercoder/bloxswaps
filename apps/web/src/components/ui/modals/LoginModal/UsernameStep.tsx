"use client";

import { InputGroup, Label, TextField } from "@heroui/react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { SiRoblox } from "react-icons/si";
import { EnterHint } from "./Hints";

export default function UsernameStep({
  onChange,
  onSubmit,
  username,
}: {
  onChange: (username: string) => void;
  onSubmit: () => void;
  username: string;
}) {
  const t = useTranslations("LOGIN_MODAL");

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-6"
      initial={{ opacity: 0, y: 10 }}
    >
      <span className="text-sm text-white/80">{t("ENTER_USERNAME")}</span>

      <div className="flex flex-col gap-2">
        <TextField className="flex flex-col gap-2">
          <Label className="text-sm font-medium text-white">
            {t("ROBLOX_USERNAME")}
          </Label>
          <InputGroup className="h-12 min-h-12 overflow-hidden rounded-lg border border-border bg-white/5 shadow-none transition-colors focus-within:border-accent focus-within:ring-1 focus-within:ring-accent">
            <InputGroup.Prefix className="pl-3 pr-2 text-white/60">
              <SiRoblox className="h-5 w-5" />
            </InputGroup.Prefix>
            <InputGroup.Input
              autoComplete="off"
              className="h-12 w-full bg-transparent py-3 pr-4 text-white placeholder:text-white/40 outline-none"
              id="roblox-username"
              placeholder={t("USERNAME_PLACEHOLDER")}
              type="text"
              value={username}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                onSubmit();
              }}
            />
          </InputGroup>
        </TextField>
        <EnterHint label={t("PRESS_ENTER_TO_CONTINUE")} />
      </div>
    </motion.div>
  );
}
