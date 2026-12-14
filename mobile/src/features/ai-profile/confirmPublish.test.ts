import { Alert, type AlertButton } from "react-native";

import { confirmPublish } from "./confirmPublish";
import { type ProviderProfile } from "./types";

const DRAFT: ProviderProfile = {
  headline: "Music lessons in Lleida",
  description: "A music school offering piano and guitar classes.",
  status: "draft",
  generatedAt: "2026-10-24T10:00:00Z",
  approvedAt: null,
  approvedHeadline: null,
  approvedDescription: null,
};

function lastButtons() {
  const calls = jest.mocked(Alert.alert).mock.calls;
  return (calls[calls.length - 1][2] ?? []) as AlertButton[];
}

describe("confirmPublish", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, "alert");
  });

  it("asks before publishing the first version", () => {
    confirmPublish(DRAFT, jest.fn());

    expect(Alert.alert).toHaveBeenCalledWith(
      "Publish your profile?",
      "Families will be able to see it.",
      expect.any(Array),
    );
  });

  it("says when the new version replaces the published one", () => {
    confirmPublish({ ...DRAFT, approvedHeadline: "Old" }, jest.fn());

    expect(Alert.alert).toHaveBeenCalledWith(
      "Publish your profile?",
      "Families will see this version instead of the current one.",
      expect.any(Array),
    );
  });

  it("publishes only when the provider confirms", () => {
    const onPublish = jest.fn();
    confirmPublish(DRAFT, onPublish);

    lastButtons()
      .find((button) => button.text === "Cancel")
      ?.onPress?.();
    expect(onPublish).not.toHaveBeenCalled();

    lastButtons()
      .find((button) => button.text === "Publish")
      ?.onPress?.();
    expect(onPublish).toHaveBeenCalled();
  });
});
