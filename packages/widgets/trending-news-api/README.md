<!-- template-git-repo:badges:start -->
<p align="center">
    <img src="https://i.imgur.com/c7loRNt.png" />   <br />
    <a href="https://qwksearch.com/api"><img src="https://img.shields.io/badge/Docs-blue?logo=ReadTheDocs&logoColor=white" alt="Documentation" /></a>
    <br />
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/stargazers"><img src="https://img.shields.io/github/stars/OpenSourceAGI/qwksearch-research-agent" alt="GitHub Stars" /></a>
    <a href="https://www.npmx.dev/package/trending-news-api"><img src="https://img.shields.io/npm/dm/trending-news-api.svg" alt="NPM Monthly Downloads" /></a>
    <a href="https://www.npmx.dev/package/trending-news-api"><img src="https://img.shields.io/npm/v/trending-news-api.svg" alt="npm version" /></a>
    <a href="https://www.npmx.dev/package/trending-news-api"><img src="https://img.shields.io/npm/dt/trending-news-api.svg" alt="NPM Total Downloads" /></a>
    <a href="https://www.npmx.dev/package/trending-news-api"><img src="https://img.shields.io/npm/types/trending-news-api" alt="TypeScript types" /></a>
    <a href="https://packagephobia.com/result?p=trending-news-api"><img src="https://packagephobia.com/badge?p=trending-news-api" alt="Install size" /></a>
    <br />
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/issues"><img src="https://img.shields.io/github/issues/OpenSourceAGI/qwksearch-research-agent?logo=github" alt="GitHub Issues" /></a>
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/pulls"><img src="https://img.shields.io/github/issues-pr/OpenSourceAGI/qwksearch-research-agent?logo=github&label=PRs" alt="Open Pull Requests" /></a>
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/pulls?q=is%3Apr+is%3Aclosed"><img src="https://img.shields.io/github/issues-pr-closed/OpenSourceAGI/qwksearch-research-agent?logo=github&label=PRs%20merged&color=8957e5" alt="Merged Pull Requests" /></a>
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/discussions"><img src="https://img.shields.io/github/discussions/OpenSourceAGI/qwksearch-research-agent" alt="GitHub Discussions" /></a>
    <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent/commits/master/"><img src="https://img.shields.io/github/last-commit/OpenSourceAGI/qwksearch-research-agent.svg" alt="GitHub last commit" /></a>
    <br />
    <a href="https://stackblitz.com/github/OpenSourceAGI/qwksearch-research-agent/tree/master/packages/widgets/trending-news-api"><img height="20px" src="https://developer.stackblitz.com/img/open_in_stackblitz.svg" alt="Open in StackBlitz" /></a>
    <img src="https://img.shields.io/badge/Bun-14151A?logo=bun&logoColor=white" alt="Bun" /> <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript" /> <img src="https://img.shields.io/badge/React-20232A?logo=react&logoColor=white" alt="React" /> <img src="https://img.shields.io/badge/Cloudflare%20Workers-F38020?logo=cloudflareworkers&logoColor=white" alt="Cloudflare Workers" /> <img src="https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white" alt="Vitest" />
</p>
<!-- template-git-repo:badges:end -->

<!-- skills:install:start -->
**🤖 Agent skill** — `npx skills@latest add https://github.com/OpenSourceAGI/qwksearch-research-agent --skill trending-news` ([what it covers](../../skills/trending-news/SKILL.md))
<!-- skills:install:end -->

# trending-news-api

[![Coverage](https://codecov.io/gh/OpenSourceAGI/qwksearch-research-agent/graph/badge.svg?component=package-trending-news-api)](https://codecov.io/gh/OpenSourceAGI/qwksearch-research-agent)

React trending news widget: daily top Wikipedia pages (via the Wikimedia Pageviews API) matched
against headlines from [The News API](https://www.thenewsapi.com/), served through a bundled
Cloudflare Worker so the News API key never reaches the browser.

## Features

- Daily trending topics, ranked by Wikipedia pageviews.
- Or your own topic list, followed in the order you give it.
- Matching headlines per topic from The News API.
- Article thumbnail images, shown alongside headlines (toggle off with `showImages={false}`). A failed image moves to the next headline's image, then back to the last one that loaded.
- A different random pick of the day's top Wikipedia topics (and headline order) on every refresh.
- Single-topic headline lookup.
- Compact card row or full article-list layouts.
- `localStorage` response caching (24 hours, with a week-long stale fallback when a request fails).
- Runs as a standalone Cloudflare Worker, or from a route your own app already serves.
- TypeScript + tsup library scaffold.

## Install

```bash
npm install trending-news-api
```

## Usage

```tsx
import { TrendingNews } from 'trending-news-api';

export default function App() {
  return (
    <TrendingNews
      compact
      maxTopics={8}
      apiEndpoint="https://trending-news-api.your-subdomain.workers.dev"
    />
  );
}
```

Pass `topic` to render headlines for a single topic instead of the daily trending list:

```tsx
<TrendingNews apiEndpoint="https://trending-news-api.your-subdomain.workers.dev" topic="Donald Trump" />
```

Pass `topics` to follow a list of your own instead of the Wikipedia ranking. The order
is yours and is kept; a topic with no headlines right now is still shown, rather than
disappearing from a list the reader chose:

```tsx
<TrendingNews
  apiEndpoint="/api/news/trending"
  topics={['fusion power', 'semiconductor supply chain', 'local elections']}
  compact
/>
```

The list is trimmed, de-duplicated case-insensitively and capped at 20 topics — each one
costs the server a News API search. A compact card built from a custom list labels itself
"Your Topics"; override it with `heading`.

`apiEndpoint` may be a full URL or a path on the current origin (`/api/news/trending`), so a host
app that serves the data itself doesn't have to hardcode its own domain.

The widget renders nothing when `apiEndpoint` is unset, still loading, or errored — safe to drop
into a layout unconditionally.

## Direct API usage

```ts
import { getTrendingNews, getTrendingNewsForTopic } from 'trending-news-api';

const trending = await getTrendingNews({
  apiEndpoint: 'https://trending-news-api.your-subdomain.workers.dev',
});

const topicNews = await getTrendingNewsForTopic('Donald Trump', {
  apiEndpoint: 'https://trending-news-api.your-subdomain.workers.dev',
});

const mine = await getTrendingNews({
  apiEndpoint: '/api/news/trending',
  topics: ['fusion power', 'shipping'],
});
```

## Build

```bash
npm install
npm run build
```

## The worker backend

`worker/index.ts` is a Cloudflare Worker that:

- Fetches yesterday's top Wikipedia pages by pageviews (Wikimedia REST API), filtering out
  non-article pages (`Main_Page`, `Special:`, `Wikipedia:`, etc).
- For each page, searches The News API for matching headlines.
- Exposes:
  - `GET /` — trending topics with headline counts and articles (`?limit=` topics, default 25,
    capped at 50).
  - `GET /?topic=...` — headlines for a specific topic.
  - `GET /?topics=a,b,c` — headlines for a named list of topics, in that order, instead of
    the Wikipedia ranking (capped at 20; `?topic=` wins if both are given).
  - `GET /?source=hckrnews` — the Hacker News front page, scraped from
    [hckrnews.com](https://hckrnews.com/) (`?limit=` stories, default 30, capped at 60). Each
    story comes back as its own topic (named after its domain) with title, link, points,
    comments and the discussion link, plus `image_url`: the linked article's `og:image` /
    `twitter:image`, looked up server-side so the widget has a thumbnail on first render.
    `?images=0` skips the image lookups. Needs no News API key. Hosts that must not bundle
    cheerio can import `trending-news-api/server/hckrnews` for this path alone.

  - `GET /?source=hckr` — "hckr news": the top stories on [hckrnews.com](https://hckrnews.com/)
    by points (`?limit=` stories, default 20, capped at 50). The page is server-rendered, so the
    handler fetches the HTML and parses it with cheerio; there is no JSON endpoint behind it.
    Dead rows, jobs, link-less rows and duplicates are dropped, then the rest are ranked by points
    (newest first on a tie). Entries carry title, link, source domain, points, comments, the
    discussion URL and when they were posted; there are no images. The parsed page is cached in
    memory for five minutes, and a stale copy is served if a refresh fails. Needs no News API key.

  - `GET /?source=current-events` — the dated news summaries on Wikipedia's
    [Portal:Current events](https://en.wikipedia.org/wiki/Portal:Current_events) (`?limit=` stories,
    default 25, capped at 80), parsed with cheerio. Each story of each day ("Russian invasion of
    Ukraine", or the category such as "Disasters and accidents" when an event has no story) is one
    topic; its articles are the event sentences, linked to their first source, with the source names
    ("Reuters, AP") and the day as `published_at`. No images. The parsed page is cached in memory
    for ten minutes, and a stale copy is served if a refresh fails. Needs no News API key.

On the client, pass `source="hckrnews"`, `source="hckr"` or `source="current-events"` to `<TrendingNews />` (or
`getTrendingNews`) to use them; the widget also warms each lead image in the browser cache as soon
as the list arrives.

#### Choosing a provider

`NEWS_PROVIDERS` is the registry the settings cog is built from: each entry has an `id`, a `label`,
a `description` and a `fetch` function returning the common `NewsArticle` shape (`title`, `url`,
`source`, `points`, `comments`, `discussionUrl`, `publishedAt`, ...). `readNewsProvider()` and
`writeNewsProvider(id)` keep the choice in `localStorage` under `trendingNewsSource` and fire
`client-config-changed`. Give `<TrendingNews compact headerActions={...} />` a menu to get the cog
slot, a loading state and an error state with a Retry button; the default provider stays
`trending`.

Topics with no matching headlines are dropped from the *daily* list, so it looks at up to twice
as many Wikipedia entries as topics requested and stops once the quota is filled. A named topic
is never dropped — a reader who asked for it should see that it is quiet, not lose the row.
Searches run five at a time either way.

### Deploying the worker

```bash
cd packages/widgets/trending-news-api
npm run worker:deploy
npx wrangler secret put THE_NEWS_API_KEY --config worker/wrangler.jsonc
```

Use the resulting `*.workers.dev` URL (or a custom route) as `apiEndpoint`.

### Serving it from your own app instead

`trending-news-api/server` is the same request handler the worker runs, with no React and no DOM
in it, so an app that already has a backend can serve the widget from one of its own routes and
skip the second deployment. QwkSearch does this at `/api/news/trending` — see
`apps/qwksearch-web/lib/news/trending.ts`.

```ts
// e.g. app/api/news/trending/route.ts
import { handleTrendingNewsRequest } from 'trending-news-api/server';

export const GET = (request: Request) =>
  handleTrendingNewsRequest(request, { apiKey: process.env.THE_NEWS_API_KEY });
```

The individual steps are exported too, for a route that wants to cache or reshape the data:
`getTrendingTopics({ apiKey, limit, date })`, `getTopicHeadlines(topic, { apiKey })`,
`fetchWikipediaTopPages(date, limit)` and `searchNewsForTopic(apiKey, query, limit)`. Each takes an
optional `fetchImpl` so it can be tested without network access.

## Caching

`getTrendingNews` / `getTrendingNewsForTopic` cache each response in `localStorage` for 24
hours, keyed by the exact request URL (which includes `limit`). The one exception is the daily
ranking (no `topic`/`topics`): the server draws a fresh random sample on every request
(`sampleTrendingResponse`, from a pool of 3× `limit` topics), so the client always asks the server
and uses its stored copy only as the failure fallback. A host app that caches the pool passes
`sample: false` to `handleTrendingNewsRequest` and samples after its cache. The window matches the data: the
topic ranking is a single UTC day's pageviews, so a response fetched this morning is still exactly
true this evening. Call `clearTrendingNewsCache()` to evict everything (e.g. in tests). The cache is
a no-op in non-browser environments (SSR) or when `localStorage` is unavailable/full.

A cached response stays readable for a week after it expires, and is returned instead of an error
when a request fails — a 502 from an exhausted News API key, a dropped connection or an offline
tab. Yesterday's headlines render; the widget does not disappear.

## Notes

- Wikimedia's Pageviews API powers the trending topic list.
- The News API (thenewsapi.com) powers the headlines — you'll need a free or paid API key.
- Upstream calls have an 8s timeout and retry up to 3 times with backoff on rate limits (429), 5xx
  and network failures. A rejected or exhausted token is not retried — it would cost three times
  the quota to reach the same answer.
- A News API failure answers `502` with a `kind` of `auth`, `rate_limit` or `upstream`. A host app
  that caches the response should treat that as "serve whatever you had", not "show an error".
