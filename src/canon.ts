import { createHash } from 'node:crypto';
import canonicalize from 'canonicalize';

// RFC 8785 canonical JSON — the byte contract shared by the TypeScript
// Worker, evaluator, export verifier, and independent reviewers. Do not
// replace canonicalize() with JSON.stringify: key order and number
// serialization are the verification surface.
export function canonicalJson(value: unknown): string {
  const out = canonicalize(value);
  if (out == null) throw new Error('value is not JSON-canonicalizable');
  return out;
}

export const sha256Text = (text: string) =>
  createHash('sha256').update(text, 'utf8').digest('hex');

export const sha256Canonical = (value: unknown) => sha256Text(canonicalJson(value));
