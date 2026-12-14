import {
  MESSAGE_MAX_LENGTH,
  prepareMessage,
  validateMessage,
} from "./validation";

describe("prepareMessage", () => {
  it("removes the spaces around the text", () => {
    expect(prepareMessage("  Hello there \n")).toBe("Hello there");
  });
});

describe("validateMessage", () => {
  it("accepts a normal message", () => {
    expect(validateMessage("Hello")).toBeNull();
  });

  it("rejects an empty message or one with only spaces", () => {
    expect(validateMessage("")).toBe("Write a message");
    expect(validateMessage("   ")).toBe("Write a message");
  });

  it("accepts a message of the maximum length", () => {
    expect(validateMessage("a".repeat(MESSAGE_MAX_LENGTH))).toBeNull();
  });

  it("rejects a longer message", () => {
    expect(validateMessage("a".repeat(MESSAGE_MAX_LENGTH + 1))).toBe(
      "A message can have at most 2000 characters",
    );
  });

  it("does not count the spaces around the text", () => {
    expect(validateMessage(` ${"a".repeat(MESSAGE_MAX_LENGTH)} `)).toBeNull();
  });
});
