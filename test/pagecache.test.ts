import { describe, expect, it, vi } from 'vitest';
import worker, { type Env } from '../src/index.ts';

const pageKey = (url: string, epoch: string, variant = 'h') =>
  `pages/${epoch}/${encodeURIComponent(`${url}|${variant}`)}`;

const r2Object = (body: string, at: number) => ({
  customMetadata: {
    at: String(at), status: '200', h: JSON.stringify([['content-type', 'text/html']]),
  },
  text: async () => body,
});

function envWithPage(url: string, body: string, at: number): Env {
  const key = pageKey(url, '1');
  const stmt = (sql: string, args: unknown[] = []): never => ({
    bind: (...a: unknown[]) => stmt(sql, a),
    first: async () => args[0] === 'clc-sync'
      ? { json: JSON.stringify({ lastDone: new Date().toISOString() }) }
      : null,
    all: async () => ({ results: [] }),
    run: async () => ({ success: true, meta: { changes: 0 } }),
  }) as never;
  return {
    DB: { prepare: (sql: string) => stmt(sql) },
    PAGES: {
      get: async (k: string) => {
        if (k === 'page-epoch') return { text: async () => '1' };
        if (k === key) return r2Object(body, at);
        return null;
      },
      put: async () => undefined,
    },
  } as unknown as Env;
}

describe('anonymous page cache', () => {
  it('serves a write-valid expired page when the cold render fails', async () => {
    const url = 'https://x.test/impact';
    const env = envWithPage(url, 'cached impact page', Date.now() - 61_000);
    const handle = vi.spyOn(worker, 'handle').mockImplementation(async () =>
      new Response('cold render failed', { status: 500 }));
    try {
      const res = await worker.fetch(new Request(url, {
        headers: { accept: 'text/html' },
      }), env, undefined as never);
      expect(res.status).toBe(200);
      expect(res.headers.get('x-sf-stale')).toBe('1');
      expect(await res.text()).toBe('cached impact page');
    } finally {
      handle.mockRestore();
    }
  });

  it('does not substitute a stale page for a redirect', async () => {
    const url = 'https://x.test/rounds';
    const env = envWithPage(url, 'cached rounds page', Date.now() - 61_000);
    const handle = vi.spyOn(worker, 'handle').mockImplementation(async () =>
      new Response(null, { status: 302, headers: { location: '/fund#rounds' } }));
    try {
      const res = await worker.fetch(new Request(url, {
        headers: { accept: 'text/html' },
      }), env, undefined as never);
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe('/fund#rounds');
    } finally {
      handle.mockRestore();
    }
  });
});
