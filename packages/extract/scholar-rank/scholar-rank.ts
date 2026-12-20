#!/usr/bin/env bun
// Scrape the top OpenAlex scholars by h-index through the REST API (cursor paging),
// then derive each scholar's disciplines from the `topics` returned with them and
// write a compact ranked CSV (ids for field/subfield) plus scholar-labels.json.
//
//   export OPENALEX_API_KEY=your_free_key     # free key: https://openalex.org
//   bun scholar-rank.ts                       # scrape + classify + write, resumable
//
// Options:
//   --top N          how many top scholars to scrape (default 100000)
//   --min-h N        only authors with h-index > N (default 10)
//   --limit N        top N per discipline in output (default 500)
//   --any-field      list an author under every discipline they publish in
//   --out DIR        output dir (default ./out)
//   --api-key KEY    API key (or env OPENALEX_API_KEY)
//   --classify-only  skip scraping, rebuild CSV from out/authors.ndjson
//   --fresh          delete scraped data + cursor and start over
//
// Output (out/):
//   authors.ndjson        local scrape resume (gitignored) — every scraped scholar
//   cursor.json           resume point (gitignored)
//   scholars.csv          committed compact rankings (field/subfield = ids)
//   scholar-labels.json   committed id → label maps for field and subfield
//   progress.json, run.log, errors.log (gitignored)
import fs from 'node:fs/promises';
import { appendFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  OPENALEX_FIELD_IDS,
  buildScholarCsvArtifacts,
  formatScholarLabels,
  formatScholarsCsv,
  type DisciplineInput,
} from './src/csv';

const API = 'https://api.openalex.org/authors';
const HEARTBEAT_MS = 30_000;
const PER_PAGE = 100;

const FIELDS = OPENALEX_FIELD_IDS;
const FIELD_BY_NAME = new Map(Object.entries(FIELDS).map(([id, n]) => [n.toLowerCase(), Number(id)]));

interface Topic { count: number; fieldId: number | null; fieldName: string | null; subId: number | null; subName: string | null }
interface Slim { id: string; name: string; orcid: string | null; h: number; i10: number; works: number; cited: number; topics: Topic[] }
interface Cursor { cursor: string | null; fetched: number; minH: number; sort: string; done: boolean }

// ---------------------------------------------------------------- args
const argv = process.argv.slice(2);
const opt: Record<string, string | boolean> = {};
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) continue;
  let k = argv[i].slice(2), v: string | boolean = true;
  const eq = k.indexOf('=');
  if (eq !== -1) { v = k.slice(eq + 1); k = k.slice(0, eq); }
  else if (['top', 'min-h', 'limit', 'out', 'api-key'].includes(k)) v = argv[++i];
  opt[k] = v;
}
const num = (k: string, d: number): number => {
  const n = opt[k] === undefined ? d : Number(opt[k]);
  if (!Number.isInteger(n) || n < 0) { console.error(`bad --${k}`); process.exit(1); }
  return n;
};
const TOP = num('top', 100000);
const MIN_H = num('min-h', 10);
const LIMIT = Math.max(1, num('limit', 500));
const ANY_FIELD = !!opt['any-field'];
const CLASSIFY_ONLY = !!opt['classify-only'];
const API_KEY = String(opt['api-key'] ?? process.env.OPENALEX_API_KEY ?? '');
const OUT = path.resolve(String(opt['out'] ?? './out'));
mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- logging
const ts = () => new Date().toISOString();
const append = (f: string, s: string) => { try { appendFileSync(path.join(OUT, f), s + '\n'); } catch { /* ignore */ } };
const log = (m: string) => { const l = `${ts()} ${m}`; console.log(l); append('run.log', l); };
const logErr = (m: string, e?: unknown) => {
  const d = e instanceof Error ? `\n${e.message}\n${e.stack ?? ''}` : e !== undefined ? `\n${String(e)}` : '';
  const l = `${ts()} ERROR ${m}${d}`;
  console.error(l); append('run.log', l); append('errors.log', l);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function writeText(file: string, data: string): Promise<void> {
  const tmp = `${file}.tmp`;
  await fs.writeFile(tmp, data);
  await fs.rename(tmp, file);
}

async function writeJson(file: string, data: unknown, pretty = true): Promise<void> {
  await writeText(file, JSON.stringify(data, null, pretty ? 2 : undefined));
}

// ---------------------------------------------------------------- scraping
let sortParam = 'summary_stats.h_index:desc';
let sortSwitched = false;
let sampleLogged = false;

const idNum = (id: unknown): number | null => {
  const m = String(id ?? '').match(/(\d+)\/?$/);
  return m ? Number(m[1]) : null;
};

function slim(a: any): Slim {
  const topics: Topic[] = (a.topics ?? []).map((t: any) => {
    const fieldName = t.field?.display_name ?? null;
    return {
      count: Number(t.count ?? 0),
      fieldId: idNum(t.field?.id) ?? (fieldName ? FIELD_BY_NAME.get(String(fieldName).toLowerCase()) ?? null : null),
      fieldName,
      subId: idNum(t.subfield?.id),
      subName: t.subfield?.display_name ?? null,
    };
  });
  return {
    id: a.id, name: a.display_name, orcid: a.orcid ?? null,
    h: Number(a.summary_stats?.h_index ?? 0), i10: Number(a.summary_stats?.i10_index ?? 0),
    works: Number(a.works_count ?? 0), cited: Number(a.cited_by_count ?? 0), topics,
  };
}

async function fetchPage(cursor: string): Promise<any> {
  for (let attempt = 1; attempt <= 8; attempt++) {
    const p = new URLSearchParams({
      filter: `summary_stats.h_index:>${MIN_H}`,
      sort: sortParam,
      per_page: String(PER_PAGE),
      cursor,
      select: 'id,display_name,orcid,summary_stats,works_count,cited_by_count,topics',
    });
    if (API_KEY) p.set('api_key', API_KEY);
    const url = `${API}?${p}`;
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'scholar-rank/1.0' } });
      if (res.ok) return await res.json();
      const body = (await res.text()).slice(0, 600);
      logErr(`HTTP ${res.status} (attempt ${attempt}) ${url.replace(API_KEY || '\u0000', '***')}\n${body}`);
      if (res.status === 400 && !sortSwitched) {
        sortSwitched = true; sortParam = '-summary_stats.h_index';
        log(`retrying with sort=${sortParam}`);
        continue;
      }
      if (res.status === 401 || res.status === 403) {
        throw new Error(`auth/permission error ${res.status}: set OPENALEX_API_KEY (cursor paging needs a free key)`);
      }
      if (res.status === 429 || res.status >= 500) {
        const wait = Number(res.headers.get('retry-after')) * 1000 || Math.min(60_000, 1000 * 2 ** attempt);
        log(`backing off ${Math.round(wait / 1000)}s`);
        await sleep(wait);
        continue;
      }
      throw new Error(`HTTP ${res.status}: ${body}`);
    } catch (e) {
      if (e instanceof Error && /auth\/permission|HTTP 4\d\d:/.test(e.message)) throw e;
      logErr(`network error (attempt ${attempt})`, e);
      await sleep(Math.min(30_000, 1000 * 2 ** attempt));
    }
  }
  throw new Error('page failed after 8 attempts');
}

function loadAuthors(): Map<string, Slim> {
  const map = new Map<string, Slim>();
  const f = path.join(OUT, 'authors.ndjson');
  if (!existsSync(f)) return map;
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { const a = JSON.parse(line) as Slim; map.set(a.id, a); } catch { /* skip torn line */ }
  }
  return map;
}

// ---------------------------------------------------------------- classify + score
function scoreTiers<T extends { rank: number; score: number }>(rows: T[]): void {
  let idx = 0, size = 100, base = 9;
  while (idx < rows.length) {
    const end = Math.min(idx + size, rows.length);
    for (let j = 0; j < end - idx; j++) {
      rows[idx + j].rank = idx + j + 1;
      rows[idx + j].score = Math.round((base + ((size - j) / size) * 0.9) * 10) / 10;
    }
    idx = end; size *= 2; base = Math.max(0, base - 1);
  }
}

interface Group { kind: 'field' | 'subfield'; id: number | null; name: string; rows: Slim[] }

async function buildOutputs(authors: Map<string, Slim>, scrapeDone: boolean): Promise<void> {
  const groups = new Map<string, Group>();
  for (const [id, name] of Object.entries(FIELDS)) groups.set(`field:${id}`, { kind: 'field', id: Number(id), name, rows: [] });

  const disciplinesOf = (a: Slim) => {
    const f = new Map<string, { id: number | null; name: string; cnt: number }>();
    const s = new Map<string, { id: number | null; name: string; cnt: number }>();
    for (const t of a.topics) {
      if (t.fieldName || t.fieldId) {
        const name = t.fieldId && FIELDS[t.fieldId] ? FIELDS[t.fieldId] : String(t.fieldName);
        const k = `field:${t.fieldId ?? name}`;
        const e = f.get(k) ?? { id: t.fieldId, name, cnt: 0 }; e.cnt += t.count; f.set(k, e);
      }
      if (t.subName || t.subId) {
        const name = String(t.subName ?? t.subId);
        const k = `subfield:${t.subId ?? name}`;
        const e = s.get(k) ?? { id: t.subId, name, cnt: 0 }; e.cnt += t.count; s.set(k, e);
      }
    }
    const rank = (m: Map<string, any>) => [...m.entries()].sort((x, y) => y[1].cnt - x[1].cnt || String(x[0]).localeCompare(String(y[0])));
    return { f: rank(f), s: rank(s) };
  };

  const info = new Map<string, { primaryFieldId: string | null }>();
  let noTopics = 0;
  for (const a of authors.values()) {
    const d = disciplinesOf(a);
    if (!d.f.length) noTopics++;
    const primary = d.f[0]?.[1];
    info.set(a.id, {
      primaryFieldId: primary?.id != null ? String(primary.id) : null,
    });
    const put = (list: typeof d.f, kind: 'field' | 'subfield') => {
      for (const [key, v] of ANY_FIELD ? list : list.slice(0, 1)) {
        let g = groups.get(key);
        if (!g) { g = { kind, id: v.id, name: v.name, rows: [] }; groups.set(key, g); }
        g.rows.push(a);
      }
    };
    put(d.f, 'field');
    put(d.s, 'subfield');
  }

  // Subfields without an OpenAlex id get dense fallback ids after known ones.
  let nextSubFallback = 1;
  const subFallbackIds = new Map<string, string>();
  for (const g of groups.values()) {
    if (g.kind !== 'subfield' || g.id == null) continue;
    nextSubFallback = Math.max(nextSubFallback, g.id + 1);
  }

  const disciplines: DisciplineInput[] = [];
  const summary: Record<string, number> = {};
  for (const [key, g] of groups) {
    g.rows.sort((a, b) => b.h - a.h || b.i10 - a.i10 || b.cited - a.cited);
    const top = g.rows.slice(0, LIMIT);
    const scored = top.map((a) => ({ a, rank: 0, score: 0 }));
    scoreTiers(scored);
    let discId: string;
    if (g.id != null) {
      discId = String(g.id);
    } else if (g.kind === 'subfield') {
      discId = subFallbackIds.get(g.name) ?? String(nextSubFallback++);
      subFallbackIds.set(g.name, discId);
    } else {
      discId = g.name;
    }
    const scholars = scored.map(({ a, rank, score }) => {
      const i = info.get(a.id)!;
      return {
        id: a.id,
        display_name: a.name,
        h_index: a.h,
        rank,
        score,
        primary_field_id: i.primaryFieldId,
      };
    });
    disciplines.push({ kind: g.kind, id: discId, name: g.name, scholars });
    summary[key] = scholars.length;
  }

  const { rows, labels } = buildScholarCsvArtifacts(disciplines);
  // Ensure every primary field id used in rows has a label, even if that field
  // group was empty after the per-discipline limit.
  for (const row of rows) {
    if (!row.field || labels.fields[row.field]) continue;
    const name = FIELDS[Number(row.field)];
    if (name) labels.fields[row.field] = name;
  }
  const csvPath = path.join(OUT, 'scholars.csv');
  const labelsPath = path.join(OUT, 'scholar-labels.json');
  await writeText(csvPath, formatScholarsCsv(rows));
  await writeText(labelsPath, formatScholarLabels(labels));
  await writeJson(path.join(OUT, 'progress.json'), {
    updatedAt: ts(),
    scrapeComplete: scrapeDone,
    scholars: authors.size,
    csvRows: rows.length,
    fieldLabels: Object.keys(labels.fields).length,
    subfieldLabels: Object.keys(labels.subfields).length,
    disciplines: Object.keys(summary).length,
  });
  const empties = Object.entries(summary).filter(([, n]) => n === 0).map(([k]) => k);
  log(`wrote ${rows.length} CSV rows + ${Object.keys(labels.fields).length} field / ${Object.keys(labels.subfields).length} subfield labels from ${authors.size} scholars across ${groups.size} disciplines (${noTopics} had no topics); empty: ${empties.length ? empties.join(', ') : 'none'}`);
}

async function removeLegacyJsonDumps(): Promise<void> {
  for (const name of ['results.json']) {
    await fs.rm(path.join(OUT, name), { force: true });
  }
  for (const dir of ['fields', 'subfields']) {
    await fs.rm(path.join(OUT, dir), { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------- main
async function main(): Promise<void> {
  log(`start: top=${TOP} min-h=${MIN_H} limit=${LIMIT} mode=${ANY_FIELD ? 'any-field' : 'primary'} key=${API_KEY ? 'yes' : 'NO (cursor paging will likely fail)'} out=${OUT}`);

  if (opt['fresh']) {
    log('--fresh: deleting scraped data and cursor');
    for (const f of ['authors.ndjson', 'cursor.json', 'scholars.csv', 'scholar-labels.json', 'results.json', 'progress.json']) {
      await fs.rm(path.join(OUT, f), { force: true });
    }
    await removeLegacyJsonDumps();
  }

  const authors = loadAuthors();
  let state: Cursor = { cursor: '*', fetched: authors.size, minH: MIN_H, sort: sortParam, done: false };
  try {
    const s = JSON.parse(await fs.readFile(path.join(OUT, 'cursor.json'), 'utf8')) as Cursor;
    if (s.minH === MIN_H) { state = s; state.fetched = authors.size; log(`resuming: ${authors.size} scholars on disk, done=${s.done}`); }
    else log(`cursor.json used min-h=${s.minH}; ignoring it (use --fresh to clear old data)`);
  } catch { /* first run */ }

  let stage = 'starting', lastBuilt = -1, building = false, pages = 0;
  const rebuild = async (final = false) => {
    if (building || (!final && authors.size === lastBuilt)) return;
    building = true;
    try {
      lastBuilt = authors.size;
      await buildOutputs(authors, state.done);
      await removeLegacyJsonDumps();
    } catch (e) { logErr('buildOutputs failed', e); }
    finally { building = false; }
  };
  const progress = () => writeJson(path.join(OUT, 'progress.json'), { updatedAt: ts(), stage, scholars: authors.size, target: TOP, pages, cursor: state.cursor, done: state.done });

  const hb = setInterval(() => {
    log(`... ${stage} | ${authors.size}/${TOP} scholars | page ${pages}`);
    progress().catch((e) => logErr('progress write failed', e));
    void rebuild();
  }, HEARTBEAT_MS);

  const stop = async (sig: string) => {
    log(`${sig}: saving (re-run the same command to resume)`);
    clearInterval(hb);
    stage = `paused (${sig})`;
    try { await progress(); await rebuild(true); } catch (e) { logErr('save on signal failed', e); }
    process.exit(130);
  };
  process.on('SIGINT', () => void stop('SIGINT'));
  process.on('SIGTERM', () => void stop('SIGTERM'));

  try {
    if (!CLASSIFY_ONLY && !state.done && authors.size < TOP) {
      stage = 'scraping';
      let cursor: string | null = state.cursor ?? '*';
      while (cursor && authors.size < TOP) {
        const j = await fetchPage(cursor);
        const results: any[] = j.results ?? [];
        pages++;
        if (!sampleLogged && results[0]) {
          sampleLogged = true;
          log(`API ok. total matching=${j.meta?.count}. sample: ${results[0].display_name} h=${results[0].summary_stats?.h_index} topics=${JSON.stringify((results[0].topics ?? []).slice(0, 2))}`);
        }
        if (!results.length) { log('empty page, stopping'); state.done = true; break; }

        const fresh: Slim[] = [];
        for (const r of results) {
          if (authors.size + fresh.length >= TOP) break;
          const s = slim(r);
          if (!authors.has(s.id)) fresh.push(s);
        }
        if (fresh.length) {
          append('authors.ndjson', fresh.map((s) => JSON.stringify(s)).join('\n'));
          for (const s of fresh) authors.set(s.id, s);
        }
        cursor = j.meta?.next_cursor ?? null;
        state = { cursor, fetched: authors.size, minH: MIN_H, sort: sortParam, done: !cursor };
        await writeJson(path.join(OUT, 'cursor.json'), state);
        const last = results[results.length - 1];
        log(`page ${pages}: +${fresh.length} (total ${authors.size}) h-index now ${last?.summary_stats?.h_index}`);
        await sleep(120);
      }
      if (authors.size >= TOP) state.done = true;
      await writeJson(path.join(OUT, 'cursor.json'), state);
    }

    stage = 'classifying';
    await rebuild(true);
    stage = 'complete';
    await progress();
    log(`finished: ${authors.size} scholars -> ${path.join(OUT, 'scholars.csv')} + scholar-labels.json`);
  } finally {
    clearInterval(hb);
  }
}

main().catch((e) => { logErr('fatal', e); process.exit(1); });
