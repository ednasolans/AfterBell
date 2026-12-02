import { useTranslation } from "react-i18next";
import { ComingSoonView } from "@/components/ComingSoonView";

export default function MarketplaceScreen() {
  const { t } = useTranslation();
  return <ComingSoonView title={t("marketplace")} />;
}
