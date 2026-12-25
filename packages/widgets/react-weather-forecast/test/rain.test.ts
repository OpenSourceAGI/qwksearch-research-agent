import { describe, expect, it } from 'vitest';
import { formatRainOutlook, getRainOutlook } from '../src/lib/rain';
import type { HourlyWeather } from '../src/types';

// Hourly entries from 2024-06-01T08:00 (local, UTC zone), one per chance given.
function hours(chances: number[], codes: Record<number, number> = {}): HourlyWeather[] {
  return chances.map((chance, index) => ({
    time: `2024-06-01T${String(8 + index).padStart(2, '0')}:00`,
    temperature: 70,
    weatherCode: codes[index] ?? 3,
    icon: 'clouds',
    precipitationProbability: chance,
  }));
}

// 08:20 in UTC, so the 08:00 entry is the current hour.
const NOW = new Date('2024-06-01T08:20:00Z');

describe('getRainOutlook', () => {
  it('returns null when no rain is in the outlook', () => {
    expect(getRainOutlook(hours(Array(14).fill(5)), NOW, 'UTC')).toBeNull();
    expect(formatRainOutlook(null)).toBeUndefined();
  });

  it('lists only windows above 10% and says when rain is coming', () => {
    //            now 1h  2h  3h  4h ...
    const outlook = getRainOutlook(hours([0, 5, 20, 60, 70, 40, 10, 0, 0, 0, 0, 0, 0, 0]), NOW, 'UTC');
    expect(outlook?.raining).toBe(false);
    expect(outlook?.windows).toEqual([
      { hours: 3, chance: 20 },
      { hours: 5, chance: 70 },
      { hours: 10, chance: 70 },
    ]);
    expect(outlook?.event).toEqual({ type: 'start', inHours: 3, chance: 60 });
    expect(formatRainOutlook(outlook)).toBe(
      'Rain likely in 3 hours (60%)\nChance of rain:\n  next 3 hours: 20%\n  next 5 hours: 70%\n  next 10 hours: 70%'
    );
  });

  it('says rain is coming up to 12 hours ahead', () => {
    const chances = Array(14).fill(0);
    chances[12] = 55;
    const outlook = getRainOutlook(hours(chances), NOW, 'UTC');
    expect(outlook?.windows).toEqual([]);
    expect(outlook?.event).toEqual({ type: 'start', inHours: 12, chance: 55 });
  });

  it('says when current rain will end', () => {
    const outlook = getRainOutlook(hours([90, 80, 70, 30, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0]), NOW, 'UTC', {
      weatherCode: 63,
      rain: 1.2,
    });
    expect(outlook?.raining).toBe(true);
    expect(outlook?.event).toEqual({ type: 'end', inHours: 3 });
    expect(formatRainOutlook(outlook)?.split('\n')[0]).toBe('Rain should end in 3 hours');
  });

  it('says rain continues when it does not stop within 12 hours', () => {
    const outlook = getRainOutlook(hours(Array(14).fill(80)), NOW, 'UTC');
    expect(outlook?.event).toEqual({ type: 'continues', hours: 12 });
  });

  it('starts from the hour covering now, not the first entry', () => {
    // At 10:30 the first two entries are in the past.
    const outlook = getRainOutlook(hours([90, 90, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), new Date('2024-06-01T10:30:00Z'), 'UTC');
    expect(outlook).toBeNull();
  });
});
