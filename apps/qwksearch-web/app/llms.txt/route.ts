/**
 * Agent-friendly docs index (Parallel-style llms.txt) for QwkSearch.
 */
import { getLLMsTxt } from 'qwksearch-help-docs/llms';

export const revalidate = false;

export function GET(request: Request) {
  const origin = new URL(request.url).origin;
  return new Response(getLLMsTxt(origin), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
