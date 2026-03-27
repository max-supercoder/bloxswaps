import { Button, Input, Modal } from "@heroui/react";
import { SparkleIcon } from "@phosphor-icons/react";
import Batwing from "@web/public/images/batwing.png";
import Corrupt from "@web/public/images/knife.png";
import AnimatedImage from "@web/src/components/ui/common/AnimatedImage";
import { useTranslations } from "next-intl";

interface CodeRedemptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  code: string;
  onCodeChange: (value: string) => void;
  onSubmit: () => void;
}

export default function CodeRedemptionModal({
  isOpen,
  onClose,
  code,
  onCodeChange,
  onSubmit,
}: CodeRedemptionModalProps): React.ReactNode {
  const t = useTranslations("REFERRAL.CODE_REDEMPTION");

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
      >
        <Modal.Container size="lg">
          <Modal.Dialog className="relative flex h-[20.3125rem] w-full max-w-md overflow-hidden rounded-[14px] border border-dark/50 bg-dark p-0 shadow-xl">
            <Modal.CloseTrigger className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-[12px] text-white/60 transition-colors hover:bg-white/5 hover:text-white" />
            <Modal.Body className="flex h-full w-full flex-col items-center justify-center gap-6 px-6 py-4 lg:w-[60%]">
              <AnimatedImage
                alt="batwing"
                className="h-full w-full absolute rotate-[75deg] drop-shadow-[0_0_15px_rgba(234,56,77,0.5)]"
                containerClassName="h-52 w-52 hidden lg:block !absolute -top-10 -left-[50px] "
                src={Batwing.src}
              />
              <AnimatedImage
                alt="corrupt"
                className="h-full w-full absolute rotate-[90deg] drop-shadow-[0_0_15px_rgba(255,215,0,0.2)]"
                containerClassName="h-64 w-64 hidden lg:block !absolute -bottom-20 -right-[100px] "
                src={Corrupt.src}
              />
              <div className="w-full flex flex-col items-center justify-start gap-4">
                <h1 className="bg-btn-grad inline-flex items-center justify-center bg-clip-text text-3xl font-bold text-transparent uppercase">
                  <SparkleIcon className="mr-1 h-5 w-5 text-[#EA384D]" />
                  {t("TITLE")}
                </h1>
                <p className="text-gray-400 text-sm font-medium text-center">
                  {t("DESCRIPTION")}
                </p>
              </div>
              <div className="w-full flex flex-col items-center justify-start gap-6">
                <Input
                  className="h-12 w-full rounded-[8px] border border-white/10 bg-white/5 px-3 text-center text-white placeholder:text-white/50 shadow-sm shadow-black/50 focus:border-[#EA384D]/40 focus:ring-1 focus:ring-[#EA384D]/40"
                  placeholder={t("INPUT_PLACEHOLDER")}
                  fullWidth
                  variant="secondary"
                  value={code}
                  onChange={(e) => onCodeChange(e.target.value)}
                />
                <Button
                  className="h-10 w-full rounded-[12px] border border-[#EA384D]/20 bg-btn-grad text-sm font-medium text-white"
                  onPress={onSubmit}
                >
                  {t("CLAIM_BUTTON")}
                </Button>
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
