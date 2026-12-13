import { toEnrolmentErrorMessage } from "./enrolmentErrors";

describe("toEnrolmentErrorMessage", () => {
  it("returns nothing without an error", () => {
    expect(toEnrolmentErrorMessage(null, "Generic")).toBeNull();
  });

  it("shows the messages written for the family", () => {
    expect(
      toEnrolmentErrorMessage(new Error("This activity is full"), "Generic"),
    ).toBe("This activity is full");
  });

  it("explains that a paid enrolment cannot be cancelled", () => {
    expect(
      toEnrolmentErrorMessage(
        new Error("A paid enrolment cannot be cancelled"),
        "Generic",
      ),
    ).toBe(
      "A paid enrolment cannot be cancelled. Please contact the provider.",
    );
  });

  it("hides any other message", () => {
    expect(
      toEnrolmentErrorMessage(new Error("Network request failed"), "Generic"),
    ).toBe("Generic");
  });
});
