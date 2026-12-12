import { fetchOk, makeErr } from './adapters/fetch.ts';

export type EvaluatorEnv = { EVALUATOR_URL?: string; EVALUATOR_TOKEN?: string };

export interface EvaluatorResponse {
  evaluator: string;
  job: string;
  inputHash: string;
  outputHash: string;
  dependencies: Record<string, string>;
  result: unknown;
}

// Optional scientific evaluator lane. Production availability is explicit:
// when EVALUATOR_URL is absent or fails, callers store an unavailable state
// rather than silently substituting an ad-hoc approximation. Offline
// verification uses the same Python package through scripts/evaluator-cli.mjs.
export async function evaluatorJob(
  env: EvaluatorEnv, job: string, input: unknown, timeoutMs = 30_000,
): Promise<{ ok: true; response: EvaluatorResponse } | { ok: false; error: string }> {
  if (!env.EVALUATOR_URL) return { ok: false, error: 'EVALUATOR_URL not configured' };
  const err = makeErr();
  const res = await fetchOk(fetch, `${env.EVALUATOR_URL.replace(/\/$/, '')}/evaluate`, err, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(env.EVALUATOR_TOKEN ? { authorization: `Bearer ${env.EVALUATOR_TOKEN}` } : {}),
    },
    body: JSON.stringify({ job, input }),
  }, timeoutMs);
  if (!res) return { ok: false, error: err.get() || 'evaluator request failed' };
  const body = await res.json().catch(() => null) as EvaluatorResponse | null;
  if (!body?.result || !body.outputHash) return { ok: false, error: 'evaluator returned malformed response' };
  return { ok: true, response: body };
}
