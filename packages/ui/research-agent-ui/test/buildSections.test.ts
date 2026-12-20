/**
 * @fileoverview Unit tests for chat message → section grouping.
 */
import { describe, expect, it } from 'vitest';
import { buildSections } from '../src/hooks/useChat/buildSections';
import type { Message } from '../src/components/ChatConversation/ChatWindow';

const base = {
  chatId: 'c1',
  messageId: 'm',
  createdAt: new Date('2024-01-01T00:00:00.000Z'),
};

describe('buildSections', () => {
  it('returns an empty list when there are no user messages', () => {
    expect(
      buildSections([
        { ...base, messageId: 'a1', role: 'assistant', content: 'hi' },
      ]),
    ).toEqual([]);
  });

  it('groups a user turn with assistant, sources, searching, and suggestions', () => {
    const messages: Message[] = [
      { ...base, messageId: 'u1', role: 'user', content: 'What is React?' },
      {
        ...base,
        messageId: 's0',
        role: 'searching',
        queries: [{ query: 'React', status: 'done' }],
      },
      {
        ...base,
        messageId: 'src1',
        role: 'source',
        sources: [
          {
            pageContent: 'React is a library',
            metadata: { url: 'https://react.dev', title: 'React' },
          },
        ],
      },
      {
        ...base,
        messageId: 'a1',
        role: 'assistant',
        content: 'React is a UI library [1].',
      },
      {
        ...base,
        messageId: 'sug1',
        role: 'suggestion',
        suggestions: ['Compare React to Vue'],
      },
    ];

    const [section] = buildSections(messages);
    expect(section.userMessage.content).toBe('What is React?');
    expect(section.assistantMessage?.content).toContain('React is a UI library');
    expect(section.parsedAssistantMessage).toContain(
      '<citation href="https://react.dev">1</citation>',
    );
    expect(section.speechMessage).toBe('React is a UI library .');
    expect(section.searchingMessage?.queries[0].query).toBe('React');
    expect(section.suggestions).toEqual(['Compare React to Vue']);
    expect(section.thinkingEnded).toBe(false);
  });

  it('closes an open think tag while streaming and marks thinking ended', () => {
    const messages: Message[] = [
      { ...base, messageId: 'u1', role: 'user', content: 'Explain' },
      {
        ...base,
        messageId: 'a1',
        role: 'assistant',
        content: '<think>reasoning</think> Final answer',
      },
    ];
    const [done] = buildSections(messages);
    expect(done.thinkingEnded).toBe(true);

    const streaming: Message[] = [
      { ...base, messageId: 'u2', role: 'user', content: 'Again' },
      {
        ...base,
        messageId: 'a2',
        role: 'assistant',
        content: '<think>still thinking',
      },
    ];
    const [open] = buildSections(streaming);
    expect(open.parsedAssistantMessage).toContain('</think>');
    expect(open.thinkingEnded).toBe(false);
  });

  it('strips citation markers when sources are missing', () => {
    const messages: Message[] = [
      { ...base, messageId: 'u1', role: 'user', content: 'Q' },
      {
        ...base,
        messageId: 'a1',
        role: 'assistant',
        content: 'Answer [1] and [2].',
      },
    ];
    const [section] = buildSections(messages);
    expect(section.parsedAssistantMessage).toBe('Answer  and .');
    expect(section.speechMessage).toBe('Answer  and .');
  });

  it('keeps non-numeric brackets and skips missing source urls', () => {
    const messages: Message[] = [
      { ...base, messageId: 'u1', role: 'user', content: 'Q' },
      {
        ...base,
        messageId: 'src1',
        role: 'source',
        sources: [{ pageContent: 'x', metadata: {} }],
      },
      {
        ...base,
        messageId: 'a1',
        role: 'assistant',
        content: 'See [note] and [1] and [2].',
      },
    ];
    const [section] = buildSections(messages);
    expect(section.parsedAssistantMessage).toContain('[note]');
    expect(section.parsedAssistantMessage).not.toContain('[1]');
    expect(section.parsedAssistantMessage).not.toContain('[2]');
  });

  it('splits consecutive user turns into separate sections', () => {
    const messages: Message[] = [
      { ...base, messageId: 'u1', role: 'user', content: 'First' },
      { ...base, messageId: 'a1', role: 'assistant', content: 'A1' },
      { ...base, messageId: 'u2', role: 'user', content: 'Second' },
      { ...base, messageId: 'a2', role: 'assistant', content: 'A2' },
    ];
    const sections = buildSections(messages);
    expect(sections).toHaveLength(2);
    expect(sections[0].assistantMessage?.content).toBe('A1');
    expect(sections[1].assistantMessage?.content).toBe('A2');
  });
});
