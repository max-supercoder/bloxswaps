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
          <Modal.Dialog className="relative w-full bg-dark lg:max-w-[40.625rem]">
            <Modal.CloseTrigger />
            <AnimatedImage
              alt="batwing"
              className="absolute h-full w-full rotate-[75deg] drop-shadow-[0_0_15px_rgba(234,56,77,0.5)]"
              containerClassName="h-52 w-52 hidden lg:block !absolute -top-10 -left-[50px] z-0"
              src={Batwing.src}
            />
            <AnimatedImage
              alt="corrupt"
              className="absolute h-full w-full rotate-[90deg] drop-shadow-[0_0_15px_rgba(255,215,0,0.2)]"
              containerClassName="h-64 w-64 hidden lg:block !absolute -bottom-20 -right-[100px] z-0"
              src={Corrupt.src}
            />
            <Modal.Header className="relative z-10 mx-auto w-full max-w-sm items-center pr-10">
              <h1 className="inline-flex items-center justify-center bg-btn-grad bg-clip-text text-3xl font-bold uppercase text-transparent">
                <SparkleIcon className="mr-1 h-5 w-5 text-accent" />
                {t("TITLE")}
              </h1>
              <p className="text-center text-sm font-medium text-gray-400">
                {t("DESCRIPTION")}
              </p>
            </Modal.Header>
            <Modal.Body className="relative z-10 mx-auto flex w-full max-w-sm flex-col items-center gap-6">
              <InputGroup className="w-full rounded-md bg-white/5 px-1 shadow-sm shadow-black/50">
                <InputGroup.Input
                  className="h-12 border-none bg-black/50 text-center text-white placeholder:text-white/50"
                  placeholder={t("INPUT_PLACEHOLDER")}
                  value={code}
                  onChange={(e) => onCodeChange(e.target.value)}
                />
              </InputGroup>
              <Button
                className="h-10 w-full rounded-md border border-accent/20 bg-btn-grad text-sm font-medium text-white"
                onPress={onSubmit}
              >
                {t("CLAIM_BUTTON")}
              </Button>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
