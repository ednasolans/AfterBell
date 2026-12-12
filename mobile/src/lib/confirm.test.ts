import { Alert, type AlertButton, Platform } from "react-native";

import { confirmAction } from "./confirm";

const OPTIONS = {
  title: "Send request",
  message: "Send the request of Anna for Swimming?",
  confirmLabel: "Send",
  cancelLabel: "Cancel",
};

function pressAlertButton(text: string) {
  const buttons = jest.mocked(Alert.alert).mock.calls[0][2] as AlertButton[];
  buttons.find((button) => button.text === text)?.onPress?.();
}

describe("confirmAction", () => {
  const os = Platform.OS;

  beforeEach(() => {
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    Platform.OS = os;
  });

  it("asks with a dialog and resolves true when confirmed", async () => {
    const answer = confirmAction(OPTIONS);
    expect(Alert.alert).toHaveBeenCalledWith(
      "Send request",
      "Send the request of Anna for Swimming?",
      [
        expect.objectContaining({ text: "Cancel", style: "cancel" }),
        expect.objectContaining({ text: "Send" }),
      ],
      expect.objectContaining({ cancelable: true }),
    );

    pressAlertButton("Send");
    await expect(answer).resolves.toBe(true);
  });

  it("resolves false when cancelled", async () => {
    const answer = confirmAction(OPTIONS);
    pressAlertButton("Cancel");
    await expect(answer).resolves.toBe(false);
  });

  it("resolves false when the dialog is dismissed", async () => {
    const answer = confirmAction(OPTIONS);
    const options = jest.mocked(Alert.alert).mock.calls[0][3];
    options?.onDismiss?.();
    await expect(answer).resolves.toBe(false);
  });

  it("uses the browser dialog on the web", async () => {
    Platform.OS = "web";
    const confirm = jest.fn().mockReturnValue(true);
    globalThis.confirm = confirm;

    await expect(confirmAction(OPTIONS)).resolves.toBe(true);
    expect(confirm).toHaveBeenCalledWith(
      "Send request\n\nSend the request of Anna for Swimming?",
    );
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});
