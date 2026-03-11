import { Button, Input, Modal, ModalBody, ModalContent } from "@heroui/react";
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
    <Modal
      classNames={{
        base: "bg-dark border border-dark/50 h-[20.3125rem] max-w-full lg:max-w-[40.625rem] flex justify-center items-center relative overflow-visible m-0 rounded-b-none rounded-t-md sm:rounded-b-md",
        header: "border-b border-dark/50",
        body: "h-full w-full lg:w-[60%] flex flex-col gap-6 items-center justify-center py-4 px-6  ",
        footer: "border-t border-[#EA384D]/20",
        closeButton: "text-white text-2xl font-bold top-4 right-4",
      }}
      isOpen={isOpen}
      shouldBlockScroll={false}
      onClose={onClose}
    >
      <ModalContent>
        <ModalBody>
          <AnimatedImage
            alt="batwing"
            className="h-full w-full absolute drop-shadow-[0_0_15px_rgba(234,56,77,0.5)] rotate-[75deg]"
            containerClassName="h-52 w-52 hidden lg:block !absolute -top-10 -left-[50px] "
            src={Batwing.src}
          />
          <AnimatedImage
            alt="corrupt"
            className="h-full w-full absolute drop-shadow-[0_0_15px_rgba(255,215,0,0.2)] rotate-[90deg]"
            containerClassName="h-64 w-64 hidden lg:block !absolute -bottom-20 -right-[100px] "
            src={Corrupt.src}
          />
          <div className="w-full flex flex-col items-center justify-start gap-4">
            <h1 className="bg-btn-grad bg-clip-text text-transparent text-3xl font-bold uppercase inline-flex items-center justify-center">
              <SparkleIcon className="mr-1 h-5 w-5 text-[#EA384D]" />
              {t("TITLE")}
            </h1>
            <p className="text-gray-400 text-sm font-medium text-center">
              {t("DESCRIPTION")}
            </p>
          </div>
          <div className="w-full flex flex-col items-center justify-start gap-6">
            <Input
              classNames={{
                input: "bg-black/50 border-none text-center",
                inputWrapper:
                  "bg-white/5 shadow-sm shadow-black/50 rounded-md px-1",
                innerWrapper: "border-none",
              }}
              placeholder={t("INPUT_PLACEHOLDER")}
              value={code}
              onChange={(e) => onCodeChange(e.target.value)}
            />
            <Button
              className="bg-btn-grad border border-[#EA384D]/20 text-white text-sm font-medium w-full rounded-md"
              onPress={onSubmit}
            >
              {t("CLAIM_BUTTON")}
            </Button>
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
