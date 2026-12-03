import { useTranslation } from "react-i18next";
import { ComingSoonView } from "@/components/ComingSoonView";

export default function ChatScreen() {
  const { t } = useTranslation();
  return <ComingSoonView title={t("chat")} />;
}
