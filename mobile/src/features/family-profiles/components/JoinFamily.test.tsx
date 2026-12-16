import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { confirmAction } from "@/lib/confirm";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { acceptFamilyInvitation } from "../api/familyInvitations";
import { JoinFamily } from "./JoinFamily";

jest.mock("../api/familyInvitations", () => ({
  createFamilyInvitation: jest.fn(),
  acceptFamilyInvitation: jest.fn(),
  familyInvitationLink: jest.fn(),
}));
jest.mock("@/lib/confirm", () => ({ confirmAction: jest.fn() }));

const onJoined = jest.fn();
const onCancel = jest.fn();

async function renderJoin() {
  await render(
    <JoinFamily token="abc123" onJoined={onJoined} onCancel={onCancel} />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(confirmAction).mockResolvedValue(true);
});

describe("JoinFamily", () => {
  it("explains what is shared", async () => {
    await renderJoin();

    expect(
      screen.getByRole("header", {
        name: "You have been invited to join a family",
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(
        /Your enrolment requests and chats stay in your account/,
      ),
    ).toBeOnTheScreen();
  });

  it("joins the family after the confirmation", async () => {
    jest.mocked(acceptFamilyInvitation).mockResolvedValue();
    await renderJoin();

    fireEvent.press(screen.getByRole("button", { name: "Join family" }));

    await waitFor(() => expect(onJoined).toHaveBeenCalled());
    expect(confirmAction).toHaveBeenCalledWith({
      title: "Join this family?",
      message: expect.stringContaining(
        "Your family profiles will move to this family",
      ),
      confirmLabel: "Join",
      cancelLabel: "Cancel",
    });
    expect(jest.mocked(acceptFamilyInvitation).mock.calls[0][0]).toBe("abc123");
  });

  it("does nothing when the confirmation is cancelled", async () => {
    jest.mocked(confirmAction).mockResolvedValue(false);
    await renderJoin();

    fireEvent.press(screen.getByRole("button", { name: "Join family" }));

    await waitFor(() => expect(confirmAction).toHaveBeenCalled());
    expect(acceptFamilyInvitation).not.toHaveBeenCalled();
    expect(onJoined).not.toHaveBeenCalled();
  });

  it("shows why the family could not be joined", async () => {
    jest
      .mocked(acceptFamilyInvitation)
      .mockRejectedValue(new Error("This invitation has already been used"));
    await renderJoin();

    fireEvent.press(screen.getByRole("button", { name: "Join family" }));

    expect(
      await screen.findByText(
        "This invitation has already been used. Ask for a new link.",
      ),
    ).toBeOnTheScreen();
    expect(onJoined).not.toHaveBeenCalled();
  });

  it("goes back without joining", async () => {
    await renderJoin();

    fireEvent.press(screen.getByRole("button", { name: "Not now" }));

    expect(onCancel).toHaveBeenCalled();
    expect(acceptFamilyInvitation).not.toHaveBeenCalled();
  });
});
