process.env.EXPO_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";

jest.mock("@expo/vector-icons", () => ({
  Ionicons: () => null,
}));

jest.mock("@react-native-community/datetimepicker", () => ({
  __esModule: true,
  default: jest.fn(() => null),
  DateTimePickerAndroid: { open: jest.fn() },
}));

// The range slider is plain JS shipped as ES modules, which Jest does not
// transform. A plain view instead: tests move it with
// fireEvent(screen.getByTestId("price-slider"), "valueChange", [min, max]),
// and its thumbs are rendered so their accessibility can be tested.
jest.mock("@miblanchard/react-native-slider", () => {
  const React = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return {
    Slider: ({
      renderThumbComponent,
      ...props
    }: {
      renderThumbComponent?: (index: number) => unknown;
    }) =>
      React.createElement(
        View,
        { ...props, testID: "price-slider" },
        renderThumbComponent?.(0),
        renderThumbComponent?.(1),
      ),
  };
});

jest.mock("expo-localization", () => ({
  getLocales: () => [{ languageCode: "en" }],
  useLocales: () => [{ languageCode: "en" }],
}));


// The theme provider saves the light/dark choice in AsyncStorage, and every
// themed component imports it: an in-memory store instead of the native one.
// Tests that check the storage still mock it in their own file.
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual(
    "@react-native-async-storage/async-storage/jest/async-storage-mock",
  ),
);
