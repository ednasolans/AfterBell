import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";

import { type ProviderProfile } from "../types";
import { DraftPreview } from "./DraftPreview";

const DRAFT: ProviderProfile = {
  headline: "Music lessons in Lleida",
  description: "A music school offering piano and guitar classes.",
  status: "draft",
  generatedAt: "2026-10-24T10:00:00Z",
  approvedAt: null,
  approvedHeadline: null,
  approvedDescription: null,
};

async function renderPreview(approveFailed = false) {
  const onApprove = jest.fn();
  const onEdit = jest.fn();
  await render(
    <DraftPreview
      profile={DRAFT}
      onApprove={onApprove}
      isApproving={false}
      approveFailed={approveFailed}
      onEdit={onEdit}
    />,
  );
  return { onApprove, onEdit };
}

describe("DraftPreview", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, "alert");
  });

  it("shows the texts as families will see them, without inputs", async () => {
    await renderPreview();

    expect(screen.getByText(DRAFT.headline)).toBeTruthy();
    expect(screen.getByText(DRAFT.description)).toBeTruthy();
    expect(screen.queryByLabelText("Headline")).toBeNull();
  });

  it("publishes after one tap and the confirmation", async () => {
    const { onApprove } = await renderPreview();

    await fireEvent.press(
      screen.getByRole("button", { name: "Approve and publish" }),
    );
    expect(onApprove).not.toHaveBeenCalled();

    const buttons = (jest.mocked(Alert.alert).mock.calls[0][2] ??
      []) as AlertButton[];
    await act(async () => {
      await buttons.find((button) => button.text === "Publish")?.onPress?.();
    });

    expect(onApprove).toHaveBeenCalled();
  });

  it("opens the editor", async () => {
    const { onEdit } = await renderPreview();

    await fireEvent.press(screen.getByRole("button", { name: "Edit text" }));

    expect(onEdit).toHaveBeenCalled();
  });

  it("shows when the profile could not be published", async () => {
    await renderPreview(true);

    expect(
      screen.getByText("Your profile could not be published. Please try again."),
    ).toBeTruthy();
  });
});
