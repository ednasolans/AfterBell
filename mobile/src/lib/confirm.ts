import { Alert, Platform } from "react-native";

export type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
};

// Asks the user to confirm an action: true when they confirm. On the web
// Alert.alert ignores its buttons, so the browser's confirm dialog is used.
export function confirmAction({
  title,
  message,
  confirmLabel,
  cancelLabel,
}: ConfirmOptions): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(globalThis.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelLabel, style: "cancel", onPress: () => resolve(false) },
        { text: confirmLabel, onPress: () => resolve(true) },
      ],
      // Android: tapping outside the dialog closes it, which cancels
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
