import { useTranslation } from "react-i18next";

import LoadingButton from "@/components/LoadingButton";

type ContactSellerButtonProps = {
  onPress: () => void;
};

// Provisional (#185): the screen only opens the Chat tab. #227 replaces it
// with the button of the chat feature, which opens the conversation with the
// seller of the item
export function ContactSellerButton({
  onPress,
}: Readonly<ContactSellerButtonProps>) {
  const { t } = useTranslation();
  return <LoadingButton label={t("contactTheSeller")} onPress={onPress} />;
}
