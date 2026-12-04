import { act, render, screen } from "@testing-library/react-native";

import { ScheduleEditor } from "@/components/ScheduleEditor";
import { toSaveErrorMessage } from "@/features/activities/saveErrors";

import { AppLanguage } from "./AppLanguage";
import { i18n } from "./i18n";

describe("interface language", () => {
  afterEach(async () => {
    await act(() => i18n.changeLanguage("en"));
  });

  it("translates a mounted form and its interpolated accessibility labels", async () => {
    const form = (preference: string) => (
      <AppLanguage preference={preference}>
        <ScheduleEditor
          schedule={[{ day: "monday", startTime: "17:00", endTime: "18:00" }]}
          onChange={jest.fn()}
        />
      </AppLanguage>
    );

    const { rerender } = await render(form("en"));
    expect(screen.getByText("Monday 17:00–18:00")).toBeOnTheScreen();

    await rerender(form("ca"));
    expect(screen.getByText("Dilluns 17:00–18:00")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Elimina Dilluns 17:00–18:00" }),
    ).toBeOnTheScreen();

    await rerender(form("es"));
    expect(screen.getByText("Lunes 17:00–18:00")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Elimina Lunes 17:00–18:00" }),
    ).toBeOnTheScreen();
  });

  it("localizes an existing backend error after a language change", async () => {
    const error = new Error("There are already 12 accepted participants");
    const invalidDates = new Error(
      "The end date cannot be before the start date",
    );

    await i18n.changeLanguage("ca");
    expect(toSaveErrorMessage(error)).toBe(
      "Ja hi ha 12 participants acceptats",
    );

    await i18n.changeLanguage("es");
    expect(toSaveErrorMessage(error)).toBe("Ya hay 12 participantes aceptados");
    expect(toSaveErrorMessage(invalidDates)).toBe(
      "La fecha de finalización no puede ser anterior a la de inicio",
    );
  });
});
