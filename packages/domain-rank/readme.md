<p align="center">
    <img src="https://i.imgur.com/1MRYUqC.png" />
</p>

<!-- template-git-repo:badges:start -->
<p align="center">
    <a href="https://qwksearch.com/api"><img src="https://img.shields.io/badge/Docs-blue?logo=ReadTheDocs&logoColor=white" alt="Documentation" /></a>
    <br />
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/stargazers"><img src="https://img.shields.io/github/stars/OpenSourceAGI/qwksearch-research-agent" alt="GitHub Stars" /></a>
    <a href="https://www.npmx.dev/package/domain-rank"><img src="https://img.shields.io/npm/dm/domain-rank.svg" alt="NPM Monthly Downloads" /></a>
    <a href="https://www.npmx.dev/package/domain-rank"><img src="https://img.shields.io/npm/v/domain-rank.svg" alt="npm version" /></a>
    <a href="https://www.npmx.dev/package/domain-rank"><img src="https://img.shields.io/npm/dt/domain-rank.svg" alt="NPM Total Downloads" /></a>
    <a href="https://www.npmx.dev/package/domain-rank"><img src="https://img.shields.io/npm/types/domain-rank" alt="TypeScript types" /></a>
    <a href="https://packagephobia.com/result?p=domain-rank"><img src="https://packagephobia.com/badge?p=domain-rank" alt="Install size" /></a>
    <br />
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/issues"><img src="https://img.shields.io/github/issues/OpenSourceAGI/qwksearch-research-agent?logo=github" alt="GitHub Issues" /></a>
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/pulls"><img src="https://img.shields.io/github/issues-pr/OpenSourceAGI/qwksearch-research-agent?logo=github&label=PRs" alt="Open Pull Requests" /></a>
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/pulls?q=is%3Apr+is%3Aclosed"><img src="https://img.shields.io/github/issues-pr-closed/OpenSourceAGI/qwksearch-research-agent?logo=github&label=PRs%20merged&color=8957e5" alt="Merged Pull Requests" /></a>
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/discussions"><img src="https://img.shields.io/github/discussions/OpenSourceAGI/qwksearch-research-agent" alt="GitHub Discussions" /></a>
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/commits/master/"><img src="https://img.shields.io/github/last-commit/OpenSourceAGI/qwksearch-research-agent.svg" alt="GitHub last commit" /></a>
    <br />
    <a href="https://stackblitz.com/github/OpenSourceAGI/qwksearch-research-agent/tree/master/packages/domain-rank"><img height="20px" src="https://developer.stackblitz.com/img/open_in_stackblitz.svg" alt="Open in StackBlitz" /></a>
    <img src="https://img.shields.io/badge/Bun-14151A?logo=bun&logoColor=white" alt="Bun" /> <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript" /> <img src="https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white" alt="Vite" /> <img src="https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white" alt="Vitest" />
</p>
<!-- template-git-repo:badges:end -->

<!-- skills:install:start -->
**🤖 Agent skill** — `npx skills@latest add https://github.com/OpenSourceAGI/qwksearch-research-agent --skill domain-rank` ([what it covers](../../skills/domain-rank/SKILL.md))
<!-- skills:install:end -->

# domain-rank 

Look up top-ranked domains to get their name, human-readable source label, influence rank, and favicon.

Rank data comes from the [Tranco List](https://tranco-list.eu/) (aggregates Cisco Umbrella, Majestic, Farsight, Chrome UX, and Cloudflare Radar) and [CommonCrawl](https://commoncrawl.org) backlink counts. 

**Use cases:** search/URL autocomplete, bookmark launchers, LLM web-app recommendations, domain reputation scoring.

## Installation

```bash
npm install domain-rank
# or
pnpm add domain-rank
# or
yarn add domain-rank
```

## Usage

### Look up a domain

```js
import { lookupDomain } from 'domain-rank';

const result = lookupDomain('facebook.com');
console.log(result);
// {
//   domain: 'facebook.com',
//   name: 'Facebook',
//   rank: 1,
//   title: 'Facebook',
//   newsRank: undefined,
//   newsTitle: undefined,
//   langCode: undefined
// }
```

### Get top domains

```js
import { getTopDomains } from 'domain-rank';

// Get top 10 domains
const top10 = getTopDomains(10);
console.log(top10);
// [
//   { domain: 'facebook.com', name: 'Facebook', rank: 1, ... },
//   { domain: 'google.com', name: 'Google', rank: 2, ... },
//   { domain: 'instagram.com', name: 'Instagram', rank: 3, ... },
//   ...
// ]
```

### Search domains

```js
import { searchDomains } from 'domain-rank';

const results = searchDomains('social', 5);
// Returns up to 5 domains matching 'social' in name, domain, or title
// sorted by rank
```

### Get favicon

```js
import { getFaviconForDomain } from 'domain-rank';

// Get as base64
const base64Favicon = await getFaviconForDomain('google.com');

// Get as URL
const faviconURL = await getFaviconForDomain('google.com', false);
// Returns: 'https://www.google.com/s2/favicons?domain=google.com'
```

### Format domain names

```js
import { formatDomainAsTitle } from 'domain-rank';

const formatted = formatDomainAsTitle('nytimes.com');
// Returns: "NY Times" - human-readable name with proper capitalization
```

### Utility functions

```js
import { convertURLToDomain, isURLValid, getTotalDomains } from 'domain-rank';

// Extract domain from URL
const domain = convertURLToDomain('https://en.wikipedia.org/wiki/Main_Page');
// Returns: 'wikipedia'

// Validate URL
const isValid = isURLValid('https://example.com');
// Returns: true

// Get total number of domains in dataset
const total = getTotalDomains();
// Returns: ~100000
```

## Dataset Statistics

- **Total domains**: 10,020 top-ranked domains
- **Data file**: `data/domain-rank-merged.json` (297 KB)
- **Format**: Pre-loaded in memory for instant lookups
- **Bundle size**: 
  - ESM: 828 KB (231 KB gzipped)
  - CJS: 828 KB (231 KB gzipped)

### Top 5 Domains

| Rank | Domain | Name |
|------|--------|------|
| 1 | facebook.com | Facebook |
| 2 | google.com | Google |
| 3 | instagram.com | Instagram |
| 4 | youtube.com | YouTube |
| 5 | linkedin.com | LinkedIn |

## Top Apps Catalog

`data/top-app-domains.json` is a curated catalog of popular web apps for launchers and app docks: 629 apps across 27 categories. `categories` is a list of names whose index is the category id, and each entry in `apps` is:

```json
["destination", "Name", "image", categoryId, "One-sentence description."]
```

- **destination**: hostname, or hostname plus path when a path picks out one product (`docs.google.com/document`, `google.com/travel/flights`). Link with `https://` + destination.
- **image**: an Imgur id for curated logos (`https://i.imgur.com/<id>.png`), or a full image URL. Newer entries use a large favicon, `https://www.google.com/s2/favicons?domain=<host>&sz=256`.

```js
import topApps from 'domain-rank/data/top-app-domains.json' with { type: 'json' };
```

**Demo:** `pnpm run demo` opens `demo/index.html`, which shows every app by category with search, a category filter, and favorites saved to localStorage.

## Data Format

### Source Data

The raw data is stored in `data/domain-rank-merged.json` as a compact object format:

```json
{
  "facebook.com": ["Facebook", 1],
  "google.com": ["Google", 2],
  "nytimes.com": [197, 38, "NY Times"]
}
```

Format: `[name, rank]` or `[newsRank, rank, title]` for news domains.

### Library API

The library includes 10,020 top-ranked domains with the following information:

- **domain**: The domain name (e.g., "facebook.com")
- **name**: Human-readable name (e.g., "Facebook")
- **rank**: Overall influence rank (lower is better, 1 is top)
- **title**: Full title/description
- **newsRank**: Rank for news/media domains (if applicable)
- **newsTitle**: Media-specific title (if applicable)
- **langCode**: Primary language code (if applicable)

### Data Sources

The ranking combines multiple authoritative sources:

1. **[Tranco List](https://tranco-list.eu/)** - Aggregates:
   - Cisco Umbrella (DNS resolver data)
   - Majestic Million (backlink analysis)
   - Farsight (passive DNS data)
   - Chrome UX Report (real user metrics)
   - Cloudflare Radar (global network data)

2. **[CommonCrawl](https://commoncrawl.org)** - Web-wide backlink counts from petabytes of crawled data

This multi-source approach provides a more stable and manipulation-resistant ranking than single-source lists.

## API Reference

### `lookupDomain(domain: string): DomainLookupResult | null`
Look up information for a specific domain.

### `getTopDomains(n?: number): DomainLookupResult[]`
Get top N domains by rank. Default: 100.

### `searchDomains(query: string, limit?: number): DomainLookupResult[]`
Search domains by name/domain/title. Default limit: 10.

### `getAllDomains(): DomainLookupResult[]`
Get all domains sorted by rank.

### `getTotalDomains(): number`
Get total number of domains in the dataset.

### `getFaviconForDomain(urlOrDomain: string, formatBase64?: boolean): Promise<string>`
Fetch favicon for a domain. Returns base64 by default, or URL if `formatBase64` is false.

### `formatDomainAsTitle(domain: string): string`
Format domain into human-readable name with proper capitalization.

### `cleanSourceTitle(title: string): string | null`
Clean and normalize a page title (removes common suffixes, HTML, etc.).

### `shouldRemoveDomain(domain: string): boolean`
Check if a domain should be removed from rankings.

### `findMainDomain(domain: string): string | null`
Find the main domain for a given alternate domain.

### `getTitleOverride(domain: string): string | null`
Get a custom title override for a domain.

### `getSourceTitle(domain: string): Promise<string | null>`
Fetch the page title from a domain's website.

### `convertURLToDomain(url: string): string`
Extract domain from URL.

### `isURLValid(url: string): boolean`
Validate URL format.

## Development

```bash
# Install dependencies
pnpm install

# Type check
pnpm run type-check

# Build library
pnpm run build

# Run tests
pnpm test
```

## License

MIT
