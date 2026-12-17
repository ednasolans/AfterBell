import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { ACTIVITY } from "@/test-utils/activityFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchActivity } from "../api/fetchActivity";
import { toActivityForm } from "../api/toActivityForm";
import { updateActivity } from "../api/updateActivity";
import { EditActivity } from "./EditActivity";

jest.mock("../api/fetchActivity", () => ({ fetchActivity: jest.fn() }));
jest.mock("../api/updateActivity", () => ({ updateActivity: jest.fn() }));
jest.mock("../api/fetchMyAddresses", () => ({
  fetchMyAddresses: jest.fn().mockResolvedValue([]),
}));
jest.mock("@/lib/categories", () => ({
  fetchCategories: jest.fn().mockResolvedValue([]),
}));
// Publishing notifies the families (#160): never a real request in tests
jest.mock("@/features/notifications/api/notifyNewActivity", () => ({
  notifyNewActivity: () => Promise.resolve(),
}));
jest.mock("../api/changeActivityStatus", () => ({
  changeActivityStatus: jest.fn(),
}));
jest.mock("../api/fetchPublicationIssues", () => ({
  fetchPublicationIssues: jest.fn().mockResolvedValue([]),
}));

async function renderEdit(onSaved = jest.fn()) {
  await render(<EditActivity id="activity-1" onSaved={onSaved} />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("EditActivity", () => {
  it("fills in the form with the saved activity", async () => {
    jest.mocked(fetchActivity).mockResolvedValue(ACTIVITY);
    await renderEdit();

    expect(
      await screen.findByDisplayValue("Swimming for kids"),
    ).toBeOnTheScreen();
    expect(fetchActivity).toHaveBeenCalledWith("activity-1");
  });

  it("shows the publication panel above the form", async () => {
    jest.mocked(fetchActivity).mockResolvedValue(ACTIVITY);
    await renderEdit();

    expect(
      await screen.findByRole("header", { name: "Publication" }),
    ).toBeOnTheScreen();
    expect(
      await screen.findByRole("button", { name: "Publish" }),
    ).toBeOnTheScreen();
  });

  it("saves the changes to the same activity", async () => {
    jest.mocked(fetchActivity).mockResolvedValue(ACTIVITY);
    jest.mocked(updateActivity).mockResolvedValue(undefined);
    const onSaved = jest.fn();
    await renderEdit(onSaved);

    await fireEvent.changeText(
      await screen.findByLabelText("Title"),
      "Swimming for teens",
    );
    await fireEvent.press(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(updateActivity).toHaveBeenCalledWith(
      {
        id: "activity-1",
        form: { ...toActivityForm(ACTIVITY), title: "Swimming for teens" },
        previousPhotoPath: null,
      },
      expect.anything(),
    );
  });

  it("loads saved pairs and requires one when editing a published language activity", async () => {
    jest.mocked(fetchActivity).mockResolvedValue({
      ...ACTIVITY,
      category: "language",
      status: "published",
      isTutor: true,
      languages: [{ language: "English", level: "B1" }],
    });
    jest.mocked(updateActivity).mockResolvedValue(undefined);
    await renderEdit();

    expect(await screen.findByDisplayValue("English")).toBeOnTheScreen();
    expect(screen.getByLabelText("Private tutoring").props.value).toBe(true);
    await fireEvent.press(
      screen.getByRole("button", { name: "Remove language 1" }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Add at least one language and level.",
    );
    expect(updateActivity).not.toHaveBeenCalled();
  });

  it("shows an error when the activity cannot be loaded and tries again", async () => {
    jest
      .mocked(fetchActivity)
      .mockRejectedValueOnce(new Error("Not found"))
      .mockResolvedValueOnce(ACTIVITY);
    await renderEdit();

    expect(
      await screen.findByText("The activity could not be loaded."),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByDisplayValue("Swimming for kids"),
    ).toBeOnTheScreen();
  });

  it("blocks publishing after a change until it is saved", async () => {
    jest.mocked(fetchActivity).mockResolvedValue(ACTIVITY);
    await renderEdit();

    expect(
      await screen.findByRole("button", { name: "Publish" }),
    ).toBeEnabled();
    await fireEvent.changeText(
      await screen.findByLabelText("Title"),
      "Swimming for teens",
    );

    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
    expect(
      screen.getByText("Save your changes before publishing."),
    ).toBeOnTheScreen();
  });
});
