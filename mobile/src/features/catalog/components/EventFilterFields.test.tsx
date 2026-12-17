import DateTimePicker from "@react-native-community/datetimepicker";
import { fireEvent, render } from "@testing-library/react-native";

import { NO_EVENT_FILTERS } from "../eventFilters";
import { EventFilterFields } from "./EventFilterFields";

const mockedPicker = jest.mocked(DateTimePicker);

describe("EventFilterFields", () => {
  beforeEach(() => jest.clearAllMocks());

  it("keeps only one calendar open: opening one closes the other", async () => {
    // The start calendar has a last date and the end one a first date, which
    // tells them apart
    const filters = {
      ...NO_EVENT_FILTERS,
      from: "2099-07-01",
      until: "2099-07-10",
    };
    const screen = await render(
      <EventFilterFields filters={filters} onChange={jest.fn()} />,
    );
    const field = (name: string) =>
      screen.getByRole("button", { name: new RegExp(`^${name}:`) });

    await fireEvent.press(field("Start date"));
    expect(mockedPicker.mock.lastCall?.[0].maximumDate).toBeDefined();

    mockedPicker.mockClear();
    await fireEvent.press(field("End date"));
    const calls = mockedPicker.mock.calls.map(([props]) => props);
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((props) => props.minimumDate !== undefined)).toBe(true);
    expect(calls.every((props) => props.maximumDate === undefined)).toBe(true);

    mockedPicker.mockClear();
    await fireEvent.press(field("End date"));
    expect(mockedPicker).not.toHaveBeenCalled();
  });

  it("shows the error when the end date is before the start date", async () => {
    const screen = await render(
      <EventFilterFields
        filters={{
          ...NO_EVENT_FILTERS,
          from: "2099-07-10",
          until: "2099-07-01",
        }}
        onChange={jest.fn()}
      />,
    );

    expect(
      screen.getByText("End date must be on or after start date."),
    ).toBeTruthy();
  });
});
