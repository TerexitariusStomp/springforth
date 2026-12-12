import { describe, expect, it, vi } from 'vitest';
import { evaluatorJob } from '../src/evaluator.ts';

describe('evaluator service client', () => {
  it('sends the configured bearer token without inventing a fallback lane', async () => {
    let authorization = '';
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      authorization = String((init?.headers as Record<string, string> | undefined)?.authorization ?? '');
      return new Response(JSON.stringify({
        evaluator: 'test', job: 'health', inputHash: 'a'.repeat(64),
        outputHash: 'b'.repeat(64), dependencies: {}, result: { ok: true },
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }));
    const out = await evaluatorJob(
      { EVALUATOR_URL: 'https://evaluator.example', EVALUATOR_TOKEN: 'secret' },
      'health', {},
    );
    expect(out.ok).toBe(true);
    expect(authorization).toBe('Bearer secret');
    vi.unstubAllGlobals();
  });

  it('is explicitly unavailable without EVALUATOR_URL', async () => {
    const out = await evaluatorJob({}, 'health', {});
    expect(out).toMatchObject({ ok: false, error: 'EVALUATOR_URL not configured' });
  });
});
