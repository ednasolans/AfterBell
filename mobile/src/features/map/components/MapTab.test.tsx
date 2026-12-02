import { render, screen } from "@testing-library/react-native";

import { useStartRegion } from "../hooks/useStartRegion";
import { DEFAULT_REGION, regionAround } from "../region";
import { MapTab } from "./MapTab";

jest.mock("./ActivitiesMap", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    ActivitiesMap: (props: object) => <Text>{JSON.stringify(props)}</Text>,
  };
});

jest.mock("../hooks/useStartRegion", () => ({ useStartRegion: jest.fn() }));
const mockUseStartRegion = jest.mocked(useStartRegion);

function mockStart(result: object) {
  mockUseStartRegion.mockReturnValue(
    result as ReturnType<typeof useStartRegion>,
  );
}

describe("MapTab", () => {
  it("waits for the location of the phone", async () => {
    mockStart({ data: undefined, isPending: true });
    await render(<MapTab />);

    expect(screen.getByLabelText("Loading")).toBeTruthy();
  });

  it("opens the map around the phone", async () => {
    const region = regionAround({ latitude: 41.61, longitude: 0.62 });
    mockStart({ data: { region, located: true }, isPending: false });
    await render(<MapTab />);

    expect(
      screen.getByText(
        JSON.stringify({ initialRegion: region, showsUserLocation: true }),
      ),
    ).toBeTruthy();
  });

  it("opens the default region if the location could not be found", async () => {
    mockStart({ data: undefined, isPending: false });
    await render(<MapTab />);

    expect(
      screen.getByText(
        JSON.stringify({
          initialRegion: DEFAULT_REGION,
          showsUserLocation: false,
        }),
      ),
    ).toBeTruthy();
  });
});
