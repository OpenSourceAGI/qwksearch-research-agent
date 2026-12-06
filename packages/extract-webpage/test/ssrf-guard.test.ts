/**
 * SSRF guard tests for extract-webpage.
 * Adapted from the AploSec PoC (Zachariah Mithani) — local only; no production targets.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import http from "node:http";
import {
  assertPublicHttpUrl,
  isPrivateOrReservedIp,
  isPrivateOrReservedIpv4,
  isPrivateOrReservedIpv6,
  setDnsLookupForTests,
  SsrfBlockedError,
} from "../src/utils/ssrf-guard";

const grab = (await import("../src/utils/grab")).default;
const { scrapeURL } = await import("../src/url-to-content/url-to-html");

function mockDns(address: string, family: 4 | 6 = 4) {
  setDnsLookupForTests(async () => [{ address, family }]);
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  setDnsLookupForTests(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("isPrivateOrReservedIpv4", () => {
  it.each([
    ["127.0.0.1", true],
    ["127.255.255.255", true],
    ["10.0.0.1", true],
    ["10.255.0.1", true],
    ["172.16.0.1", true],
    ["172.31.255.255", true],
    ["172.15.0.1", false],
    ["172.32.0.1", false],
    ["192.168.1.1", true],
    ["192.168.255.255", true],
    ["169.254.169.254", true],
    ["169.254.0.1", true],
    ["8.8.8.8", false],
    ["1.1.1.1", false],
    ["93.184.216.34", false],
  ])("%s → %s", (ip, expected) => {
    expect(isPrivateOrReservedIpv4(ip)).toBe(expected);
  });
});

describe("isPrivateOrReservedIpv6", () => {
  it.each([
    ["::1", true],
    ["::", true],
    ["fe80::1", true],
    ["fc00::1", true],
    ["fd12:3456:789a::1", true],
    ["ff02::1", true],
    ["::ffff:127.0.0.1", true],
    ["::ffff:10.0.0.1", true],
    ["::ffff:192.168.0.1", true],
    ["::ffff:8.8.8.8", false],
    ["2001:4860:4860::8888", false],
  ])("%s → %s", (ip, expected) => {
    expect(isPrivateOrReservedIpv6(ip)).toBe(expected);
  });
});

describe("isPrivateOrReservedIp", () => {
  it("handles bracketed IPv6", () => {
    expect(isPrivateOrReservedIp("[::1]")).toBe(true);
    expect(isPrivateOrReservedIp("[2001:4860:4860::8888]")).toBe(false);
  });
});

describe("assertPublicHttpUrl", () => {
  it("allows public https URLs", async () => {
    mockDns("93.184.216.34");

    await expect(
      assertPublicHttpUrl("https://example.com/path")
    ).resolves.toMatchObject({ hostname: "example.com" });
  });

  it("rejects file: and other schemes", async () => {
    await expect(assertPublicHttpUrl("file:///etc/passwd")).rejects.toThrow(
      /scheme "file:"/
    );
    await expect(assertPublicHttpUrl("ftp://example.com")).rejects.toThrow(
      /scheme "ftp:"/
    );
    await expect(assertPublicHttpUrl("gopher://example.com")).rejects.toThrow(
      SsrfBlockedError
    );
  });

  it("rejects relative / schemeless input", async () => {
    await expect(assertPublicHttpUrl("127.0.0.1:8080/x")).rejects.toThrow(
      /absolute http\(s\)/
    );
  });

  it("rejects loopback IPv4 literals", async () => {
    await expect(
      assertPublicHttpUrl("http://127.0.0.1:9/attack")
    ).rejects.toThrow(/private or reserved IP/);
  });

  it("rejects loopback IPv6 literals", async () => {
    await expect(assertPublicHttpUrl("http://[::1]/")).rejects.toThrow(
      /private or reserved/
    );
  });

  it("rejects 169.254 link-local", async () => {
    await expect(
      assertPublicHttpUrl("http://169.254.169.254/latest/meta-data/")
    ).rejects.toThrow(/private or reserved/);
  });

  it("rejects RFC1918 ranges", async () => {
    await expect(assertPublicHttpUrl("http://10.1.2.3/")).rejects.toThrow(
      SsrfBlockedError
    );
    await expect(assertPublicHttpUrl("http://172.16.5.5/")).rejects.toThrow(
      SsrfBlockedError
    );
    await expect(assertPublicHttpUrl("http://192.168.0.10/")).rejects.toThrow(
      SsrfBlockedError
    );
  });

  it("rejects localhost hostname", async () => {
    await expect(assertPublicHttpUrl("http://localhost/")).rejects.toThrow(
      /private or reserved name/
    );
  });

  it("rejects hosts that resolve to private addresses", async () => {
    mockDns("10.0.0.50");

    await expect(
      assertPublicHttpUrl("https://evil.example.internal/")
    ).rejects.toThrow(/resolves to private/);
  });
});

describe("grab with blockPrivateAddresses", () => {
  it("blocks private targets before fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      grab("http://127.0.0.1/secret", { blockPrivateAddresses: true })
    ).rejects.toThrow(/private or reserved/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("still fetches public http(s) when enabled", async () => {
    mockDns("93.184.216.34");

    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => "public-ok",
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      grab("https://example.com/", { blockPrivateAddresses: true })
    ).resolves.toBe("public-ok");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.com/",
      expect.objectContaining({ redirect: "manual" })
    );
  });

  it("re-validates redirect targets and blocks redirect-to-private", async () => {
    mockDns("93.184.216.34");

    const fetchMock = vi.fn(async () => ({
      ok: false,
      status: 302,
      headers: {
        get: (name: string) =>
          name.toLowerCase() === "location" ? "http://127.0.0.1/secret" : null,
      },
      text: async () => "",
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      grab("https://example.com/start", { blockPrivateAddresses: true })
    ).rejects.toThrow(/private or reserved/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("follows a safe redirect chain", async () => {
    mockDns("93.184.216.34");

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 301,
        headers: {
          get: (name: string) =>
            name.toLowerCase() === "location"
              ? "https://example.com/final"
              : null,
        },
        text: async () => "",
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: { get: () => null },
        text: async () => "landed",
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      grab("https://example.com/start", { blockPrivateAddresses: true })
    ).resolves.toBe("landed");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not apply SSRF checks by default (backward compatible)", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => "internal-ok",
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(grab("http://127.0.0.1/ok")).resolves.toBe("internal-ok");
    expect(fetchMock.mock.calls[0][1]).not.toHaveProperty("redirect", "manual");
  });
});

describe("scrapeURL SSRF option (PoC-shaped)", () => {
  it("blocks loopback scrape when blockPrivateAddresses is true", async () => {
    const hits: string[] = [];
    const server = http.createServer((req, res) => {
      hits.push(req.url || "");
      res.setHeader("content-type", "text/html");
      res.end(
        "<html><head><title>internal</title></head><body><article><p>INTERNAL-SECRET-123 " +
          "lorem ipsum dolor sit amet ".repeat(20) +
          "</p></article></body></html>"
      );
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as { port: number }).port;

    let result: string;
    try {
      result = await scrapeURL(`http://127.0.0.1:${port}/attack`, {
        timeout: 3,
        checkBotDetection: false,
        blockPrivateAddresses: true,
      });
    } catch (e) {
      result = "ERR " + (e as Error).message;
    }

    expect(String(result).includes("INTERNAL-SECRET-123")).toBe(false);
    expect(result).toMatch(/ERR .*private or reserved/i);
    expect(hits).toEqual([]);

    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  });

  it("still allows loopback when the option is off (intentional internal scrape)", async () => {
    const hits: string[] = [];
    const server = http.createServer((req, res) => {
      hits.push(req.url || "");
      res.setHeader("content-type", "text/html");
      res.end(
        "<html><body><p>INTERNAL-SECRET-123 " +
          "lorem ipsum dolor sit amet ".repeat(20) +
          "</p></body></html>"
      );
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as { port: number }).port;

    // Default remains permissive for Docker/localhost proxy workflows.
    const html = await scrapeURL(`http://127.0.0.1:${port}/control`, {
      timeout: 3,
      checkBotDetection: false,
    });

    expect(String(html)).toContain("INTERNAL-SECRET-123");
    expect(hits).toEqual(["/control"]);

    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  });
});
