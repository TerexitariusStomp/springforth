import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { canonicalJson } from '../src/canon.ts';

const fixtures: unknown[] = [
  { b: 1, a: { z: [true, null], y: 2.5 } },
  { unicode: 'café ☕.swahili:habari', empty: '', nested: [{ z: 0, a: -0 }] },
  { integers: [0, 1, -1, 9007199254740991], decimals: [1e-6, 1e21, 3.141592653589793] },
];

describe('cross-runtime RFC 8785 canonicalization', () => {
  it('TypeScript canonicalize and Python rfc8785 emit identical bytes on fixtures', () => {
    const py = 'evaluator/.venv/bin/python';
    if (!existsSync(py)) return;
    for (const fixture of fixtures) {
      const script = 'import json,sys,rfc8785; print(rfc8785.dumps(json.loads(sys.argv[1])).decode())';
      const r = spawnSync(py, ['-c', script, JSON.stringify(fixture)], { encoding: 'utf8' });
      expect(r.status).toBe(0);
      expect(canonicalJson(fixture)).toBe(r.stdout.trimEnd());
    }
  });
});
