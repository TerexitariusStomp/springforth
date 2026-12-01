// OTS receipt parser tests — crafted detached-timestamp fixtures, the
// same shapes the 2026-11 review used to show "HTTP 200 → attested"
// was unsound (empty body, wrong commitment, still-pending, malformed).
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { verifyOtsReceipt, applyOtsOp } from '../src/ots.ts';

const MAGIC = [
  0x00, 0x4f, 0x70, 0x65, 0x6e, 0x54, 0x69, 0x6d, 0x65, 0x73, 0x74, 0x61,
  0x6d, 0x70, 0x73, 0x00, 0x00, 0x50, 0x72, 0x6f, 0x6f, 0x66, 0x00, 0xbf,
  0x89, 0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94,
];
const PENDING_TAG = [0x83, 0xdf, 0xe3, 0x0d, 0x2e, 0xf9, 0x0c, 0x8e];
const BTC_TAG = [0x05, 0x88, 0x96, 0x0d, 0x73, 0xd7, 0x19, 0x01];

const sha256hex = (b: Uint8Array) =>
  createHash('sha256').update(b).digest('hex');
const toHex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const hexBytes = (h: string) => Uint8Array.from(h.match(/../g)!.map((x) => parseInt(x, 16)));
const digest = (s: string) => hexBytes(sha256hex(new TextEncoder().encode(s)));

const varuint = (n: number) => {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.push(((n & 0x7f) | 0x80) & 0xff);
  return Uint8Array.from(out.reverse());
};
const varbytes = (b: number[]) => Uint8Array.from([b.length, ...b]);
const attestation = (tag: number[], payload: number[]) =>
  Uint8Array.from([0x00, ...tag, payload.length, ...payload]);

// header: MAGIC + major(1) + sha256 tag(0x08) + 32-byte digest
const head = (d: Uint8Array) => Uint8Array.from([...MAGIC, 0x01, 0x08, ...d]);
const cat = (...parts: Uint8Array[]) => {
  const r = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { r.set(p, o); o += p.length; }
  return r;
};

const uri = [...new TextEncoder().encode('https://a.calendar')];

describe('verifyOtsReceipt', () => {
  it('empty bytes are invalid — never attested', async () => {
    const r = await verifyOtsReceipt(new Uint8Array(0), 'ab'.repeat(32));
    expect(r.verdict).toBe('invalid');
  });

  it('garbage / wrong magic is invalid', async () => {
    const r = await verifyOtsReceipt(new TextEncoder().encode('{"ok":true}'), 'ab'.repeat(32));
    expect(r.verdict).toBe('invalid');
  });

  it('a receipt committing a different digest is invalid', async () => {
    const ours = 'ab'.repeat(32);
    const receipt = cat(head(digest('other')), attestation(PENDING_TAG, uri));
    const r = await verifyOtsReceipt(receipt, ours);
    expect(r.verdict).toBe('invalid');
    expect(r.detail).toMatch(/digest mismatch/);
  });

  it('a well-formed pending receipt stays pending', async () => {
    const d = digest('file-sha256');
    const receipt = cat(head(d), attestation(PENDING_TAG, uri));
    const r = await verifyOtsReceipt(receipt, toHex(d));
    expect(r.verdict).toBe('pending');
    expect(r.attestations).toEqual(['pending']);
  });

  it('a Bitcoin attestation on a plain path upgrades to attested', async () => {
    const d = digest('file-sha256');
    const receipt = cat(head(d), attestation(BTC_TAG, [...varuint(850000)]));
    const r = await verifyOtsReceipt(receipt, toHex(d));
    expect(r.verdict).toBe('attested');
    expect(r.attestations).toContain('bitcoin');
  });

  it('ops are applied — append + sha256 path binds correctly', async () => {
    const d = digest('file-sha256');
    const arg = digest('merkle-sibling');
    // msg' = arg || msg ; msg'' = sha256(msg') ; then attestation
    const receipt = cat(
      head(d),
      Uint8Array.from([0xf0, 0x20, ...arg]),   // append 32 bytes
      Uint8Array.from([0x08]),                  // sha256
      attestation(BTC_TAG, [...varuint(850001)]),
    );
    const r = await verifyOtsReceipt(receipt, toHex(d));
    expect(r.verdict).toBe('attested');
  });

  it('truncated attestation is invalid, not pending', async () => {
    const d = digest('file-sha256');
    const receipt = cat(head(d), Uint8Array.from([0x00, 0x83, 0xdf]));
    const r = await verifyOtsReceipt(receipt, toHex(d));
    expect(r.verdict).toBe('invalid');
  });

  it('trailing bytes after the tree are invalid', async () => {
    const d = digest('file-sha256');
    const receipt = cat(head(d), attestation(PENDING_TAG, uri), Uint8Array.from([0xde, 0xad]));
    const r = await verifyOtsReceipt(receipt, toHex(d));
    expect(r.verdict).toBe('invalid');
  });

  it('a fork reaches attestations on both branches', async () => {
    const d = digest('file-sha256');
    const receipt = cat(
      head(d),
      Uint8Array.from([0xff]),                    // fork
      attestation(PENDING_TAG, uri),              // branch 1: pending
      attestation(BTC_TAG, [...varuint(850000)]), // branch 2: bitcoin
    );
    const r = await verifyOtsReceipt(receipt, toHex(d));
    expect(r.verdict).toBe('attested');
    expect(r.attestations).toEqual(['pending', 'bitcoin']);
  });
});

// 2026-11-30 DizAstraDex pass — the calendar protocol returns a raw
// Timestamp serialization (tree only, no detached magic), op order was
// inverted, and attestation payloads weren't validated.
describe('raw Timestamp wire format (calendar responses)', () => {
  it('a raw Timestamp with only a pending attestation is pending', async () => {
    const d = digest('submitted');
    const r = await verifyOtsReceipt(attestation(PENDING_TAG, uri), toHex(d));
    expect(r.verdict).toBe('pending');
  });

  it('a raw Timestamp reaching bitcoin is attested', async () => {
    const d = digest('submitted');
    const r = await verifyOtsReceipt(
      attestation(BTC_TAG, [...varuint(850000)]), toHex(d));
    expect(r.verdict).toBe('attested');
  });

  it('a raw Timestamp with an op path is attested', async () => {
    const d = digest('submitted');
    const arg = digest('merkle-sibling');
    const raw = cat(
      Uint8Array.from([0xf0, 0x20, ...arg]),   // append
      Uint8Array.from([0x08]),                  // sha256
      attestation(BTC_TAG, [...varuint(850000)]),
    );
    const r = await verifyOtsReceipt(raw, toHex(d));
    expect(r.verdict).toBe('attested');
  });
});

describe('attestation payload validation (2026-11-30)', () => {
  const d = digest('file-sha256');
  it('an empty block-height payload is invalid, not attested', async () => {
    const r = await verifyOtsReceipt(
      cat(head(d), attestation(BTC_TAG, [])), toHex(d));
    expect(r.verdict).toBe('invalid');
    expect(r.detail).toMatch(/empty block-height/);
  });

  it('trailing bytes inside the height payload are invalid', async () => {
    const r = await verifyOtsReceipt(
      cat(head(d), attestation(BTC_TAG, [...varuint(850000), 0xff, 0xff])), toHex(d));
    expect(r.verdict).toBe('invalid');
  });

  it('an empty pending URI is invalid', async () => {
    const r = await verifyOtsReceipt(
      cat(head(d), attestation(PENDING_TAG, [])), toHex(d));
    expect(r.verdict).toBe('invalid');
  });

  it('a non-utf8 pending URI is invalid', async () => {
    const r = await verifyOtsReceipt(
      cat(head(d), attestation(PENDING_TAG, [0xff, 0xfe, 0xfd])), toHex(d));
    expect(r.verdict).toBe('invalid');
  });
});

describe('op order (upstream op.py semantics)', () => {
  const msg = Uint8Array.from([1, 2, 3]);
  const arg = Uint8Array.from([9]);
  it('0xf0 append is msg + arg', async () => {
    expect([...(await applyOtsOp(0xf0, arg, msg))!]).toEqual([1, 2, 3, 9]);
  });
  it('0xf1 prepend is arg + msg', async () => {
    expect([...(await applyOtsOp(0xf1, arg, msg))!]).toEqual([9, 1, 2, 3]);
  });
});
