import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AceFixture, AceKind } from "./types";
import { ACE_FIXTURES } from "./fixtures/catalog";

const FIXTURES_ROOT = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

/** All ACE-BENCH fixtures (web, pdf, youtube, cite-search). */
export function listFixtures(filter?: {
  kind?: AceKind | AceKind[];
  ids?: string[];
  includeLiveOnly?: boolean;
}): AceFixture[] {
  const kinds = filter?.kind
    ? Array.isArray(filter.kind)
      ? filter.kind
      : [filter.kind]
    : null;
  const ids = filter?.ids ? new Set(filter.ids) : null;
  const includeLiveOnly = filter?.includeLiveOnly ?? true;

  return ACE_FIXTURES.filter((fx) => {
    if (kinds && !kinds.includes(fx.kind)) return false;
    if (ids && !ids.has(fx.id)) return false;
    if (!includeLiveOnly && fx.liveOnly) return false;
    return true;
  });
}

/** Read the offline source snapshot for a fixture (HTML or transcript text). */
export function readFixtureSource(fixture: AceFixture): string | undefined {
  if (!fixture.sourceFile) return undefined;
  const path = join(FIXTURES_ROOT, "sources", fixture.sourceFile);
  return readFileSync(path, "utf8");
}

export function fixturesRoot(): string {
  return FIXTURES_ROOT;
}

export function countByKind(): Record<AceKind, number> {
  const counts: Record<AceKind, number> = {
    web: 0,
    pdf: 0,
    youtube: 0,
    "cite-search": 0,
  };
  for (const fx of ACE_FIXTURES) counts[fx.kind] += 1;
  return counts;
}
