"use client";

import { Button, cn, Modal, toast } from "@heroui/react";
import { CheckIcon, CopyIcon, UserPlusIcon } from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUpdateAffiliateCode } from "@web/src/hooks/user/useAffiliateQueries";
import { affiliate } from "@web/src/lib/api/affiliate";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import RadialGlow from "../../../_components/common/RadialGlow";

const CODE_PATTERN = /^[a-zA-Z0-9]+$/;

export default function InviteState({
  displayName,
  username,
  avatarUrl,
}: {
  displayName: string;
  username: string;
  avatarUrl?: string;
}) {
  const t = useTranslations("PUBLIC_PROFILE.INVITE");
  const tv = useTranslations("AFFILIATE.REFERRAL_LINK.VALIDATION");
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const openLoginModal = useAuthStore((s) => s.openLoginModal);
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);

  const {
    data: owned,
    isLoading: isLoadingCode,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["affiliate", "ownedCode"],
    queryFn: affiliate.getOwnedCode,
    enabled: isAuthenticated,
    retry: false,
    staleTime: 60_000,
  });

  const { mutate: createCode, isPending: isCreating } =
    useUpdateAffiliateCode();

  const validateCode = (code: string) => {
    if (!code) return tv("EMPTY_ERROR");
    if (code.length > 25) return tv("LENGTH_ERROR");
    if (!CODE_PATTERN.test(code)) return tv("INVALID_CHARS_ERROR");
    return null;
  };

  const handleCreate = () => {
    const code = codeInput.trim();
    const error = validateCode(code);
    if (error) {
      setCodeError(error);
      return;
    }
    createCode(code, {
      onSuccess: (data) => {
        if (data?.code) {
          queryClient.setQueryData(["affiliate", "ownedCode"], data);
        }
        setIsCreateOpen(false);
        setCodeInput("");
        setCodeError(null);
        toast.success(t("CREATE_MODAL.SUCCESS"));
      },
      onError: (err: unknown) => {
        toast.danger(
          err instanceof Error ? err.message : t("CREATE_MODAL.ERROR"),
        );
      },
    });
  };

  const affiliateLink =
    typeof window !== "undefined" && owned?.code
      ? `${window.location.origin}/trade-mm2?ref=${owned.code}`
      : "";

  const handleCopy = () => {
    if (!affiliateLink) return;
    navigator.clipboard.writeText(affiliateLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const name = displayName || username;

  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden px-4">
      <RadialGlow className="absolute top-1/3 left-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 opacity-10" />

      <motion.div
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="relative w-full max-w-md"
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        transition={{ duration: 0.6, type: "spring" }}
      >
        <div className="flex flex-col items-center gap-6 rounded-2xl border border-white/6 bg-linear-to-b from-white/4 to-accent/2 p-10 text-center">
          {avatarUrl ? (
            <Image
              alt={name}
              className="h-20 w-20 rounded-2xl border-2 border-white/10"
              height={80}
              src={avatarUrl}
              width={80}
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
              <UserPlusIcon className="h-8 w-8 text-accent" weight="duotone" />
            </div>
          )}

          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-white">
              {t("TITLE", { name })}
            </h2>
            <p className="mx-auto max-w-xs text-sm leading-relaxed text-foreground/50">
              {t("DESCRIPTION")}
            </p>
          </div>

          {!isAuthenticated && (
            <Button
              className="gap-1.5 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
              onPress={openLoginModal}
            >
              {t("LOGIN_CTA")}
            </Button>
          )}

          {isAuthenticated && isLoadingCode && (
            <div className="h-9 w-full animate-pulse rounded-lg bg-white/4" />
          )}

          {isAuthenticated && affiliateLink && (
            <div className="flex w-full items-center gap-2">
              <div className="min-w-0 flex-1 truncate rounded-lg border border-white/[0.06] bg-dark/60 px-3 py-2 text-left font-mono text-xs text-foreground/70">
                {affiliateLink}
              </div>
              <Button
                aria-label={copied ? t("LINK_COPIED") : t("COPY_LINK")}
                className={cn(
                  "h-9 gap-1.5 rounded-lg bg-transparent px-3 text-xs text-foreground/60 transition-colors hover:bg-white/[0.04] hover:text-foreground",
                  copied && "text-success hover:text-success",
                )}
                size="sm"
                variant="ghost"
                onPress={handleCopy}
              >
                {copied ? (
                  <CheckIcon size={14} weight="bold" />
                ) : (
                  <CopyIcon size={14} />
                )}
                {copied ? t("LINK_COPIED") : t("COPY_LINK")}
              </Button>
            </div>
          )}

          {isAuthenticated && !isLoadingCode && !affiliateLink && isError && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-xs text-foreground/40">{t("LINK_ERROR")}</p>
              <Button
                className="gap-1.5 rounded-lg bg-white/4 px-4 text-xs font-semibold text-foreground/80 transition-colors hover:bg-white/7"
                size="sm"
                onPress={() => refetch()}
              >
                {t("RETRY")}
              </Button>
            </div>
          )}

          {isAuthenticated && !isLoadingCode && !affiliateLink && !isError && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-xs text-foreground/40">{t("NO_CODE")}</p>
              <Button
                className="gap-1.5 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
                onPress={() => setIsCreateOpen(true)}
              >
                {t("CREATE_CTA")}
              </Button>
            </div>
          )}
        </div>
      </motion.div>

      <Modal>
        <Modal.Backdrop
          isOpen={isCreateOpen}
          variant="blur"
          onOpenChange={(open) => {
            if (!open) {
              setIsCreateOpen(false);
              setCodeError(null);
            }
          }}
        >
          <Modal.Container className="max-w-lg" placement="center" size="md">
            <Modal.Dialog className="bg-linear-to-bl from-black to-dark">
              <Modal.CloseTrigger />
              <Modal.Header className="flex-col items-start gap-1 pr-10">
                <Modal.Heading className="text-lg font-semibold text-white">
                  {t("CREATE_MODAL.TITLE")}
                </Modal.Heading>
                <p className="text-sm font-normal text-foreground/50">
                  {t("CREATE_MODAL.DESCRIPTION")}
                </p>
              </Modal.Header>
              <Modal.Body className="gap-2">
                <div
                  className={cn(
                    "flex items-center overflow-hidden rounded-xl border bg-white/2 transition-colors",
                    codeError
                      ? "border-danger/50"
                      : "border-white/6 focus-within:border-accent/60",
                  )}
                >
                  <span className="shrink-0 border-e border-white/6 px-3 py-2.5 font-mono text-xs text-foreground/40">
                    /trade-mm2?ref=
                  </span>
                  <input
                    aria-label={t("CREATE_MODAL.TITLE")}
                    autoComplete="off"
                    className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-sm text-white outline-none placeholder:text-foreground/40"
                    maxLength={25}
                    pattern="[a-zA-Z0-9]+"
                    placeholder={t("CREATE_MODAL.PLACEHOLDER")}
                    spellCheck={false}
                    value={codeInput}
                    onChange={(event) => {
                      setCodeInput(event.target.value);
                      if (codeError) setCodeError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !isCreating) {
                        event.preventDefault();
                        handleCreate();
                      }
                    }}
                  />
                </div>
                <p
                  className={cn(
                    "text-xs",
                    codeError ? "text-danger" : "text-foreground/40",
                  )}
                >
                  {codeError ?? t("CREATE_MODAL.HINT")}
                </p>
              </Modal.Body>
              <Modal.Footer>
                <Button
                  className="border-border text-foreground/80 hover:bg-white/5"
                  variant="secondary"
                  onPress={() => setIsCreateOpen(false)}
                >
                  {t("CREATE_MODAL.CANCEL")}
                </Button>
                <Button
                  className="bg-accent text-white hover:bg-accent/90"
                  isPending={isCreating}
                  onPress={handleCreate}
                >
                  {t("CREATE_MODAL.SUBMIT")}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </div>
  );
}
