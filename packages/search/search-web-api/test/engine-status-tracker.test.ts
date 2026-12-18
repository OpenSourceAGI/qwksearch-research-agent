import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  EngineStatusTracker,
  engineStatusTracker,
} from '../src/registry/search-engine-status-tracker';

describe('EngineStatusTracker', () => {
  let t: EngineStatusTracker;
  beforeEach(() => {
    t = new EngineStatusTracker();
  });
  afterEach(() => vi.useRealTimers());

  describe('initEngine', () => {
    it('creates a clean active record', () => {
      t.initEngine('google', ['web']);
      expect(t.getStatus('google')).toMatchObject({
        name: 'google',
        status: 'active',
        lastSuccess: null,
        lastFailure: null,
        failureCount: 0,
        successCount: 0,
        totalRequests: 0,
        averageResponseTime: 0,
        categories: ['web'],
      });
    });

    it('defaults categories to an empty array', () => {
      t.initEngine('bing');
      expect(t.getStatus('bing')!.categories).toEqual([]);
    });

    it('is a no-op for an already tracked engine', () => {
      t.initEngine('google', ['web']);
      t.recordSuccess('google', 10);
      t.initEngine('google', ['news']);
      const s = t.getStatus('google')!;
      expect(s.categories).toEqual(['web']);
      expect(s.successCount).toBe(1);
    });

    it('returns undefined status for unknown engines', () => {
      expect(t.getStatus('nope')).toBeUndefined();
    });
  });

  describe('recordSuccess', () => {
    it('auto-initialises unknown engines', () => {
      t.recordSuccess('ddg', 100);
      expect(t.getStatus('ddg')).toMatchObject({ successCount: 1, totalRequests: 1 });
    });

    it('keeps a running average of response time', () => {
      t.recordSuccess('e', 100);
      t.recordSuccess('e', 200);
      t.recordSuccess('e', 300);
      expect(t.getStatus('e')!.averageResponseTime).toBeCloseTo(200);
    });

    it('does not count failures in the response-time average', () => {
      t.recordSuccess('e', 100);
      t.recordFailure('e', 'boom', 9999);
      t.recordSuccess('e', 300);
      expect(t.getStatus('e')!.averageResponseTime).toBeCloseTo(200);
    });

    it('accepts a zero response time', () => {
      t.recordSuccess('e', 0);
      expect(t.getStatus('e')!.averageResponseTime).toBe(0);
    });

    it('updates lastSuccess and lastCheck', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
      t.recordSuccess('e', 1);
      const s = t.getStatus('e')!;
      expect(s.lastSuccess).toEqual(new Date('2026-01-01T00:00:00Z'));
      expect(s.lastCheck).toEqual(s.lastSuccess);
      expect(s.lastFailure).toBeNull();
    });

    it('logs the query', () => {
      t.recordSuccess('e', 5, 'cats');
      expect(t.getRecentLogs()[0]).toMatchObject({
        engineName: 'e',
        status: 'success',
        responseTime: 5,
        query: 'cats',
      });
    });
  });

  describe('recordFailure', () => {
    it('auto-initialises unknown engines and stores the error', () => {
      t.recordFailure('x', 'timeout');
      const s = t.getStatus('x')!;
      expect(s.failureCount).toBe(1);
      expect(s.lastError).toBe('timeout');
      expect(s.lastFailure).toBeInstanceOf(Date);
    });

    it('defaults response time to 0 in the log', () => {
      t.recordFailure('x', 'e');
      expect(t.getRecentLogs()[0]).toMatchObject({ status: 'failure', responseTime: 0, error: 'e' });
    });

    it('does not fail an engine before 5 requests, even at 100% failures', () => {
      for (let i = 0; i < 4; i++) t.recordFailure('x', 'e');
      expect(t.getStatus('x')!.status).toBe('active');
      expect(t.isEngineHealthy('x')).toBe(true);
    });

    it('fails an engine on the 5th request when failure rate > 70%', () => {
      for (let i = 0; i < 5; i++) t.recordFailure('x', 'e');
      expect(t.getStatus('x')!.status).toBe('failed');
      expect(t.isEngineHealthy('x')).toBe(false);
    });

    it('does not fail at exactly 70% (strictly greater)', () => {
      // 7 failures + 3 successes = 70%
      for (let i = 0; i < 3; i++) t.recordSuccess('x', 1);
      for (let i = 0; i < 7; i++) t.recordFailure('x', 'e');
      expect(t.getFailureRate('x')).toBeCloseTo(0.7);
      expect(t.getStatus('x')!.status).toBe('active');
    });

    it('fails just above 70%', () => {
      for (let i = 0; i < 3; i++) t.recordSuccess('x', 1);
      for (let i = 0; i < 8; i++) t.recordFailure('x', 'e');
      expect(t.getStatus('x')!.status).toBe('failed');
    });
  });

  describe('recovery', () => {
    it('recovers once successes exceed twice the failure count', () => {
      for (let i = 0; i < 5; i++) t.recordFailure('x', 'e');
      expect(t.isEngineHealthy('x')).toBe(false);
      // need successCount > 10
      for (let i = 0; i < 10; i++) t.recordSuccess('x', 1);
      expect(t.isEngineHealthy('x')).toBe(false);
      t.recordSuccess('x', 1);
      expect(t.isEngineHealthy('x')).toBe(true);
    });
  });

  describe('queries', () => {
    it('getFailureRate is 0 for unknown or unused engines', () => {
      expect(t.getFailureRate('ghost')).toBe(0);
      t.initEngine('idle');
      expect(t.getFailureRate('idle')).toBe(0);
    });

    it('treats unknown engines as healthy', () => {
      expect(t.isEngineHealthy('ghost')).toBe(true);
    });

    it('filters statuses by category', () => {
      t.initEngine('a', ['web', 'news']);
      t.initEngine('b', ['news']);
      t.initEngine('c', []);
      expect(t.getStatusesByCategory('news').map((s) => s.name).sort()).toEqual(['a', 'b']);
      expect(t.getStatusesByCategory('web').map((s) => s.name)).toEqual(['a']);
      expect(t.getStatusesByCategory('none')).toEqual([]);
      expect(t.getAllStatuses()).toHaveLength(3);
    });
  });

  describe('manual controls', () => {
    it('disableEngine marks it unhealthy; unknown engines are ignored', () => {
      t.initEngine('a');
      t.disableEngine('a');
      expect(t.getStatus('a')!.status).toBe('disabled');
      expect(t.isEngineHealthy('a')).toBe(false);
      expect(() => t.disableEngine('ghost')).not.toThrow();
      expect(t.getStatus('ghost')).toBeUndefined();
    });

    it('enableEngine re-activates and resets only failureCount', () => {
      for (let i = 0; i < 5; i++) t.recordFailure('a', 'e');
      t.enableEngine('a');
      const s = t.getStatus('a')!;
      expect(s.status).toBe('active');
      expect(s.failureCount).toBe(0);
      expect(s.totalRequests).toBe(5);
      expect(() => t.enableEngine('ghost')).not.toThrow();
    });

    it('resetEngine clears counters, average and lastError', () => {
      t.recordSuccess('a', 50);
      for (let i = 0; i < 5; i++) t.recordFailure('a', 'bad');
      t.resetEngine('a');
      expect(t.getStatus('a')).toMatchObject({
        status: 'active',
        failureCount: 0,
        successCount: 0,
        totalRequests: 0,
        averageResponseTime: 0,
        lastError: undefined,
      });
      expect(t.getFailureRate('a')).toBe(0);
      expect(() => t.resetEngine('ghost')).not.toThrow();
    });
  });

  describe('logs', () => {
    it('returns the most recent N entries in order', () => {
      for (let i = 0; i < 5; i++) t.recordSuccess('a', i, `q${i}`);
      expect(t.getRecentLogs(2).map((l) => l.query)).toEqual(['q3', 'q4']);
      expect(t.getRecentLogs()).toHaveLength(5);
    });

    it('filters logs per engine with a limit', () => {
      t.recordSuccess('a', 1, 'a1');
      t.recordSuccess('b', 1, 'b1');
      t.recordFailure('a', 'e', 0, 'a2');
      t.recordSuccess('a', 1, 'a3');
      expect(t.getEngineLogs('a').map((l) => l.query)).toEqual(['a1', 'a2', 'a3']);
      expect(t.getEngineLogs('a', 2).map((l) => l.query)).toEqual(['a2', 'a3']);
      expect(t.getEngineLogs('ghost')).toEqual([]);
    });

    it('caps stored logs at 1000, keeping the newest', () => {
      for (let i = 0; i < 1005; i++) t.recordSuccess('a', 1, `q${i}`);
      const logs = t.getRecentLogs(5000);
      expect(logs).toHaveLength(1000);
      expect(logs[0]!.query).toBe('q5');
      expect(logs.at(-1)!.query).toBe('q1004');
    });

    it('clearLogs empties logs but keeps statuses', () => {
      t.recordSuccess('a', 1);
      t.clearLogs();
      expect(t.getRecentLogs()).toEqual([]);
      expect(t.getStatus('a')!.successCount).toBe(1);
    });
  });

  describe('getStatsSummary', () => {
    it('is all zeros when nothing is tracked', () => {
      expect(t.getStatsSummary()).toEqual({
        total: 0,
        active: 0,
        failed: 0,
        disabled: 0,
        averageFailureRate: 0,
      });
    });

    it('counts states and averages failure rate only over engines with traffic', () => {
      t.initEngine('idle'); // no traffic: excluded from the average
      t.recordSuccess('ok', 1); // rate 0
      for (let i = 0; i < 5; i++) t.recordFailure('bad', 'e'); // rate 1, failed
      t.initEngine('off');
      t.disableEngine('off');
      expect(t.getStatsSummary()).toEqual({
        total: 4,
        active: 2,
        failed: 1,
        disabled: 1,
        averageFailureRate: 0.5,
      });
    });
  });

  it('exports a shared singleton', () => {
    expect(engineStatusTracker).toBeInstanceOf(EngineStatusTracker);
  });
});
