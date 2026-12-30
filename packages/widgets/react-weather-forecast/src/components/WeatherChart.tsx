import React, { useId, useMemo, useState } from 'react';
import type { DailyWeather, HourlyWeather, TemperatureUnit } from '../types';
import {
  CHART_BOX,
  dailyChartPoints,
  hourlyChartPoints,
  labelIndexes,
  nearestIndex,
  plotHeight,
  plotWidth,
  temperatureDomain,
  temperaturePolyline,
  xAt,
  yPrecip,
  yTemp,
  type ChartPoint,
} from '../lib/chart';

type Period = 'hours' | 'days';

type Props = {
  hourly: HourlyWeather[];
  daily: DailyWeather[];
  forecastHours: number;
  temperatureUnit: TemperatureUnit;
};

const TEMP_COLOR = '#ea580c';
const TEMP_LOW_COLOR = '#fb923c';
const PRECIP_COLOR = '#2563eb';
const GRID = '#e5e7eb';
const MUTED = '#6b7280';

function unitMark(unit: TemperatureUnit): string {
  return unit === 'celsius' ? '°C' : '°F';
}

function formatTemp(value: number, unit: TemperatureUnit): string {
  return `${Math.round(value)}${unitMark(unit)}`;
}

function precipLabel(value: number | undefined): string {
  return value === undefined ? '—' : `${Math.round(value)}%`;
}

function tooltipLines(point: ChartPoint, unit: TemperatureUnit): string[] {
  const lines = [point.tooltipTime];
  if (point.temperatureLow !== undefined) {
    lines.push(`High ${formatTemp(point.temperature, unit)} / Low ${formatTemp(point.temperatureLow, unit)}`);
  } else {
    lines.push(`Temperature ${formatTemp(point.temperature, unit)}`);
  }
  lines.push(`Precipitation risk ${precipLabel(point.precipitation)}`);
  return lines;
}

/**
 * Dual-axis forecast chart: temperature as a line (plus daily lows) and
 * precipitation chance as bars. Hovering a time shows that step's values.
 */
export function WeatherChart({ hourly, daily, forecastHours, temperatureUnit }: Props) {
  const reactId = useId();
  const [period, setPeriod] = useState<Period>('hours');
  const [active, setActive] = useState<number | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

  const points = useMemo(
    () => (period === 'hours' ? hourlyChartPoints(hourly, forecastHours) : dailyChartPoints(daily)),
    [period, hourly, daily, forecastHours]
  );

  if (points.length === 0) return null;

  const domain = temperatureDomain(points);
  const box = CHART_BOX;
  const plotBottom = box.top + plotHeight(box);
  const ticks = labelIndexes(points.length);
  const activePoint = active !== null ? points[active] : null;
  const hasLows = period === 'days' && points.some((point) => point.temperatureLow !== undefined);

  const activateFromEvent = (event: React.MouseEvent<SVGSVGElement> | React.PointerEvent<SVGSVGElement>) => {
    const svg = event.currentTarget;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((event.clientX - rect.left) / rect.width) * box.width;
    const svgY = ((event.clientY - rect.top) / rect.height) * box.height;
    setActive(nearestIndex(svgX, points.length, box));
    setPointer({ x: svgX, y: svgY });
  };

  const clear = () => {
    setActive(null);
    setPointer(null);
  };

  const tooltipLeft = (() => {
    if (active === null) return 0;
    const x = pointer?.x ?? xAt(active, points.length, box);
    const pct = (x / box.width) * 100;
    return Math.min(82, Math.max(8, pct));
  })();

  return (
    <div data-testid="weather-chart" style={{ marginTop: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
        <h4 style={{ margin: 0 }}>Forecast chart</h4>
        <div role="tablist" aria-label="Chart period" style={{ display: 'inline-flex', gap: 4 }}>
          {(['hours', 'days'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={period === value}
              onClick={() => {
                setPeriod(value);
                clear();
              }}
              style={{
                border: '1px solid #e5e7eb',
                borderRadius: 6,
                padding: '2px 8px',
                fontSize: 12,
                cursor: 'pointer',
                background: period === value ? '#111827' : '#fff',
                color: period === value ? '#fff' : '#111827',
              }}
            >
              {value === 'hours' ? 'Hours' : 'Days'}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12, fontSize: 11, color: MUTED, marginBottom: 4 }}>
        <span>
          <span style={{ display: 'inline-block', width: 10, height: 2, background: TEMP_COLOR, verticalAlign: 'middle', marginRight: 4 }} />
          Temperature
        </span>
        {hasLows && (
          <span>
            <span
              style={{
                display: 'inline-block',
                width: 10,
                height: 0,
                borderTop: `2px dashed ${TEMP_LOW_COLOR}`,
                verticalAlign: 'middle',
                marginRight: 4,
              }}
            />
            Low
          </span>
        )}
        <span>
          <span
            style={{
              display: 'inline-block',
              width: 8,
              height: 8,
              background: PRECIP_COLOR,
              opacity: 0.45,
              verticalAlign: 'middle',
              marginRight: 4,
            }}
          />
          Precipitation risk
        </span>
      </div>

      <div style={{ position: 'relative' }}>
        <svg
          viewBox={`0 0 ${box.width} ${box.height}`}
          width="100%"
          height={box.height}
          role="img"
          aria-label={
            period === 'hours'
              ? 'Hourly temperature and precipitation risk'
              : 'Daily high, low and precipitation risk'
          }
          tabIndex={0}
          data-testid="weather-chart-svg"
          style={{ display: 'block', touchAction: 'none', outline: 'none' }}
          onMouseMove={activateFromEvent}
          onPointerMove={activateFromEvent}
          onMouseLeave={clear}
          onPointerLeave={clear}
          onBlur={clear}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault();
              setActive((current) => {
                const start = current ?? (event.key === 'ArrowRight' ? -1 : points.length);
                const next = event.key === 'ArrowRight' ? start + 1 : start - 1;
                return Math.max(0, Math.min(points.length - 1, next));
              });
            }
            if (event.key === 'Escape') clear();
          }}
        >
          <title>
            {period === 'hours'
              ? 'Hourly temperature and precipitation risk'
              : 'Daily high, low and precipitation risk'}
          </title>
          {[0, 0.5, 1].map((t) => {
            const y = box.top + t * plotHeight(box);
            const temp = domain.max - t * (domain.max - domain.min);
            const precip = 100 - t * 100;
            return (
              <g key={t}>
                <line x1={box.left} x2={box.width - box.right} y1={y} y2={y} stroke={GRID} />
                <text x={box.left - 6} y={y + 3} textAnchor="end" fontSize={10} fill={TEMP_COLOR}>
                  {Math.round(temp)}
                </text>
                <text x={box.width - box.right + 6} y={y + 3} textAnchor="start" fontSize={10} fill={PRECIP_COLOR}>
                  {Math.round(precip)}%
                </text>
              </g>
            );
          })}

          {points.map((point, index) => {
            if (point.precipitation === undefined) return null;
            const x = xAt(index, points.length, box);
            const y = yPrecip(point.precipitation, box);
            const barWidth = Math.max(4, Math.min(18, plotWidth(box) / Math.max(points.length, 1) - 4));
            return (
              <rect
                key={`precip-${point.key}`}
                x={x - barWidth / 2}
                y={y}
                width={barWidth}
                height={Math.max(0, plotBottom - y)}
                fill={PRECIP_COLOR}
                opacity={active === index ? 0.7 : 0.35}
              />
            );
          })}

          {hasLows && (
            <polyline
              fill="none"
              stroke={TEMP_LOW_COLOR}
              strokeWidth={2}
              strokeDasharray="4 3"
              points={temperaturePolyline(points, domain, (point) => point.temperatureLow, box)}
            />
          )}
          <polyline
            fill="none"
            stroke={TEMP_COLOR}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={temperaturePolyline(points, domain, (point) => point.temperature, box)}
          />

          {points.map((point, index) => (
            <circle
              key={`dot-${point.key}`}
              cx={xAt(index, points.length, box)}
              cy={yTemp(point.temperature, domain, box)}
              r={active === index ? 4.5 : 3}
              fill={TEMP_COLOR}
            />
          ))}

          {ticks.map((index) => (
            <text
              key={`label-${points[index].key}`}
              x={xAt(index, points.length, box)}
              y={box.height - 8}
              textAnchor="middle"
              fontSize={10}
              fill={MUTED}
            >
              {points[index].label}
            </text>
          ))}

          {active !== null && (
            <line
              x1={xAt(active, points.length, box)}
              x2={xAt(active, points.length, box)}
              y1={box.top}
              y2={plotBottom}
              stroke="#9ca3af"
              strokeDasharray="3 3"
            />
          )}
        </svg>

        {activePoint && (
          <div
            id={`${reactId}-tooltip`}
            role="tooltip"
            data-testid="weather-chart-tooltip"
            style={{
              position: 'absolute',
              left: `${tooltipLeft}%`,
              top: 8,
              transform: 'translateX(-50%)',
              background: '#111827',
              color: '#f9fafb',
              borderRadius: 8,
              padding: '6px 8px',
              fontSize: 12,
              lineHeight: 1.35,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(0,0,0,0.18)',
              zIndex: 1,
            }}
          >
            {tooltipLines(activePoint, temperatureUnit).map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
