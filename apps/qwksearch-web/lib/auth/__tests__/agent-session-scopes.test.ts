import { describe, expect, it } from "vitest";
import { grantAllowsAgentPath } from "../connect-scopes";

describe("grantAllowsAgentPath", () => {
  it("allows unrestricted (cookie / personal key) sessions", () => {
    expect(grantAllowsAgentPath(undefined, "/api/agent/chat")).toBe(true);
  });

  it("requires research for agent chat", () => {
    expect(grantAllowsAgentPath(["profile"], "/api/agent/chat")).toBe(false);
    expect(grantAllowsAgentPath(["profile", "research"], "/api/agent/chat")).toBe(true);
  });

  it("allows chat list with research or chat_history", () => {
    expect(grantAllowsAgentPath(["chat_history"], "/api/agent/chats")).toBe(true);
    expect(grantAllowsAgentPath(["research"], "/api/agent/chats")).toBe(true);
    expect(grantAllowsAgentPath(["profile"], "/api/agent/chats")).toBe(false);
  });
});
