/**
 * @fileoverview Scope parsing / consent intersection for Sign in with QwkSearch.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONNECT_SCOPES,
  formatConnectScopes,
  hasConnectScope,
  parseConnectScopes,
  resolveGrantedScopes,
  scopesNeedApiKey,
} from "../connect-scopes";

describe("parseConnectScopes", () => {
  it("defaults when scope is omitted", () => {
    expect(parseConnectScopes(null)).toEqual([...DEFAULT_CONNECT_SCOPES]);
    expect(parseConnectScopes("")).toEqual([...DEFAULT_CONNECT_SCOPES]);
  });

  it("canonicalizes api_key and always includes profile", () => {
    expect(parseConnectScopes("research api_key")).toEqual([
      "profile",
      "research",
      "credentials:qwksearch",
    ]);
  });

  it("drops unknown tokens", () => {
    expect(parseConnectScopes("profile evil admin")).toEqual(["profile"]);
  });
});

describe("resolveGrantedScopes", () => {
  it("keeps required profile and approved optional scopes", () => {
    const requested = parseConnectScopes("profile plan research credentials:qwksearch");
    expect(resolveGrantedScopes(requested, ["plan", "credentials:qwksearch"])).toEqual([
      "profile",
      "plan",
      "credentials:qwksearch",
    ]);
  });
});

describe("scopesNeedApiKey / hasConnectScope", () => {
  it("requires a key for research or credentials", () => {
    expect(scopesNeedApiKey(["profile"])).toBe(false);
    expect(scopesNeedApiKey(["profile", "research"])).toBe(true);
    expect(scopesNeedApiKey(["profile", "credentials:qwksearch"])).toBe(true);
    expect(hasConnectScope(["api_key"], "credentials:qwksearch")).toBe(true);
    expect(formatConnectScopes(["profile", "plan"])).toBe("profile plan");
  });
});
