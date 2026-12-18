import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react-native";

import { pickAvatarPhoto } from "../api/pickAvatarPhoto";
import { EMPTY_FAMILY_PROFILE_FORM } from "../types";
import { FamilyAvatarField } from "./FamilyAvatarField";

jest.mock("../api/pickAvatarPhoto");

const mockPickAvatarPhoto = jest.mocked(pickAvatarPhoto);
const PHOTO = "data:image/png;base64,iVBORw0KGgo=";

function Editor({
  allowPhoto = false,
  savedPhoto,
}: {
  allowPhoto?: boolean;
  savedPhoto?: string;
}) {
  const [values, setValues] = useState(EMPTY_FAMILY_PROFILE_FORM);

  return (
    <FamilyAvatarField
      values={values}
      allowPhoto={allowPhoto}
      savedPhoto={savedPhoto}
      onChange={(changes) =>
        setValues((previous) => ({ ...previous, ...changes }))
      }
    />
  );
}

it("lets a new profile choose a role and customize all parts of its avatar", async () => {
  await render(<Editor />);
  expect(screen.getAllByRole("radio")).toHaveLength(34);
  expect(screen.getByRole("radio", { name: "Turquoise", checked: true })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Add a photo" })).toBeNull();

  await fireEvent.press(
    screen.getByRole("button", { name: "Family role: Other" }),
  );
  await fireEvent.press(screen.getByText("Mother"));
  expect(
    screen.getByRole("radio", { name: "Long hair", checked: true }),
  ).toBeTruthy();

  for (const [group, option] of [
    ["Hairstyle", "Braids"],
    ["Hair color", "Blonde"],
    ["Skin tone", "Medium dark"],
    ["Background color", "Green"],
    ["Shirt color", "Blue"],
  ]) {
    const choices = within(screen.getByLabelText(group));
    await fireEvent.press(choices.getByRole("radio", { name: option }));
    expect(
      choices.getByRole("radio", { name: option, checked: true }),
    ).toBeTruthy();
  }
});

it("can add or remove a photo while editing a profile", async () => {
  mockPickAvatarPhoto.mockResolvedValue(PHOTO);
  await render(<Editor allowPhoto />);

  await fireEvent.press(screen.getByRole("button", { name: "Add a photo" }));
  expect(
    await screen.findByRole("button", { name: "Change photo" }),
  ).toBeTruthy();

  await fireEvent.press(screen.getByRole("button", { name: "Remove photo" }));
  expect(screen.getByRole("button", { name: "Add a photo" })).toBeTruthy();
});

it("keeps the existing photo on cancellation or error", async () => {
  mockPickAvatarPhoto
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(new Error("unsupported"));
  await render(<Editor allowPhoto savedPhoto={PHOTO} />);

  await fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
  expect(screen.getByRole("button", { name: "Remove photo" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
  expect(
    await screen.findByText("Choose a smaller JPG, PNG or WebP photo."),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Remove photo" })).toBeTruthy();
});
