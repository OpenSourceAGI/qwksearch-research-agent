---
name: weather-forecast
description: Guide to react-weather-forecast (packages/widgets/react-weather-forecast, published as use-weather-forecast), the Open-Meteo weather widget — getWeatherForecast and its location resolution (explicit coordinates, a geo Worker, or ipwho.is), getClientLocation, the useWeatherForecast hook, the WeatherForecast component and its compact mode, the full-card temperature and precipitation chart with hover tooltips, the WMO-code-to-icon mapping, the 12-hour location cache and 30-minute forecast cache in localStorage, and the bundled Cloudflare geo Worker. Use when embedding or restyling the weather widget, when it resolves the wrong location or rate-limits (429), when adding a weather condition or icon, or when deploying the geo Worker.
---

# Working With react-weather-forecast

Directory `packages/widgets/react-weather-forecast`; the npm name is **`use-weather-forecast`**
— mind the mismatch when adding it as a dependency. Forecast data comes from
[Open-Meteo](https://open-meteo.com) (no API key), and the location comes from IP
geolocation.

## Setup

```tsx
import { WeatherForecast, useWeatherForecast, getWeatherForecast } from "use-weather-forecast";

<WeatherForecast compact temperatureUnit="celsius" windSpeedUnit="kmh" />
<WeatherForecast latitude={40.7} longitude={-74} />               // skip geolocation
<WeatherForecast geoEndpoint="https://geo.you.workers.dev" />     // use the bundled worker
```

Peers: `react`, `react-dom`. No key, no bundled data.

## Location resolution, in order

0. **A location resolved in the last 12 hours** → reused from `localStorage`, no request
   at all. This is checked first, before anything below, and is why the widget does not
   re-resolve on every refresh. `cacheLocation={false}` / `{ cache: false }` skips it.
1. **`latitude` + `longitude`** given → used directly, no lookup.
2. **`geoEndpoint`** set → `GET {geoEndpoint}` (plus `?ip=` when `ip` is given). That is
   the bundled `worker/geo-worker.ts`, which uses Cloudflare's own `request.cf` geo data
   for the caller and falls back to the public lookups only for an explicit `ip`.
3. Otherwise → **`https://ipwho.is/?rate=1`** directly from the browser, then ipapi.co,
   get.geojs.io and freeipapi.com behind it. (`rate=1` asks ipwho.is to report the quota
   it has left alongside the location.)

Option 3 is the default and is the usual source of trouble: every free IP lookup is
1,000 requests/day against a quota a browser call shares with everyone on the domain,
and calling one from the client exposes the visitor to a third party. Deploy the worker
(`bun run worker:deploy`) and pass `geoEndpoint` for anything real — Cloudflare's edge
geo costs no quota and involves no third party at all.

A lookup is repeated before the chain moves on — `getClientLocation(geoEndpoint, ip,
{ attempts, retryDelay })`, 2 tries per provider with a 500ms, then 1s wait by default —
because a worker can drop a request while it cold-starts. **A rate-limited provider is
the exception: it is not retried while another provider is left to ask**, since a daily
quota will not come back in 500ms and the retry only spends more of it. The last
provider in the chain, having nowhere to move on to, still retries. Only after every
provider has failed does an error reach the caller, listing what each one said.

`browser` (the device's own geolocation) is bundled as a provider but is **not** in the
default chain — requesting it raises the permission prompt. Put it first explicitly
(`geoProviders={['browser', 'ipwho']}`) where asking is expected.

## Options and shapes

| Option | Default | Meaning |
| --- | --- | --- |
| `latitude` / `longitude` | — | Explicit coordinates; both required to skip geolocation |
| `location` | — | `Partial<WeatherLocation>`; its `timezone` overrides Open-Meteo's `auto` |
| `locations` | — | `WeatherLocationInput[]` for a multi-location widget |
| `geoEndpoint`, `ip` | — | See above |
| `forecastDays` | `5` | |
| `forecastHours` | `24` | |
| `temperatureUnit` | `"fahrenheit"` | or `"celsius"` |
| `windSpeedUnit` | `"mph"` | or `"kmh"`, `"ms"`, `"kn"` |
| `reloadAttempts` | `2` | Whole reloads after a load that failed on every provider; `0` shows the error at once |
| `reloadDelay` | `3000` | Milliseconds before the first reload, doubling after that |

The component adds `className`, `style`, `compact`, `showSunTimes` (default `true`) and `showChart` (default `true`).

`compact` is a single fluid row, 36px tall (`COMPACT_ROW_HEIGHT`): place, current
temperature and the °F / °C switch, today's range, wind, clock and zone, the next sunrise
or sunset, the next three days, then the date pushed to the right. The row is a wrapping flex container of fixed
height with `overflow: hidden`, and every cell is one row tall, so when the container is
too narrow the trailing cells wrap onto a clipped second line — whole items drop off the
end (date first, then the later days) instead of the card growing. Order the cells by
priority for that reason. On the qwksearch homepage it sits below the chat input and the
other widgets, so never let it grow a second line; trim or reorder content instead.

The **full** card also draws a forecast chart (`src/components/WeatherChart.tsx`) from
the same hourly and daily arrays the rest of the card uses — live Open-Meteo (or a
fallback provider), never hardcoded sample numbers. **Hours** plots each hour's
temperature as a line and precipitation chance as bars; **Days** plots daily high and
low plus the day's peak rain chance. Hovering (or arrow-keying) a time shows a tooltip
with that step's time, temperature and precipitation risk. `showChart={false}` hides
it. The compact card never includes the chart, so the homepage row stays 36px.

Sunrise and sunset come from `src/lib/sun.ts`, computed on the device with `suncalc` from
`data.location.latitude/longitude` (no request, so every provider and cached forecast gets
them). `getSunTimes(date, lat, lng)` returns `{ sunrise, sunset }` as `Date | null` — SunCalc's
Invalid Date on a polar day or night becomes `null`. `getNextSunEvent(now, lat, lng)` searches
the solar days around `now` and returns the earliest future event (`{ type, time }`), or `null`
when none happens within two days. `getDaySunTimes('YYYY-MM-DD', lat, lng, timeZone)` reads the
day at **local noon in that zone** (`localNoon`, solar noon from the longitude if the zone is
unknown) — never a fixed UTC hour, which lands on the wrong day somewhere. Times are formatted
with `Intl.DateTimeFormat` in `data.location.timezone`. The full card shows the next two events
(the first bold, with a countdown) and `↑/↓` per daily row; the compact card shows only the next
event. `showSunTimes={false}` hides all of it.

Rain outlook comes from `src/lib/rain.ts`. `getRainOutlook(hourly, now, timeZone, current)`
starts at the hourly entry covering `now` (naive local strings compared to
`toZonedIsoMinutes(now, zone)`), lists the peak chance over the next 1/2/3/5/10 hours when it is
above 10%, and finds when rain reaches 50% (`start`) or, if it is raining now (current rain,
showers, a wet WMO code, or ≥50% this hour), when it drops below (`end`) within 12 hours. It
returns `null` when none of that applies. `formatRainOutlook` turns it into the multi-line hover
text set as the current weather icon's SVG `<title>` (both layouts) and as the compact rain
badge's `title`; with no outlook the icon keeps `Current weather`. The component always fetches
at least 13 hourly entries so the 12-hour look-ahead has data.

Data: `WeatherForecastData { location, current, hourly[], daily[] }` with
`CurrentWeather { time, temperature, weatherCode, icon, isDay?, rain?, showers?,
snowfall?, windSpeed? }`, `HourlyWeather` (adds `precipitationProbability`) and
`DailyWeather`. `WeatherCondition` is the icon union — `sun`, `cloud-sun`, `clouds`,
`cloud-fog`, `cloud-drizzle`, `cloud-showers`, `cloud-showers-heavy`, `cloud-sleet`,
`cloud-snow`, `snowflake`, `cloud-bolt`, `cloud-hail`.

## The transport, and the `?` trap

Every request goes through `grabJson` in `src/api/http.ts`, which wraps
[`grab-url`](https://npmx.dev/package/grab-url) and adds the labelled error, the status
classification and the backoff. One thing in there is not incidental:

> **`grabJson` hands grab-url a bare path and passes the query as grab-url options.**
> Never build a URL with a query string and hand the whole thing over.

grab-url destructures the options it knows and turns **everything left** into the GET
query string, which it concatenates onto the path. So a path that already carries a `?`
comes back with two of them, and the last real parameter value silently swallows the
leftover option:

```text
...&daily=temperature_2m_max%2Cwind_speed_10m_max?retryAttempts=0
```

Open-Meteo reads that as an unknown `daily` variable and answers `400 Bad Request`. That
was the cause of `Error: Weather request failed: 400 Bad Request` — on every weather
provider, every call, since all four build a query. The geolocation lookups were
unaffected because their URLs have no query of their own for the stray `?` to collide
with, which is exactly why the widget could report a location and still never show a
forecast.

`splitUrl` now separates the two halves so grab-url writes the single `?` itself, and
`test/wire-url.test.ts` drives the real grab-url against a local server to assert the URL
that actually arrives. Mocking grab-url cannot catch this class of bug — the mock is
handed a perfectly good URL and never composes the query.

## Falling back

Three layers, tried in this order before an error reaches the user:

1. **Query shapes**, per Open-Meteo endpoint: the full variable list, then only the
   variables every model supports, then that without `forecast_hours` and with
   `timezone=auto`. Only a query the endpoint called invalid (a 400) shrinks; a rate
   limit or an unreachable host goes straight to the next provider. The units are never
   dropped — a Celsius body read as Fahrenheit renders a plausible, wrong temperature.
2. **Providers**: `open-meteo` → `open-meteo-gfs` → `met-no` → `wttr`, then a stale cache
   entry up to a day old (`allowStaleCache`).
3. **Whole reloads** from `useWeatherForecast`: `reloadAttempts` more tries with a
   growing pause. It stays in the loading state in between, so the widget renders nothing
   for a few seconds rather than flashing an error it is about to recover from.

## Recipes

**Icons.** Open-Meteo returns a numeric WMO `weather_code`; `getWeatherIcon` (in
`src/weatherCodes.ts`) maps it to a `WeatherCondition`, and `<WeatherIcon>` renders it.
Add a condition in both places.

**Caching.** Two caches in `localStorage`, both under the prefix
`weather-forecast-cache:`.

- **Location, 12 hours** (`…:location:`, keyed by endpoint + ip). Reused before any
  lookup is attempted. This is the one that matters for a `429`: the forecast cache is
  keyed by coordinates, so it can only be consulted *after* the location is known, which
  means an uncached location costs an IP lookup on every single refresh. Tune with
  `cacheLocation` / `locationCacheTtl`; empty with `clearCachedLocations()`.
- **Forecast, 30 minutes**, keyed by the request (location + units + range + timezone),
  then kept a further day as the stale-fallback entry. Any option that changes the URL is
  a different entry.

`clearWeatherForecastCache()` clears both.

**Timezones.** `timezone` defaults to `auto` (Open-Meteo infers it from the
coordinates). The component formats times with `Intl.DateTimeFormat` in that zone and
falls back to the browser's zone when the string is missing or invalid.

## Troubleshooting

| Symptom | Cause → fix |
| --- | --- |
| The package isn't found as `react-weather-forecast` | The npm name is `use-weather-forecast`. |
| Wrong city, or the datacenter's location | IP geolocation resolved the server or a VPN exit. Pass explicit coordinates, or use `geoEndpoint` so Cloudflare's edge geo is used. |
| `ipwho.is lookup failed: …` / `ipapi.co lookup failed: …` | Rate-limited or blocked, and every provider behind it failed too. Deploy the geo worker and set `geoEndpoint`. |
| `429 Too Many Requests` from a lookup, repeatedly | The daily quota is shared by everyone on the domain. Check that the location cache is not disabled (`cacheLocation={false}`, or a caller passing `cache: false`), and that nothing is resolving the location outside this package on every render. Then deploy the worker. |
| `Geolocation worker lookup failed: <status>` | The endpoint is wrong or not deployed. |
| `Invalid weather response` | Open-Meteo replied without `current`/`hourly`/`daily` — usually invalid coordinates (only one of lat/lon given, so the pair was ignored). |
| `Weather request failed: 400 Bad Request` | A malformed URL, not a malformed query. Check that nothing hands grab-url a path with a `?` on it — see the `?` trap above — then that the coordinates and timezone survived `src/lib/validate.ts`. |
| The widget shows nothing for a few seconds after a failure | `useWeatherForecast` is reloading; that is the point. `reloadAttempts={0}` surfaces the error immediately instead. |
| Stale data after changing units | Different units → different URL → different cache key, but an unchanged URL keeps its 30-minute entry. `clearWeatherForecastCache()`. |
| Times are in the wrong zone | Pass `location.timezone`, or let `auto` do its job — do not set a zone that disagrees with the coordinates. |
| SSR errors | The component is client-side and the cache guards on `typeof window`; mark the host boundary `'use client'`. |
| An unknown weather code renders no icon | Add the WMO code to `weatherCodes.ts` and, if needed, a new `WeatherCondition` plus its SVG. |
| Worker commands can't find a config | Use the `worker:*` scripts, which pass `--config worker/wrangler.jsonc`. |
