#!/usr/bin/env node
// Thin bridge to the pinned Python evaluator. The verifier invokes this
// package rather than maintaining a second scientific implementation in
// JavaScript. Returns structured unavailability when Python/dependencies
// are absent so offline structural verification can still run.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const evaluatorDir = join(root, 'evaluator');

export function runEvaluatorJob(job, input, opts = {}) {
  const entry = join(evaluatorDir, '.venv/bin/springforth-eval');
  const useVenv = existsSync(entry);
  const cmd = useVenv ? entry : (process.env.PYTHON ?? 'python3');
  const args = useVenv ? [job, '-'] : ['-m', 'springforth_eval.cli', job, '-'];
  const r = spawnSync(cmd, args, {
    cwd: evaluatorDir,
    input: JSON.stringify(input),
    encoding: 'utf8',
    timeout: opts.timeoutMs ?? 120_000,
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, PYTHONPATH: evaluatorDir },
  });
  if (r.error) return { ok: false, error: String(r.error.message ?? r.error) };
  if (r.status !== 0)
    return { ok: false, error: (r.stderr || r.stdout || `exit ${r.status}`).trim().slice(0, 1000) };
  try {
    return { ok: true, response: JSON.parse(r.stdout) };
  } catch (e) {
    return { ok: false, error: `evaluator returned non-JSON output: ${e.message}` };
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [job, inputPath] = process.argv.slice(2);
  if (!job) {
    console.error('usage: node scripts/evaluator-cli.mjs <job> [input.json|-]');
    process.exit(2);
  }
  const { readFileSync } = await import('node:fs');
  const input = inputPath && inputPath !== '-'
    ? JSON.parse(readFileSync(inputPath, 'utf8'))
    : JSON.parse(readFileSync(0, 'utf8'));
  const r = runEvaluatorJob(job, input);
  if (!r.ok) {
    console.error(r.error);
    process.exit(1);
  }
  console.log(JSON.stringify(r.response, null, 2));
}
