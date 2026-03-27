import { Button, InputGroup, Modal } from "@heroui/react";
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
        <Modal.Container placement="center">
          <Modal.Dialog className="relative my-auto flex h-[20.3125rem] w-full items-center justify-center overflow-visible rounded-t-md rounded-b-none border border-dark/50 bg-dark sm:rounded-b-md lg:max-w-[40.625rem]">
            <Modal.CloseTrigger className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl font-bold text-white transition-colors hover:bg-white/5" />
            <Modal.Body className="flex h-full w-full flex-col items-center justify-center gap-6 px-6 py-4 lg:w-[60%]">
              <AnimatedImage
                alt="batwing"
                className="absolute h-full w-full rotate-[75deg] drop-shadow-[0_0_15px_rgba(234,56,77,0.5)]"
                containerClassName="h-52 w-52 hidden lg:block !absolute -top-10 -left-[50px]"
                src={Batwing.src}
              />
              <AnimatedImage
                alt="corrupt"
                className="absolute h-full w-full rotate-[90deg] drop-shadow-[0_0_15px_rgba(255,215,0,0.2)]"
                containerClassName="h-64 w-64 hidden lg:block !absolute -bottom-20 -right-[100px]"
                src={Corrupt.src}
              />
              <div className="flex w-full flex-col items-center justify-start gap-4">
                <h1 className="inline-flex items-center justify-center bg-btn-grad bg-clip-text text-3xl font-bold uppercase text-transparent">
                  <SparkleIcon className="mr-1 h-5 w-5 text-[#EA384D]" />
                  {t("TITLE")}
                </h1>
                <p className="text-center text-sm font-medium text-gray-400">
                  {t("DESCRIPTION")}
                </p>
              </div>
              <div className="flex w-full flex-col items-center justify-start gap-6">
                <InputGroup className="w-full rounded-md bg-white/5 px-1 shadow-sm shadow-black/50">
                  <InputGroup.Input
                    className="h-12 border-none bg-black/50 text-center text-white placeholder:text-white/50"
                    placeholder={t("INPUT_PLACEHOLDER")}
                    value={code}
                    onChange={(e) => onCodeChange(e.target.value)}
                  />
                </InputGroup>
                <Button
                  className="h-10 w-full rounded-md border border-[#EA384D]/20 bg-btn-grad text-sm font-medium text-white"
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
