/**
 * @fileoverview Unit tests for chat history string formatting.
 */
import { describe, expect, it } from "vitest";
import { formatChatHistoryAsString } from "../src/utils/chat-helpers";

describe("formatChatHistoryAsString", () => {
  it("labels assistant and user turns", () => {
    expect(
      formatChatHistoryAsString([
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hello" },
        { type: "ai", content: "Again" },
        { content: null },
      ]),
    ).toBe("User: Hi\nAI: Hello\nAI: Again\nUser: ");
  });

  it("returns an empty string for an empty history", () => {
    expect(formatChatHistoryAsString([])).toBe("");
  });
});
