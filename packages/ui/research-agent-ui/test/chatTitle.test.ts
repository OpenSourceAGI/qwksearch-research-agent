/**
 * @fileoverview Unit tests for LLM chat-title generation helper.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('grab-url');

import grab from 'grab-url';
import { generateChatTitle } from '../src/lib/chatTitle';
import type { Message } from '../src/components/ChatConversation/ChatWindow';

const grabMock = vi.mocked(grab);

const base = {
  chatId: 'c1',
  messageId: 'm1',
  createdAt: new Date('2024-01-01T00:00:00.000Z'),
};

beforeEach(() => {
  window.localStorage.clear();
  grabMock.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('generateChatTitle', () => {
  it('returns empty when history has no user/assistant turns', async () => {
    const history: Message[] = [
      {
        ...base,
        role: 'source',
        sources: [],
      },
    ];
    await expect(generateChatTitle('c1', history)).resolves.toBe('');
    expect(grabMock).not.toHaveBeenCalled();
  });

  it('posts filtered history and returns the title', async () => {
    window.localStorage.setItem('chatModelKey', 'model-1');
    window.localStorage.setItem('chatModelProviderId', 'provider-1');
    grabMock.mockResolvedValue({ title: 'React basics' });

    const history: Message[] = [
      { ...base, role: 'user', content: 'What is React?' },
      {
        ...base,
        messageId: 'a1',
        role: 'assistant',
        content: 'A UI library',
      },
      {
        ...base,
        messageId: 'src',
        role: 'source',
        sources: [],
      },
    ];

    await expect(generateChatTitle('c1', history)).resolves.toBe('React basics');
    expect(grabMock).toHaveBeenCalledWith(
      'agent/chat-title',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"chatId":"c1"'),
      }),
    );
  });

  it('returns empty on network failure or missing title', async () => {
    grabMock.mockResolvedValueOnce({});
    await expect(
      generateChatTitle('c1', [
        { ...base, role: 'user', content: 'Hi' },
      ]),
    ).resolves.toBe('');

    grabMock.mockRejectedValueOnce(new Error('offline'));
    await expect(
      generateChatTitle('c1', [
        { ...base, role: 'user', content: 'Hi' },
      ]),
    ).resolves.toBe('');
  });
});
