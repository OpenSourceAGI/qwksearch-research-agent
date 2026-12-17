/**
 * SSRF guard for URL scraping.
 *
 * When enabled, only http/https URLs whose resolved addresses are public are
 * allowed. Private, loopback, link-local, ULA, and other reserved ranges are
 * rejected, including IPv4-mapped IPv6 forms.
 *
 * Opt-in via `blockPrivateAddresses: true` so intentional internal scraping
 * (e.g. localhost Docker proxies) keeps working by default.
 */

import { lookup as defaultDnsLookup } from "node:dns/promises";

export type DnsLookupFn = (
  hostname: string,
  options: { all: true; verbatim?: boolean }
) => Promise<Array<{ address: string; family: number }>>;

/** Optional override used by tests; production code uses node:dns/promises. */
let dnsLookupImpl: DnsLookupFn | null = null;

/** @internal test helper */
export function setDnsLookupForTests(fn: DnsLookupFn | null): void {
  dnsLookupImpl = fn;
}

export class SsrfBlockedError extends Error {
  readonly code = "SSRF_BLOCKED";

  constructor(message: string) {
    super(message);
    this.name = "SsrfBlockedError";
  }
}

const IPV4_OCTET = String.raw`(?:25[0-5]|2[0-4]\d|1?\d?\d)`;
const IPV4_RE = new RegExp(`^${IPV4_OCTET}(?:\\.${IPV4_OCTET}){3}$`);

function parseIpv4(ip: string): number[] | null {
  if (!IPV4_RE.test(ip)) return null;
  return ip.split(".").map((part) => Number(part));
}

function ipv4ToInt(octets: number[]): number {
  return (
    ((octets[0] << 24) >>> 0) +
    ((octets[1] << 16) >>> 0) +
    ((octets[2] << 8) >>> 0) +
    (octets[3] >>> 0)
  );
}

function inCidr(ipInt: number, base: string, prefix: number): boolean {
  const baseOctets = parseIpv4(base);
  if (!baseOctets) return false;
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (ipInt & mask) === (ipv4ToInt(baseOctets) & mask);
}

/** True when an IPv4 address is private, loopback, link-local, or otherwise reserved. */
export function isPrivateOrReservedIpv4(ip: string): boolean {
  const octets = parseIpv4(ip);
  if (!octets) return false;
  const n = ipv4ToInt(octets);

  return (
    inCidr(n, "0.0.0.0", 8) || // "this" network
    inCidr(n, "10.0.0.0", 8) || // RFC1918
    inCidr(n, "100.64.0.0", 10) || // shared address space / CGNAT
    inCidr(n, "127.0.0.0", 8) || // loopback
    inCidr(n, "169.254.0.0", 16) || // link-local / cloud metadata
    inCidr(n, "172.16.0.0", 12) || // RFC1918
    inCidr(n, "192.0.0.0", 24) || // IETF protocol assignments
    inCidr(n, "192.0.2.0", 24) || // TEST-NET-1
    inCidr(n, "192.168.0.0", 16) || // RFC1918
    inCidr(n, "198.18.0.0", 15) || // benchmarking
    inCidr(n, "198.51.100.0", 24) || // TEST-NET-2
    inCidr(n, "203.0.113.0", 24) || // TEST-NET-3
    inCidr(n, "224.0.0.0", 4) || // multicast
    inCidr(n, "240.0.0.0", 4) // reserved / broadcast
  );
}

function expandIpv6(ip: string): number[] | null {
  const normalized = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (normalized.includes(".")) {
    // IPv4-mapped or IPv4-compatible — handled separately
    return null;
  }

  const sides = normalized.split("::");
  if (sides.length > 2) return null;

  const head = sides[0] ? sides[0].split(":") : [];
  const tail = sides.length === 2 && sides[1] ? sides[1].split(":") : [];

  if (sides.length === 1) {
    if (head.length !== 8) return null;
  } else if (head.length + tail.length > 8) {
    return null;
  }

  const missing = 8 - (head.length + tail.length);
  const groups = [
    ...head,
    ...Array(sides.length === 2 ? missing : 0).fill("0"),
    ...tail,
  ];

  if (groups.length !== 8) return null;

  const parts: number[] = [];
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
    parts.push(parseInt(group, 16));
  }
  return parts;
}

function extractIpv4Mapped(ip: string): string | null {
  const lower = ip.toLowerCase().replace(/^\[|\]$/g, "");
  const mapped = lower.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped) return mapped[1];

  const hexMapped = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hexMapped) {
    const hi = parseInt(hexMapped[1], 16);
    const lo = parseInt(hexMapped[2], 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }
  return null;
}

/** True when an IPv6 address is loopback, link-local, ULA, or maps a private IPv4. */
export function isPrivateOrReservedIpv6(ip: string): boolean {
  const mapped = extractIpv4Mapped(ip);
  if (mapped) return isPrivateOrReservedIpv4(mapped);

  const parts = expandIpv6(ip);
  if (!parts) {
    // Unrecognized form — treat as unsafe when blocking
    return true;
  }

  // :: and ::1
  if (parts.every((p) => p === 0)) return true;
  if (
    parts[0] === 0 &&
    parts[1] === 0 &&
    parts[2] === 0 &&
    parts[3] === 0 &&
    parts[4] === 0 &&
    parts[5] === 0 &&
    parts[6] === 0 &&
    parts[7] === 1
  ) {
    return true;
  }

  // fe80::/10 link-local
  if ((parts[0] & 0xffc0) === 0xfe80) return true;

  // fc00::/7 unique local (ULA)
  if ((parts[0] & 0xfe00) === 0xfc00) return true;

  // ff00::/8 multicast
  if ((parts[0] & 0xff00) === 0xff00) return true;

  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.replace(/^\[|\]$/g, "");
  if (parseIpv4(cleaned)) return isPrivateOrReservedIpv4(cleaned);
  return isPrivateOrReservedIpv6(cleaned);
}

function isLiteralIpHostname(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "");
  return Boolean(parseIpv4(host)) || host.includes(":");
}

async function resolveHostnameAddresses(hostname: string): Promise<string[]> {
  const lookup = dnsLookupImpl ?? defaultDnsLookup;
  try {
    const results = await lookup(hostname, { all: true, verbatim: true });
    return results.map((r) => r.address);
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err?.code === "ERR_INVALID_URL" || err?.code === "ENOTFOUND") {
      throw new SsrfBlockedError(
        `Blocked URL: could not resolve host "${hostname}" for SSRF checks`
      );
    }
    // Environments without node:dns (browsers / some edge runtimes): fall back
    // to hostname-only checks already performed by the caller.
    if (
      err?.code === "ERR_MODULE_NOT_FOUND" ||
      /Cannot find module|not supported/i.test(String(err?.message || error))
    ) {
      return [];
    }
    throw new SsrfBlockedError(
      `Blocked URL: DNS lookup failed for host "${hostname}": ${err?.message || String(error)}`
    );
  }
}

/**
 * Validate that a URL is safe to fetch when private-address blocking is on.
 * Throws {@link SsrfBlockedError} when the URL must not be fetched.
 */
export async function assertPublicHttpUrl(
  input: string,
  options: { resolveDns?: boolean } = {}
): Promise<URL> {
  const { resolveDns = true } = options;
  let parsed: URL;

  try {
    parsed = new URL(input);
  } catch {
    throw new SsrfBlockedError(
      `Blocked URL: only absolute http(s) URLs are allowed (got "${input}")`
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new SsrfBlockedError(
      `Blocked URL: scheme "${parsed.protocol}" is not allowed (only http/https)`
    );
  }

  const hostname = parsed.hostname;
  if (!hostname) {
    throw new SsrfBlockedError("Blocked URL: missing hostname");
  }

  const hostLower = hostname.toLowerCase();
  if (
    hostLower === "localhost" ||
    hostLower.endsWith(".localhost") ||
    hostLower === "metadata.google.internal"
  ) {
    throw new SsrfBlockedError(
      `Blocked URL: host "${hostname}" resolves to a private or reserved name`
    );
  }

  if (isLiteralIpHostname(hostname)) {
    const ip = hostname.replace(/^\[|\]$/g, "");
    if (isPrivateOrReservedIp(ip)) {
      throw new SsrfBlockedError(
        `Blocked URL: address "${ip}" is a private or reserved IP`
      );
    }
    return parsed;
  }

  if (!resolveDns) return parsed;

  const addresses = await resolveHostnameAddresses(hostname);
  if (addresses.length === 0) {
    // No DNS API available — hostname was not a literal IP and not localhost.
    // Callers in Node still get full protection; edge runtimes get scheme + literal checks.
    return parsed;
  }

  for (const address of addresses) {
    if (isPrivateOrReservedIp(address)) {
      throw new SsrfBlockedError(
        `Blocked URL: host "${hostname}" resolves to private or reserved address ${address}`
      );
    }
  }

  return parsed;
}
