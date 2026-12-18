import { fireEvent, render, screen } from "@testing-library/react-native";
import { Share } from "react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { createFamilyInvitation } from "../api/familyInvitations";
import { InviteToFamilyCard } from "./InviteToFamilyCard";

jest.mock("../api/familyInvitations", () => ({
  createFamilyInvitation: jest.fn(),
  acceptFamilyInvitation: jest.fn(),
  familyInvitationLink: (token: string) =>
    `http://localhost:54321/functions/v1/join-family?token=${token}`,
}));

async function renderCard() {
  await render(<InviteToFamilyCard />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Share, "share").mockResolvedValue({
    action: "sharedAction",
    activityType: undefined,
  });
});

describe("InviteToFamilyCard", () => {
  it("explains the invitation", async () => {
    await renderCard();

    expect(
      screen.getByRole("header", { name: "Invite to your family" }),
    ).toBeOnTheScreen();
    expect(screen.getByText(/expires in 7 days/)).toBeOnTheScreen();
  });

  it("creates a link and opens the share menu", async () => {
    jest.mocked(createFamilyInvitation).mockResolvedValue("abc123");
    await renderCard();

    fireEvent.press(
      screen.getByRole("button", { name: "Share invitation link" }),
    );

    await screen.findByRole("button", { name: "Share invitation link" });
    expect(Share.share).toHaveBeenCalledWith({
      message:
        "Join my family on AfterBell: http://localhost:54321/functions/v1/join-family?token=abc123",
    });
  });

  it("says so when the invitation cannot be created", async () => {
    jest.mocked(createFamilyInvitation).mockRejectedValue(new Error("boom"));
    await renderCard();

    fireEvent.press(
      screen.getByRole("button", { name: "Share invitation link" }),
    );

    expect(
      await screen.findByText(
        "The invitation could not be created. Please try again.",
      ),
    ).toBeOnTheScreen();
    expect(Share.share).not.toHaveBeenCalled();
  });
});
