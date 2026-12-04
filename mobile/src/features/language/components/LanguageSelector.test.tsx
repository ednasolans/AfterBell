import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { AppLanguage } from "@/lib/i18n/AppLanguage";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { saveLanguage } from "../api/saveLanguage";
import { LanguageSelector } from "./LanguageSelector";

jest.mock("../api/saveLanguage", () => ({ saveLanguage: jest.fn() }));

const mockSaveLanguage = jest.mocked(saveLanguage);

function TranslatedTitle() {
  const { t } = useTranslation();
  return <Text>{t("familyProfiles")}</Text>;
}

function Profile({ preference }: Readonly<{ preference?: unknown }>) {
  return (
    <AppLanguage preference={preference}>
      <TranslatedTitle />
      <LanguageSelector />
    </AppLanguage>
  );
}

function renderProfile(preference?: unknown) {
  return render(<Profile preference={preference} />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
}

describe("LanguageSelector", () => {
  beforeEach(() => {
    mockSaveLanguage.mockReset();
  });

  it("updates mounted interface text when the authenticated profile changes", async () => {
    mockSaveLanguage.mockResolvedValueOnce(undefined);
    const { rerender } = await renderProfile();
    expect(screen.getByText("Family profiles")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: "Català" }));
    await waitFor(() =>
      expect(mockSaveLanguage).toHaveBeenCalledWith("ca", expect.anything()),
    );

    // Supabase publishes the updated profile through the auth session.
    await rerender(<Profile preference="ca" />);

    expect(screen.getByText("Perfils familiars")).toBeOnTheScreen();
    expect(
      screen.getByRole("radio", { name: "Català", checked: true }),
    ).toBeOnTheScreen();
  });

  it("restores the saved preference on mount and falls back on sign-out", async () => {
    const { rerender } = await renderProfile("es");
    expect(screen.getByText("Perfiles familiares")).toBeOnTheScreen();

    await rerender(<Profile />);

    expect(screen.getByText("Family profiles")).toBeOnTheScreen();
    expect(
      screen.getByRole("radio", { name: "English", checked: true }),
    ).toBeOnTheScreen();
  });

  it("disables options while saving and leaves the current language selected on failure", async () => {
    let rejectSave: (reason: Error) => void = () => undefined;
    mockSaveLanguage.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectSave = reject;
        }),
    );
    await renderProfile();
    await fireEvent.press(screen.getByRole("radio", { name: "Español" }));

    expect(
      await screen.findByRole("radio", { name: "Català", disabled: true }),
    ).toBeOnTheScreen();

    await act(async () => rejectSave(new Error("Offline")));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save your language. Try again.",
    );
    expect(
      screen.getByRole("radio", {
        name: "English",
        checked: true,
        disabled: false,
      }),
    ).toBeOnTheScreen();
  });
});
