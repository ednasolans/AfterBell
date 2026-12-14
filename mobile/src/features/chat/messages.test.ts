import { addMessage } from "./messages";
import { type ChatMessage } from "./types";

function message(id: string, createdAt: string): ChatMessage {
  return {
    id,
    conversationId: "c1",
    senderId: "u1",
    body: id,
    createdAt,
  };
}

const FIRST = message("m1", "2026-12-01T10:00:00Z");
const SECOND = message("m2", "2026-12-01T10:01:00Z");

describe("addMessage", () => {
  it("starts the list when there are no messages yet", () => {
    expect(addMessage(undefined, FIRST)).toEqual([FIRST]);
  });

  it("adds a new message at the end", () => {
    expect(addMessage([FIRST], SECOND)).toEqual([FIRST, SECOND]);
  });

  it("does not add a message that is already there", () => {
    const messages = [FIRST, SECOND];
    expect(addMessage(messages, { ...FIRST })).toBe(messages);
  });

  it("keeps the messages in order when one arrives late", () => {
    expect(addMessage([SECOND], FIRST)).toEqual([FIRST, SECOND]);
  });

  it("orders messages sent at the same time by id", () => {
    const other = message("m0", FIRST.createdAt);
    expect(addMessage([FIRST], other)).toEqual([other, FIRST]);
  });
});
