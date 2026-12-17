/**
 * @fileoverview Unit tests for NotebookLM demo HTML builders.
 */
import { describe, expect, it } from 'vitest';
import {
  DOCS_ADMIN_GUIDE,
  DOCS_DEPLOY,
  DOCS_HELP,
  LIVE_ORIGIN,
  adminPageHtml,
  docsPageHtml,
} from '../src/ui-pages';

describe('docs constants', () => {
  it('points at the live docs and workers origin', () => {
    expect(DOCS_HELP).toContain('/docs/notebooklm');
    expect(DOCS_ADMIN_GUIDE).toContain('admin-login');
    expect(DOCS_DEPLOY).toContain('deploy');
    expect(LIVE_ORIGIN).toMatch(/^https:\/\//);
  });
});

describe('docsPageHtml', () => {
  it('renders nav links and fumadocs anchors', () => {
    const html = docsPageHtml();
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('NotebookLM API docs');
    expect(html).toContain(DOCS_HELP);
    expect(html).toContain(DOCS_ADMIN_GUIDE);
    expect(html).toContain(DOCS_DEPLOY);
    expect(html).toContain('href="/admin"');
  });
});

describe('adminPageHtml', () => {
  it('renders the login form and client script hooks', () => {
    const html = adminPageHtml();
    expect(html).toContain('NotebookLM admin');
    expect(html).toContain('id="token"');
    expect(html).toContain('id="login"');
    expect(html).toContain('id="login2fa"');
    expect(html).toContain("action: 'login'");
    expect(html).toContain(DOCS_ADMIN_GUIDE);
  });
});
