import { fireEvent, render, screen } from "@testing-library/react-native";

import { NO_SEARCH_FILTERS, type SearchFilters } from "@/lib/searchFilters";

import { useStartRegion } from "../hooks/useStartRegion";
import { DEFAULT_REGION, regionAround } from "../region";
import { MapTab } from "./MapTab";

const mockMapProps = jest.fn();

// The map shows the props it gets, and a button to open an activity
jest.mock("./ActivitiesMap", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    ActivitiesMap: (props: {
      onOpen: (id: string) => void;
      filters: SearchFilters;
    }) => {
      mockMapProps(props);
      return (
        <Pressable
          accessibilityRole="button"
          onPress={() => props.onOpen("a1")}
        >
          <Text>Open from the map</Text>
        </Pressable>
      );
    },
  };
});

const mockMusic: SearchFilters = {
  ...NO_SEARCH_FILTERS,
  categories: ["music"],
};

// The panel applies the music category, or closes
jest.mock("@/components/filters/FilterPanel", () => {
  const { Pressable, Text, View } = jest.requireActual("react-native");
  return {
    FilterPanel: ({
      onApply,
      onClose,
    }: {
      onApply: (filters: SearchFilters) => void;
      onClose: () => void;
    }) => (
      <View>
        <Pressable
          accessibilityRole="button"
          onPress={() => onApply(mockMusic)}
        >
          <Text>Apply music</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose}>
          <Text>Close panel</Text>
        </Pressable>
      </View>
    ),
  };
});

jest.mock("../hooks/useStartRegion", () => ({ useStartRegion: jest.fn() }));
const mockUseStartRegion = jest.mocked(useStartRegion);

function mockStart(result: object) {
  mockUseStartRegion.mockReturnValue(
    result as ReturnType<typeof useStartRegion>,
  );
}

function lastMapProps() {
  return mockMapProps.mock.lastCall?.[0];
}

const mockOpen = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockStart({ data: { region: DEFAULT_REGION, located: false } });
});

describe("MapTab", () => {
  it("waits for the location of the phone", async () => {
    mockStart({ data: undefined, isPending: true });
    await render(<MapTab onOpen={mockOpen} />);

    expect(screen.getByLabelText("Loading")).toBeTruthy();
    expect(mockMapProps).not.toHaveBeenCalled();
  });

  it("opens the map around the phone", async () => {
    const region = regionAround({ latitude: 41.61, longitude: 0.62 });
    mockStart({ data: { region, located: true }, isPending: false });
    await render(<MapTab onOpen={mockOpen} />);

    expect(lastMapProps()).toMatchObject({
      initialRegion: region,
      showsUserLocation: true,
      filters: NO_SEARCH_FILTERS,
    });
  });

  it("opens the default region if the location could not be found", async () => {
    mockStart({ data: undefined, isPending: false });
    await render(<MapTab onOpen={mockOpen} />);

    expect(lastMapProps()).toMatchObject({
      initialRegion: DEFAULT_REGION,
      showsUserLocation: false,
    });
  });

  it("opens the detail of an activity of the map", async () => {
    await render(<MapTab onOpen={mockOpen} />);

    await fireEvent.press(screen.getByText("Open from the map"));

    expect(mockOpen).toHaveBeenCalledWith("a1");
  });

  it("filters by the ages of the profile being explored", async () => {
    await render(
      <MapTab onOpen={mockOpen} profileAges={{ ageMin: 6, ageMax: 6 }} />,
    );

    expect(lastMapProps().filters).toEqual({
      ...NO_SEARCH_FILTERS,
      ageMin: 6,
      ageMax: 6,
    });
    expect(
      screen.getByRole("button", { name: "Filters, 1 active" }),
    ).toBeTruthy();
  });

  it("applies the filters chosen in the panel", async () => {
    await render(<MapTab onOpen={mockOpen} />);

    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));
    await fireEvent.press(screen.getByText("Apply music"));

    expect(lastMapProps().filters).toEqual(mockMusic);
    expect(screen.queryByText("Apply music")).toBeNull();
  });

  it("closes the panel without changing the filters", async () => {
    await render(<MapTab onOpen={mockOpen} />);

    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));
    await fireEvent.press(screen.getByText("Close panel"));

    expect(screen.queryByText("Apply music")).toBeNull();
    expect(lastMapProps().filters).toEqual(NO_SEARCH_FILTERS);
  });

  it("removes a filter from its chip", async () => {
    await render(
      <MapTab onOpen={mockOpen} profileAges={{ ageMin: 6, ageMax: 6 }} />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: /^Remove filter/ }),
    );

    expect(lastMapProps().filters).toEqual(NO_SEARCH_FILTERS);
  });
});
