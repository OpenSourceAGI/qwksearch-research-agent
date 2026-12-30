import { describe, expect, it } from 'vitest';
import {
  dailyChartPoints,
  hourlyChartPoints,
  labelIndexes,
  nearestIndex,
  temperatureDomain,
  xAt,
  yPrecip,
} from '../src/lib/chart';
import type { DailyWeather, HourlyWeather } from '../src/types';

const hours: HourlyWeather[] = [
  { time: '2024-01-01T12:00', temperature: 72, weatherCode: 0, icon: 'sun', precipitationProbability: 0 },
  { time: '2024-01-01T13:00', temperature: 74, weatherCode: 61, icon: 'cloud-showers', precipitationProbability: 40 },
  { time: '2024-01-01T14:00', temperature: 70, weatherCode: 3, icon: 'clouds' },
];

const days: DailyWeather[] = [
  { date: '2024-01-01', min: 55, max: 79, weatherCode: 0, icon: 'sun', precipitationProbabilityMax: 10 },
  { date: '2024-01-02', min: 58, max: 80, weatherCode: 95, icon: 'cloud-bolt', precipitationProbabilityMax: 70 },
];

describe('hourlyChartPoints', () => {
  it('plots the requested hours with temperature and precipitation', () => {
    const points = hourlyChartPoints(hours, 2);
    expect(points).toHaveLength(2);
    expect(points[0]).toMatchObject({ key: '2024-01-01T12:00', temperature: 72, precipitation: 0 });
    expect(points[1]).toMatchObject({ temperature: 74, precipitation: 40 });
  });

  it('leaves precipitation unset when the provider omitted it', () => {
    expect(hourlyChartPoints(hours, 3)[2].precipitation).toBeUndefined();
  });
});

describe('dailyChartPoints', () => {
  it('uses the daily high, low and peak rain chance', () => {
    const points = dailyChartPoints(days);
    expect(points[1]).toMatchObject({
      key: '2024-01-02',
      temperature: 80,
      temperatureLow: 58,
      precipitation: 70,
    });
    expect(points[1].label).toMatch(/Tue/);
  });
});

describe('chart geometry', () => {
  it('pads a varying temperature series and opens a flat one', () => {
    expect(temperatureDomain(hourlyChartPoints(hours, 2)).min).toBeLessThan(72);
    expect(temperatureDomain(hourlyChartPoints(hours, 2)).max).toBeGreaterThan(74);
    const flat = hourlyChartPoints(
      hours.map((hour) => ({ ...hour, temperature: 60 })),
      3
    );
    expect(temperatureDomain(flat)).toEqual({ min: 58, max: 62 });
  });

  it('maps precipitation onto a fixed 0-100 scale', () => {
    expect(yPrecip(100)).toBeLessThan(yPrecip(0));
    expect(yPrecip(0)).toBeGreaterThan(yPrecip(50));
  });

  it('picks the nearest hour under the pointer', () => {
    expect(nearestIndex(xAt(0, 5), 5)).toBe(0);
    expect(nearestIndex(xAt(4, 5), 5)).toBe(4);
    expect(nearestIndex(xAt(2, 5), 5)).toBe(2);
  });

  it('thins axis labels on a long series', () => {
    expect(labelIndexes(4)).toEqual([0, 1, 2, 3]);
    const labels = labelIndexes(24);
    expect(labels[0]).toBe(0);
    expect(labels.at(-1)).toBe(23);
    expect(labels.length).toBeLessThanOrEqual(6);
  });
});
