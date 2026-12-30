import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WeatherChart } from '../src/components/WeatherChart';
import type { DailyWeather, HourlyWeather } from '../src/types';

const hourly: HourlyWeather[] = [
  { time: '2024-01-01T12:00', temperature: 72, weatherCode: 0, icon: 'sun', precipitationProbability: 5 },
  { time: '2024-01-01T15:00', temperature: 76, weatherCode: 61, icon: 'cloud-showers', precipitationProbability: 40 },
  { time: '2024-01-01T18:00', temperature: 68, weatherCode: 3, icon: 'clouds', precipitationProbability: 15 },
];

const daily: DailyWeather[] = [
  { date: '2024-01-01', min: 55, max: 79, weatherCode: 0, icon: 'sun', precipitationProbabilityMax: 10 },
  { date: '2024-01-02', min: 58, max: 80, weatherCode: 95, icon: 'cloud-bolt', precipitationProbabilityMax: 70 },
];

function mockBox(svg: SVGSVGElement) {
  svg.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: 640,
      height: 188,
      right: 640,
      bottom: 188,
      x: 0,
      y: 0,
      toJSON() {
        return {};
      },
    }) as DOMRect;
}

describe('<WeatherChart />', () => {
  it('renders temperature and precipitation series from the hourly forecast', () => {
    render(<WeatherChart hourly={hourly} daily={daily} forecastHours={3} temperatureUnit="fahrenheit" />);

    expect(screen.getByTestId('weather-chart')).toBeTruthy();
    expect(screen.getByRole('img', { name: /Hourly temperature and precipitation risk/ })).toBeTruthy();
    expect(screen.getByText('Temperature')).toBeTruthy();
    expect(screen.getByText('Precipitation risk')).toBeTruthy();
  });

  it('shows time, temperature and precipitation risk on hover', () => {
    render(<WeatherChart hourly={hourly} daily={daily} forecastHours={3} temperatureUnit="fahrenheit" />);

    const svg = screen.getByTestId('weather-chart-svg') as unknown as SVGSVGElement;
    mockBox(svg);
    // Middle of a 3-point series, after the 40px left axis.
    fireEvent.mouseMove(svg, { clientX: 320, clientY: 80 });

    const tooltip = screen.getByTestId('weather-chart-tooltip');
    expect(tooltip.textContent).toMatch(/76°F/);
    expect(tooltip.textContent).toMatch(/40%/);
    expect(tooltip.textContent).toMatch(/Precipitation risk/);
  });

  it('switches to the daily high, low and rain chance', () => {
    render(<WeatherChart hourly={hourly} daily={daily} forecastHours={3} temperatureUnit="celsius" />);

    fireEvent.click(screen.getByRole('tab', { name: 'Days' }));
    expect(screen.getByRole('img', { name: /Daily high, low and precipitation risk/ })).toBeTruthy();
    expect(screen.getByText('Low')).toBeTruthy();

    const svg = screen.getByTestId('weather-chart-svg') as unknown as SVGSVGElement;
    mockBox(svg);
    fireEvent.mouseMove(svg, { clientX: 600, clientY: 80 });

    const tooltip = screen.getByTestId('weather-chart-tooltip');
    expect(tooltip.textContent).toMatch(/High 80°C/);
    expect(tooltip.textContent).toMatch(/Low 58°C/);
    expect(tooltip.textContent).toMatch(/70%/);
  });

  it('moves the tooltip with the arrow keys', () => {
    render(<WeatherChart hourly={hourly} daily={daily} forecastHours={3} temperatureUnit="fahrenheit" />);

    const svg = screen.getByTestId('weather-chart-svg');
    fireEvent.keyDown(svg, { key: 'ArrowRight' });
    expect(screen.getByTestId('weather-chart-tooltip').textContent).toMatch(/72°F/);
    fireEvent.keyDown(svg, { key: 'ArrowRight' });
    expect(screen.getByTestId('weather-chart-tooltip').textContent).toMatch(/76°F/);
  });
});
