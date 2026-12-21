import type { CurrentWeather, HourlyWeather } from '../types';
import { toZonedIsoMinutes } from './time';

/** Look-ahead windows, in hours, whose peak chance of rain is listed. */
export const RAIN_OUTLOOK_WINDOWS = [1, 2, 3, 5, 10] as const;
/** A window is listed only when its peak chance is above this percentage. */
export const RAIN_OUTLOOK_MIN_CHANCE = 10;
/** Chance, in percent, at which rain counts as "likely" for start / end times. */
export const RAIN_LIKELY_CHANCE = 50;
/** How far ahead, in hours, the start or end of rain is looked for. */
export const RAIN_EVENT_HORIZON_HOURS = 12;

export type RainOutlookWindow = {
  /** Length of the window, starting with the current hour. */
  hours: number;
  /** Highest chance of precipitation in the window, in percent. */
  chance: number;
};

export type RainOutlookEvent =
  /** Not raining now; rain becomes likely `inHours` from now. */
  | { type: 'start'; inHours: number; chance: number }
  /** Raining now; it becomes unlikely `inHours` from now. */
  | { type: 'end'; inHours: number }
  /** Raining now and still likely for the whole horizon. */
  | { type: 'continues'; hours: number };

export type RainOutlook = {
  /** Whether it is raining (or rain is likely) right now. */
  raining: boolean;
  /** Windows whose peak chance is above `RAIN_OUTLOOK_MIN_CHANCE`. */
  windows: RainOutlookWindow[];
  event?: RainOutlookEvent;
};

// WMO codes for drizzle, rain, freezing rain, showers and thunderstorms.
function isWetCode(code: number | undefined): boolean {
  if (typeof code !== 'number') return false;
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99);
}

function hoursLabel(hours: number): string {
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

/**
 * Index of the hourly entry covering `now`: the last one whose naive local
 * timestamp is not after the current local time. Hourly times are naive local
 * strings in the forecast's zone, so they compare as strings.
 */
function currentHourIndex(hourly: HourlyWeather[], now: Date, timezone?: string): number {
  const nowLocal = toZonedIsoMinutes(now, timezone);
  let index = 0;
  for (let i = 0; i < hourly.length; i++) {
    if (hourly[i].time.slice(0, 16) <= nowLocal) index = i;
    else break;
  }
  return index;
}

/**
 * Works out the short-term rain outlook from the hourly forecast: the peak
 * chance of rain over the next 1, 2, 3, 5 and 10 hours, and when rain is
 * likely to start (or, if it is already raining, to stop) within 12 hours.
 *
 * Returns `null` when there is nothing worth saying: no window above 10% and
 * no likely rain in the next 12 hours.
 */
export function getRainOutlook(
  hourly: HourlyWeather[],
  now: Date = new Date(),
  timezone?: string,
  current?: Pick<CurrentWeather, 'rain' | 'showers' | 'weatherCode'>
): RainOutlook | null {
  if (!hourly || hourly.length === 0) return null;
  const upcoming = hourly.slice(currentHourIndex(hourly, now, timezone));
  const chance = (hour: HourlyWeather | undefined) =>
    typeof hour?.precipitationProbability === 'number' ? hour.precipitationProbability : 0;
  const isLikely = (hour: HourlyWeather) => chance(hour) >= RAIN_LIKELY_CHANCE;

  const raining =
    (current?.rain ?? 0) > 0 || (current?.showers ?? 0) > 0 || isWetCode(current?.weatherCode) || isLikely(upcoming[0]);

  const windows: RainOutlookWindow[] = [];
  for (const hours of RAIN_OUTLOOK_WINDOWS) {
    const slots = upcoming.slice(0, hours);
    // A window the forecast does not reach would only repeat a shorter one.
    if (slots.length < hours) break;
    const peak = Math.max(...slots.map(chance));
    if (peak > RAIN_OUTLOOK_MIN_CHANCE) windows.push({ hours, chance: peak });
  }

  let event: RainOutlookEvent | undefined;
  const horizon = upcoming.slice(1, RAIN_EVENT_HORIZON_HOURS + 1);
  if (raining) {
    const stop = horizon.findIndex((hour) => !isLikely(hour) && !isWetCode(hour.weatherCode));
    if (stop >= 0) event = { type: 'end', inHours: stop + 1 };
    else if (horizon.length > 0) event = { type: 'continues', hours: horizon.length };
  } else {
    const start = horizon.findIndex(isLikely);
    if (start >= 0) event = { type: 'start', inHours: start + 1, chance: chance(horizon[start]) };
  }

  if (!raining && windows.length === 0 && !event) return null;
  return { raining, windows, event };
}

/** One-line summary of when rain starts or stops, e.g. "Rain likely in 3 hours (60%)". */
export function describeRainEvent(outlook: RainOutlook): string | undefined {
  const { event } = outlook;
  if (!event) return outlook.raining ? 'Raining now' : undefined;
  if (event.type === 'start') return `Rain likely in ${hoursLabel(event.inHours)} (${event.chance}%)`;
  if (event.type === 'end') return `Rain should end in ${hoursLabel(event.inHours)}`;
  return `Rain likely to continue for the next ${hoursLabel(event.hours)}`;
}

/** Multi-line hover text for the rain outlook, or `undefined` when there is none. */
export function formatRainOutlook(outlook: RainOutlook | null): string | undefined {
  if (!outlook) return undefined;
  const lines: string[] = [];
  const summary = describeRainEvent(outlook);
  if (summary) lines.push(summary);
  if (outlook.windows.length > 0) {
    lines.push('Chance of rain:');
    for (const window of outlook.windows) lines.push(`  next ${hoursLabel(window.hours)}: ${window.chance}%`);
  }
  return lines.length > 0 ? lines.join('\n') : undefined;
}
