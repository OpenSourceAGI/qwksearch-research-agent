import type { DailyWeather, HourlyWeather } from '../types';

/** One plotted forecast step: an hour or a calendar day. */
export type ChartPoint = {
  key: string;
  /** Short axis label, e.g. `3 PM` or `Tue`. */
  label: string;
  /** Tooltip heading, e.g. `Tue, Jan 2, 3 PM` or `Tue, Jan 2`. */
  tooltipTime: string;
  temperature: number;
  /** Daily low; omitted for hourly points. */
  temperatureLow?: number;
  /** Chance of precipitation, 0-100. Missing when the provider omitted it. */
  precipitation?: number;
};

export type ChartBox = {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export const CHART_BOX: ChartBox = {
  width: 640,
  height: 188,
  left: 40,
  right: 40,
  top: 12,
  bottom: 28,
};

function parseHourInstant(time: string): Date {
  return new Date(time);
}

function parseCalendarDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return new Date(date);
  return new Date(year, month - 1, day);
}

/** Hourly points for the first `count` entries, labelled in the viewer's locale. */
export function hourlyChartPoints(hourly: HourlyWeather[], count: number): ChartPoint[] {
  return hourly.slice(0, Math.max(0, count)).map((hour) => {
    const instant = parseHourInstant(hour.time);
    return {
      key: hour.time,
      label: instant.toLocaleTimeString([], { hour: 'numeric' }),
      tooltipTime: instant.toLocaleString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
      }),
      temperature: hour.temperature,
      precipitation: hour.precipitationProbability,
    };
  });
}

/** Daily points: high as the temperature line, low as a second series, peak rain chance as bars. */
export function dailyChartPoints(daily: DailyWeather[]): ChartPoint[] {
  return daily.map((day) => {
    const instant = parseCalendarDate(day.date);
    return {
      key: day.date,
      label: instant.toLocaleDateString([], { weekday: 'short' }),
      tooltipTime: instant.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }),
      temperature: day.max,
      temperatureLow: day.min,
      precipitation: day.precipitationProbabilityMax,
    };
  });
}

/** Inclusive temperature range with a little padding so a flat series still has height. */
export function temperatureDomain(points: ChartPoint[]): { min: number; max: number } {
  const values = points.flatMap((point) =>
    point.temperatureLow === undefined ? [point.temperature] : [point.temperature, point.temperatureLow]
  );
  if (values.length === 0) return { min: 0, max: 1 };
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 2;
    max += 2;
  } else {
    const pad = (max - min) * 0.12;
    min -= pad;
    max += pad;
  }
  return { min, max };
}

export function plotWidth(box: ChartBox = CHART_BOX): number {
  return box.width - box.left - box.right;
}

export function plotHeight(box: ChartBox = CHART_BOX): number {
  return box.height - box.top - box.bottom;
}

/** X of point `index` in SVG units. A single point sits in the middle of the plot. */
export function xAt(index: number, count: number, box: ChartBox = CHART_BOX): number {
  if (count <= 1) return box.left + plotWidth(box) / 2;
  return box.left + (index / (count - 1)) * plotWidth(box);
}

export function yTemp(value: number, domain: { min: number; max: number }, box: ChartBox = CHART_BOX): number {
  const span = domain.max - domain.min || 1;
  return box.top + ((domain.max - value) / span) * plotHeight(box);
}

/** Precipitation uses a fixed 0-100% scale so bars stay comparable across days. */
export function yPrecip(percent: number, box: ChartBox = CHART_BOX): number {
  const clamped = Math.min(100, Math.max(0, percent));
  return box.top + ((100 - clamped) / 100) * plotHeight(box);
}

/** Nearest point index for an SVG x coordinate. */
export function nearestIndex(svgX: number, count: number, box: ChartBox = CHART_BOX): number {
  if (count <= 1) return 0;
  const t = (svgX - box.left) / plotWidth(box);
  return Math.max(0, Math.min(count - 1, Math.round(t * (count - 1))));
}

/** Polyline `points` attribute for a temperature series. */
export function temperaturePolyline(
  points: ChartPoint[],
  domain: { min: number; max: number },
  pick: (point: ChartPoint) => number | undefined = (point) => point.temperature,
  box: ChartBox = CHART_BOX
): string {
  return points
    .map((point, index) => {
      const value = pick(point);
      if (value === undefined) return null;
      return `${xAt(index, points.length, box)},${yTemp(value, domain, box)}`;
    })
    .filter((pair): pair is string => pair !== null)
    .join(' ');
}

/** Which x-axis labels to draw so a long series stays readable. */
export function labelIndexes(count: number, maxLabels = 6): number[] {
  if (count <= 0) return [];
  if (count <= maxLabels) return Array.from({ length: count }, (_, i) => i);
  const step = (count - 1) / (maxLabels - 1);
  const indexes = new Set<number>();
  for (let i = 0; i < maxLabels; i++) indexes.add(Math.round(i * step));
  return [...indexes].sort((a, b) => a - b);
}
