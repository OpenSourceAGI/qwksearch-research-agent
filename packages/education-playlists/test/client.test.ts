import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchFollowUps, fetchPlan } from '../src/api/client';
import { DEFAULT_FOLLOW_UPS } from '../src/planner';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const validPlaylist = {
  id: 'p1',
  title: 'Linear algebra',
  items: [
    {
      id: 'i1',
      title: 'Lecture 1',
      url: 'https://ocw.mit.edu/courses/18-06/',
      kind: 'courseware',
      minutes: 50,
      estimate: 'rough',
      provenance: { provider: 'mit_ocw', method: 'curated_seed', verified: false },
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe('fetchFollowUps', () => {
  it('uses local defaults and never calls fetch without an endpoint', async () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    const result = await fetchFollowUps('learn calculus');
    expect(spy).not.toHaveBeenCalled();
    expect(result.questions.length).toBeGreaterThan(0);
  });

  it('posts the goal to <endpoint>/questions and strips trailing slashes', async () => {
    const reply = { questions: [{ id: 'q', question: 'Why?', options: [] }], mode: 'llm' };
    const spy = vi.fn().mockResolvedValue(json(reply));
    vi.stubGlobal('fetch', spy);
    const result = await fetchFollowUps('goal', 'https://x.test/api///');
    expect(result).toEqual(reply);
    const [url, init] = spy.mock.calls[0];
    expect(url).toBe('https://x.test/api/questions');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ goal: 'goal' });
  });

  it.each([
    ['empty question list', json({ questions: [] })],
    ['missing questions', json({})],
    ['null body', json(null)],
    ['non-array questions', json({ questions: 'nope' })],
    ['HTTP error', json({ error: 'boom' }, 500)],
  ])('falls back to local questions on %s', async (_label, response) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    const result = await fetchFollowUps('goal', 'https://x.test/api');
    expect(result.questions.length).toBeGreaterThan(0);
  });

  it('falls back when the network call rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    const result = await fetchFollowUps('goal', 'https://x.test/api');
    expect(result.questions.map((q) => q.id)).toEqual(expect.arrayContaining(DEFAULT_FOLLOW_UPS.map((q) => q.id).slice(0, 1)));
  });

  it('rethrows AbortError instead of falling back', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abort));
    await expect(fetchFollowUps('goal', 'https://x.test/api')).rejects.toBe(abort);
  });

  it('passes the abort signal through to fetch', async () => {
    const spy = vi.fn().mockResolvedValue(json({ questions: [{ id: 'q', question: 'Q', options: [] }] }));
    vi.stubGlobal('fetch', spy);
    const controller = new AbortController();
    await fetchFollowUps('goal', 'https://x.test/api', controller.signal);
    expect(spy.mock.calls[0][1].signal).toBe(controller.signal);
  });
});

describe('fetchPlan', () => {
  const answers = [{ questionId: 'level', answer: 'beginner' }] as never[];

  it('plans locally without an endpoint', async () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    const result = await fetchPlan('calculus', []);
    expect(spy).not.toHaveBeenCalled();
    expect(result.playlist).toBeTruthy();
  });

  it('sanitizes the server playlist and forces it private with no members', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        json({ playlist: { ...validPlaylist, visibility: 'public', members: [{ id: 'evil', role: 'editor' }] }, mode: 'llm' }),
      ),
    );
    const result = await fetchPlan('linear algebra', answers, 'https://x.test/plan/');
    expect(result.playlist.visibility).toBe('private');
    expect(result.playlist.members).toEqual([]);
    expect(result.playlist.plannedFrom).toEqual({ goal: 'linear algebra', answers });
    expect(result.mode).toBe('llm');
  });

  it('posts goal and answers to the bare endpoint', async () => {
    const spy = vi.fn().mockResolvedValue(json({ playlist: validPlaylist }));
    vi.stubGlobal('fetch', spy);
    await fetchPlan('g', answers, 'https://x.test/plan//');
    expect(spy.mock.calls[0][0]).toBe('https://x.test/plan');
    expect(JSON.parse(spy.mock.calls[0][1].body)).toEqual({ goal: 'g', answers });
  });

  it.each([
    ['playlist missing', json({})],
    ['null body', json(null)],
    ['playlist is garbage', json({ playlist: 'x' })],
    ['HTTP error', json({}, 502)],
  ])('falls back to a local plan on %s', async (_label, response) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    const result = await fetchPlan('calculus', [], 'https://x.test/plan');
    expect(result.playlist).toBeTruthy();
    expect(result.playlist.visibility).toBe('private');
  });

  it('falls back on network failure but rethrows AbortError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(fetchPlan('calculus', [], 'https://x.test/plan')).resolves.toHaveProperty('playlist');
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abort));
    await expect(fetchPlan('calculus', [], 'https://x.test/plan')).rejects.toBe(abort);
  });
});
