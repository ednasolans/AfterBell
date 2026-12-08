import { act, renderHook, waitFor } from "@testing-library/react-native";
import { Platform } from "react-native";

import {
  getGrantedPushToken,
  registerForPushNotifications,
} from "@/lib/notifications";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import {
  hasPushToken,
  registerPushToken,
  removePushToken,
} from "../api/pushTokens";
import { useNotificationConsent } from "./useNotificationConsent";

jest.mock("@/lib/notifications", () => ({
  getGrantedPushToken: jest.fn(),
  registerForPushNotifications: jest.fn(),
}));
jest.mock("../api/pushTokens", () => ({
  hasPushToken: jest.fn(),
  registerPushToken: jest.fn(),
  removePushToken: jest.fn(),
}));

const TOKEN = "ExponentPushToken[abc]";

function renderConsent() {
  const wrapper = createQueryClientWrapper(createTestQueryClient());
  return renderHook(() => useNotificationConsent(), { wrapper });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getGrantedPushToken).mockResolvedValue(TOKEN);
  jest.mocked(hasPushToken).mockResolvedValue(false);
});

it("is on when the token of this device is saved", async () => {
  jest.mocked(hasPushToken).mockResolvedValue(true);
  const { result } = await renderConsent();

  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.enabled).toBe(true);
  expect(hasPushToken).toHaveBeenCalledWith(TOKEN);
});

it("is off without permission, without reading the database", async () => {
  jest.mocked(getGrantedPushToken).mockResolvedValue(null);
  const { result } = await renderConsent();

  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.enabled).toBe(false);
  expect(hasPushToken).not.toHaveBeenCalled();
});

it("saves the token when the user turns notifications on", async () => {
  jest
    .mocked(registerForPushNotifications)
    .mockResolvedValue({ status: "granted", token: TOKEN });
  const { result } = await renderConsent();
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => {
    result.current.setEnabled(true);
  });

  await waitFor(() => expect(result.current.enabled).toBe(true));
  expect(result.current.result).toBe("enabled");
  expect(registerPushToken).toHaveBeenCalledWith(
    TOKEN,
    Platform.OS === "ios" ? "ios" : "android",
  );
});

it("saves nothing when the user denies the permission", async () => {
  jest
    .mocked(registerForPushNotifications)
    .mockResolvedValue({ status: "denied" });
  const { result } = await renderConsent();
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => {
    result.current.setEnabled(true);
  });

  await waitFor(() => expect(result.current.result).toBe("denied"));
  expect(result.current.enabled).toBe(false);
  expect(registerPushToken).not.toHaveBeenCalled();
});

it("deletes the token when the user turns notifications off", async () => {
  jest.mocked(hasPushToken).mockResolvedValue(true);
  const { result } = await renderConsent();
  await waitFor(() => expect(result.current.enabled).toBe(true));

  await act(async () => {
    result.current.setEnabled(false);
  });

  await waitFor(() => expect(result.current.enabled).toBe(false));
  expect(removePushToken).toHaveBeenCalledWith(TOKEN);
});

it("shows the error when the token cannot be saved", async () => {
  jest
    .mocked(registerForPushNotifications)
    .mockResolvedValue({ status: "granted", token: TOKEN });
  jest.mocked(registerPushToken).mockRejectedValue(new Error("boom"));
  const { result } = await renderConsent();
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => {
    result.current.setEnabled(true);
  });

  await waitFor(() => expect(result.current.error?.message).toBe("boom"));
  expect(result.current.enabled).toBe(false);
});