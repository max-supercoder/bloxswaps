import type { AffiliateCodeResponseDto } from "@bloxswaps/dto";
import { Button, Modal } from "@heroui/react";
import { LockIcon, WarningIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

function FadingDivider() {
  return (
    <span
      aria-hidden
      className="block h-px bg-linear-to-r from-transparent via-white/15 to-transparent"
    />
  );
}

export default function ConfirmCodeModal({
  code,
  isOpen,
  isPending,
  linkPrefix,
  onConfirm,
  onOpenChange,
}: {
  code: AffiliateCodeResponseDto["code"];
  isOpen: boolean;
  isPending: boolean;
  linkPrefix: string;
  onConfirm: () => void;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const t = useTranslations("AFFILIATE.CONFIRMATION_MODAL");

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="blur"
        onOpenChange={onOpenChange}
      >
        <Modal.Container className="max-w-md" placement="center" size="sm">
          <Modal.Dialog className="bg-linear-to-bl from-black to-dark">
            <Modal.CloseTrigger />
            <Modal.Header className="flex-row items-start gap-3 pe-10">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-accent/30 bg-linear-to-br from-accent/20 to-accent/30">
                <LockIcon className="size-5 text-accent" />
              </span>
              <div className="min-w-0 flex-1">
                <Modal.Heading className="font-semibold text-foreground text-lg">
                  {t("TITLE")}
                </Modal.Heading>
                <p className="font-normal text-foreground/60 text-sm">
                  {t("SUBTITLE")}
                </p>
              </div>
            </Modal.Header>

            <Modal.Body className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <p className="text-foreground/60 text-xs uppercase tracking-[0.08em]">
                  {t("REFERRAL_CODE_SECTION")}
                </p>
                <p className="break-all text-foreground/70 text-sm">
                  {linkPrefix}
                  <span className="font-medium text-foreground">{code}</span>
                </p>
              </div>

              <FadingDivider />

              <div className="flex flex-col gap-1.5">
                <p className="flex items-center gap-2 font-medium text-foreground text-sm">
                  <WarningIcon className="size-4 text-accent" />
                  {t("NOTICE_SECTION")}
                </p>
                <p className="text-foreground/70 text-sm leading-relaxed">
                  {t("NOTICE_TEXT")}
                </p>
              </div>
            </Modal.Body>

            <Modal.Footer>
              <Button
                className="text-foreground/80 hover:bg-white/5"
                variant="secondary"
                onPress={() => onOpenChange(false)}
              >
                {t("CANCEL_BUTTON")}
              </Button>
              <Button
                className="bg-btn-grad text-accent-foreground"
                isPending={isPending}
                variant="primary"
                onPress={onConfirm}
              >
                {t("CREATE_BUTTON")}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
