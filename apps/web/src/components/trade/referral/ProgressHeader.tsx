import { Card, CardBody } from "@heroui/react";
import { CrownIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { ProgressHeaderProps } from "./types/progress.types";

export const ProgressHeader: React.FC<ProgressHeaderProps> = ({
  title,
  subtitle,
}) => {
  const t = useTranslations("REFERRAL.PROGRESS.HEADER");

  const displayTitle = title || t("DEFAULT_TITLE");
  const displaySubtitle = subtitle || t("DEFAULT_SUBTITLE");

  return (
    <Card className="bg-linear-to-r from-yellow-400/5 to-amber-600/5 border-yellow-500/20">
      <CardBody className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-linear-to-br from-yellow-400/20 to-amber-600/20">
              <CrownIcon className="w-5 h-5 text-yellow-400" />
            </div>
            <div>
              <h3 className="text-white font-bold text-lg">{displayTitle}</h3>
              <p className="text-gray-400 text-xs">{displaySubtitle}</p>
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
};
