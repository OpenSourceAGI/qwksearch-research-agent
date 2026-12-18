import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TrendingNews } from '../src/components/TrendingNews';
import * as trendingApi from '../src/api/trending';
import type { TrendingNewsData } from '../src/types';

const ENDPOINT = 'https://news.example.workers.dev/api/trending';

function data(overrides: Partial<TrendingNewsData> = {}): TrendingNewsData {
  return {
    date: '2024-01-01',
    topics: [
      {
        topic: 'Eclipse',
        newsCount: 2,
        articles: [
          {
          title: 'Total eclipse crosses North America',
          url: 'https://example.com/a',
          source: 'example.com',
          imageUrl: 'https://example.com/a.jpg',
        },
          { title: 'Where to watch' },
        ],
      },
      { topic: 'Elections', newsCount: 1, articles: [] },
    ],
    ...overrides,
  };
}

describe('<TrendingNews />', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders nothing without an apiEndpoint', () => {
    const { container } = render(<TrendingNews />);
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing while the first load is in flight', () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockReturnValue(new Promise(() => {}));

    const { container } = render(<TrendingNews apiEndpoint={ENDPOINT} />);

    expect(container.firstChild).toBeNull();
  });

  it('renders nothing when the request errors', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockRejectedValue(new Error('worker down'));

    const { container } = render(<TrendingNews apiEndpoint={ENDPOINT} />);

    // The widget stays invisible rather than disrupting the host layout.
    await vi.waitFor(() => expect(container.firstChild).toBeNull());
  });

  it('shows the failure message when showErrors is set', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockRejectedValue(new Error('worker down'));

    render(<TrendingNews apiEndpoint={ENDPOINT} showErrors />);

    expect((await screen.findByRole('alert')).textContent).toBe('worker down');
  });

  it('says the answer was empty when showErrors is set', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue({ topics: [] });

    render(<TrendingNews apiEndpoint={ENDPOINT} showErrors />);

    expect(await screen.findByText('The endpoint answered with no topics.')).toBeTruthy();
  });

  it('renders nothing when the response has no topics', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue({ topics: [] });

    const { container } = render(<TrendingNews apiEndpoint={ENDPOINT} />);

    await vi.waitFor(() => expect(container.firstChild).toBeNull());
  });

  it('renders topics with their articles in the full layout', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} />);

    expect(await screen.findByText('Eclipse')).toBeTruthy();
    expect(screen.getByText('Elections')).toBeTruthy();
    const link = screen.getByText('Total eclipse crosses North America');
    expect(link.getAttribute('href')).toBe('https://example.com/a');
  });

  it('renders an article without a URL as plain text', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} />);

    const plain = await screen.findByText('Where to watch');
    expect(plain.tagName).not.toBe('A');
  });

  it('pluralizes the article count', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} />);

    expect(await screen.findByText('2 articles')).toBeTruthy();
    expect(screen.getByText('1 article')).toBeTruthy();
  });

  it('caps the rendered topics at maxTopics', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} maxTopics={1} />);

    expect(await screen.findByText('Eclipse')).toBeTruthy();
    expect(screen.queryByText('Elections')).toBeNull();
  });

  it('renders the compact layout with a Trending header and topic cards', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} compact />);

    expect(await screen.findByText('Trending')).toBeTruthy();
    const card = screen.getByText('Eclipse').closest('a');
    expect(card?.getAttribute('href')).toBe('https://example.com/a');
    // Headline of the first article is used as the card subtitle.
    expect(screen.getByText('Total eclipse crosses North America')).toBeTruthy();
  });

  it('renders a compact card for a topic with no articles, but not as a link', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} compact />);

    // The card is still rendered — a custom topic the user named must not
    // vanish just because it has no headlines right now — but with no lead
    // article there is nothing to link to, so it is not an anchor.
    const name = await screen.findByText('Elections');
    expect(name.closest('a')).toBeNull();
    expect(screen.getByText('No headlines right now.')).toBeTruthy();
  });

  it('labels a custom topic list as such instead of "Trending"', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue({
      ...data(),
      source: 'custom_topics',
    });

    render(<TrendingNews apiEndpoint={ENDPOINT} compact topics={['Eclipse']} />);

    expect(await screen.findByText('Your Topics')).toBeTruthy();
    expect(screen.queryByText('Trending')).toBeNull();
  });

  it('lets the host app override the compact heading', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} compact heading="Today" />);

    expect(await screen.findByText('Today')).toBeTruthy();
  });

  it('does not show an expand toggle in compact mode unless expandable is set', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} compact />);

    await screen.findByText('Trending');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('expands a compact card into the full article list on toggle', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} compact expandable />);

    await screen.findByText('Trending');
    const toggle = screen.getByRole('button', { name: 'Expand trending news' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: 'Collapse trending news' }).getAttribute('aria-expanded')).toBe('true');
    const link = screen.getByText('Total eclipse crosses North America');
    expect(link.getAttribute('href')).toBe('https://example.com/a');
    expect(screen.getByText('2 articles')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse trending news' }));

    expect(screen.getByRole('button', { name: 'Expand trending news' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('renders the lead article thumbnail in a compact card by default', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} compact />);

    const img = (await screen.findByText('Eclipse')).closest('a')?.querySelector('img');
    expect(img?.getAttribute('src')).toBe('https://example.com/a.jpg');
  });

  it('moves to the next headline image, then the last good one, when an image fails', async () => {
    const topic = (name: string, imgs: string[]) => ({
      topic: name,
      newsCount: imgs.length,
      articles: imgs.map((imageUrl, i) => ({ title: `${name} ${i}`, url: `https://example.com/${name}${i}`, imageUrl })),
    });
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(
      data({ topics: [topic('Good', ['https://example.com/good.jpg']), topic('Bad', ['https://x/bad1.jpg', 'https://x/bad2.jpg'])] })
    );

    render(<TrendingNews apiEndpoint={ENDPOINT} compact />);

    const imgOf = (name: string) => screen.getByText(name).closest('a')?.querySelector('img') as HTMLImageElement | null;
    await screen.findByText('Good');
    fireEvent.load(imgOf('Good')!);

    fireEvent.error(imgOf('Bad')!);
    expect(imgOf('Bad')?.getAttribute('src')).toBe('https://x/bad2.jpg');
    fireEvent.error(imgOf('Bad')!);
    expect(imgOf('Bad')?.getAttribute('src')).toBe('https://example.com/good.jpg');
    fireEvent.error(imgOf('Bad')!);
    expect(imgOf('Bad')).toBeNull();
  });

  it('does not borrow another list\'s last loaded image for a list with no images', async () => {
    const mock = vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());
    const { unmount } = render(<TrendingNews apiEndpoint={ENDPOINT} compact />);
    const img = (await screen.findByText('Eclipse')).closest('a')?.querySelector('img') as HTMLImageElement;
    fireEvent.load(img);
    unmount();

    mock.mockResolvedValue({
      date: '2026-11-29',
      source: 'hckr',
      topics: [
        {
          topic: 'github.com',
          newsCount: 1,
          articles: [{ title: 'Farewell', url: 'https://github.com/x/y', points: 10, comments: 2 }],
        },
      ],
    });
    render(<TrendingNews apiEndpoint={ENDPOINT} compact source="hckr" />);

    expect((await screen.findByText('Farewell')).closest('a')?.querySelector('img')).toBeNull();
  });

  it('omits thumbnails when showImages is false', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    render(<TrendingNews apiEndpoint={ENDPOINT} compact showImages={false} />);

    const card = (await screen.findByText('Eclipse')).closest('a');
    expect(card?.querySelector('img')).toBeNull();
  });

  it('applies the className and style props', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());

    const { container } = render(
      <TrendingNews apiEndpoint={ENDPOINT} className="my-widget" style={{ background: 'red' }} />
    );

    await screen.findByText('Eclipse');
    const root = container.firstChild as HTMLElement;
    expect(root.className).toBe('my-widget');
    expect(root.style.background).toBe('red');
  });

  it('labels a hckrnews list and shows points and comments', async () => {
    vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue({
      date: '2026-11-04',
      source: 'hckrnews',
      topics: [
        {
          topic: 'github.com',
          newsCount: 1,
          articles: [{ title: 'Show HN: a thing', url: 'https://github.com/x', points: 120, comments: 1, imageUrl: 'https://github.com/og.png' }],
        },
        {
          topic: 'github.com',
          newsCount: 1,
          articles: [{ title: 'Another repo', url: 'https://github.com/y', points: 1, comments: 0 }],
        },
      ],
    });

    render(<TrendingNews apiEndpoint={ENDPOINT} source="hckrnews" compact />);

    expect(await screen.findByText('Hacker News')).toBeTruthy();
    expect(screen.getByText('120 points · 1 comment')).toBeTruthy();
    expect(screen.getByText('1 point · 0 comments')).toBeTruthy();
  });

  describe('with headerActions (a settings cog)', () => {
    const cog = <button type="button">Settings</button>;

    it('shows the actions and a loading status while the first load is in flight', () => {
      vi.spyOn(trendingApi, 'getTrendingNews').mockReturnValue(new Promise(() => {}));

      render(<TrendingNews apiEndpoint={ENDPOINT} compact headerActions={cog} source="hckr" />);

      expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
      expect(screen.getByText('hckr news')).toBeTruthy();
      expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    });

    it('stays on the page with the actions and a Retry button when the request fails', async () => {
      const spy = vi.spyOn(trendingApi, 'getTrendingNews').mockRejectedValue(new Error('worker down'));

      render(<TrendingNews apiEndpoint={ENDPOINT} compact headerActions={cog} />);

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain('worker down');
      expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();

      spy.mockResolvedValue(data());
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByText('Eclipse')).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(spy).toHaveBeenCalledTimes(2);
    });

    it('says so when the provider answers with nothing', async () => {
      vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue({ topics: [] });

      render(<TrendingNews apiEndpoint={ENDPOINT} compact headerActions={cog} />);

      expect(await screen.findByText('No headlines right now.')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: /Expand/ })).toBeNull();
    });

    it('does not show the previous provider’s list while the next one loads', async () => {
      const spy = vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(data());
      const { rerender } = render(
        <TrendingNews apiEndpoint={ENDPOINT} compact headerActions={cog} source="trending" />
      );
      expect(await screen.findByText('Eclipse')).toBeTruthy();

      spy.mockReturnValue(new Promise(() => {}));
      rerender(<TrendingNews apiEndpoint={ENDPOINT} compact headerActions={cog} source="hckr" />);

      expect(screen.queryByText('Eclipse')).toBeNull();
      expect(screen.getByRole('status')).toBeTruthy();
      expect(screen.getByText('hckr news')).toBeTruthy();
    });

    it('renders no actions or states outside compact mode', () => {
      vi.spyOn(trendingApi, 'getTrendingNews').mockReturnValue(new Promise(() => {}));

      const { container } = render(<TrendingNews apiEndpoint={ENDPOINT} headerActions={cog} />);

      expect(container.firstChild).toBeNull();
    });
  });
});
