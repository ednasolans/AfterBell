import { toInvitationErrorMessage } from "./invitationErrors";

describe("toInvitationErrorMessage", () => {
  it("returns null without an error", () => {
    expect(toInvitationErrorMessage(null)).toBeNull();
  });

  it.each([
    ["Invitation not found", "This invitation link is not valid."],
    [
      "This invitation has already been used",
      "This invitation has already been used. Ask for a new link.",
    ],
    [
      "This invitation has expired",
      "This invitation has expired. Ask for a new link.",
    ],
    ["You are already in this family", "You are already in this family."],
    [
      "You already share a family with another adult",
      "You already share a family with another adult, so you cannot join another family.",
    ],
    [
      "Only family accounts can join a family",
      "Only family accounts can join a family.",
    ],
  ])("translates %s", (message, expected) => {
    expect(toInvitationErrorMessage(new Error(message))).toBe(expected);
  });

  it("shows a general message for any other failure", () => {
    expect(toInvitationErrorMessage(new Error("Network request failed"))).toBe(
      "You could not join the family. Please try again.",
    );
  });
});
