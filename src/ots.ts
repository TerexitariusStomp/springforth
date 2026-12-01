// Minimal OpenTimestamps timestamp verifier.
//
// Parses a receipt — detached .ots file or raw Timestamp serialization —
// and checks that a completed attestation binds to the exact digest we
// submitted — the checks the 2026-11 external review
// (DizAstraDex) asked for instead of "HTTP 200 → attested":
//   - structural parse against the real format (not a status label)
//   - the committed file digest must equal our anchor subject
//   - 'attested' only when a computable op-path reaches a Bitcoin (or
//     Litecoin) block attestation; pending-attestation-only receipts
//     stay 'pending'; malformed / wrong-commitment bytes are 'invalid'
//
// What this does NOT do: verify the Bitcoin attestation against the
// chain itself (that needs a Bitcoin node — `ots verify` is the final
// step). An 'attested' verdict means the receipt carries a well-formed
// block attestation for our digest; receipts stay published so anyone
// can run the full check. Spec: python-opentimestamps
// (opentimestamps/core/{timestamp,serialize,op,notary}.py).

export type OtsVerdict = 'attested' | 'pending' | 'invalid';

export interface OtsResult {
  verdict: OtsVerdict;
  // attestation tags reached on paths we could fully compute — each
  // entry 'bitcoin' | 'litecoin' | 'pending' | 'unknown:<hex tag>'.
  attestations: string[];
  // set when at least one op-path used an algorithm we can't compute
  // here (keccak/ripemd160) — those branches' attestations don't count.
  uncomputablePaths?: true;
  detail?: string;
}

const MAGIC = Uint8Array.from([
  0x00, 0x4f, 0x70, 0x65, 0x6e, 0x54, 0x69, 0x6d, 0x65, 0x73, 0x74, 0x61,
  0x6d, 0x70, 0x73, 0x00, 0x00, 0x50, 0x72, 0x6f, 0x6f, 0x66, 0x00, 0xbf,
  0x89, 0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94,
]);

const TAG_PENDING = '83dfe30d2ef90c8e';
const TAG_BITCOIN = '0588960d73d71901';
const TAG_LITECOIN = '06869a0d73d71b45';
const TAG_ETHEREUM = '30fe8087b5c7ead7';

const MAX_MSG = 4096;      // Op.MAX_MSG_LENGTH
const MAX_DEPTH = 256;     // python lib's recursion limit
const MAX_PATHS = 4096;    // fork fan-out bound — receipts are small

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const eq = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);
const concat = (a: Uint8Array, b: Uint8Array) => {
  const r = new Uint8Array(a.length + b.length); r.set(a); r.set(b, a.length); return r;
};

class Reader {
  pos = 0;
  constructor(private b: Uint8Array) {}
  byte(): number {
    if (this.pos >= this.b.length) throw new Error('truncated');
    return this.b[this.pos++]!;
  }
  bytes(n: number): Uint8Array {
    if (this.pos + n > this.b.length) throw new Error('truncated');
    const r = this.b.subarray(this.pos, this.pos + n); this.pos += n; return r;
  }
  varuint(): number {
    let v = 0, shift = 0;
    for (let i = 0; i < 9; i++) {
      const b = this.byte();
      v |= (b & 0x7f) << shift;
      if (!(b & 0x80)) return v;
      shift += 7;
    }
    throw new Error('varuint too long');
  }
  varbytes(max: number): Uint8Array {
    const n = this.varuint();
    if (n > max) throw new Error('varbytes too long');
    return this.bytes(n);
  }
  get done() { return this.pos === this.b.length; }
}

const sha = async (alg: 'SHA-1' | 'SHA-256', msg: Uint8Array) =>
  new Uint8Array(await crypto.subtle.digest(alg, msg as BufferSource));

// One timestamp node: ops transform msg, attestations terminate paths.
// Uncomputable ops end the path with verdict 'uncomputable'.
async function* walk(
  r: Reader, msg: Uint8Array, depth: number, budget: { paths: number },
): AsyncGenerator<{ tag: string; bound: boolean }> {
  if (depth > MAX_DEPTH) throw new Error('recursion limit');
  if (msg.length > MAX_MSG) throw new Error('msg too long');
  for (;;) {
    let tag = r.byte();
    while (tag === 0xff) {           // fork — another branch at this msg
      if (--budget.paths < 0) throw new Error('fork limit');
      yield* branch(r, msg, depth, budget);
      tag = r.byte();
    }
    if (--budget.paths < 0) throw new Error('fork limit');
    yield* branchInner(r, msg, tag, depth, budget);
    return;
  }
}

async function* branch(r: Reader, msg: Uint8Array, depth: number, budget: { paths: number }) {
  yield* branchInner(r, msg, r.byte(), depth, budget);
}

async function* branchInner(
  r: Reader, msg: Uint8Array, tag: number, depth: number, budget: { paths: number },
) {
  if (tag === 0x00) {                // attestation — terminal for this path
    const attTag = hex(r.bytes(8));
    const payload = r.varbytes(MAX_MSG);
    // Validate the payload by attestation type — a structurally read tag
    // with a garbage payload is a corrupt receipt, not an attestation
    // (2026-11-30 DizAstraDex: empty/unfinished Bitcoin-height payloads
    // and malformed pending URIs used to pass).
    if (attTag === TAG_BITCOIN || attTag === TAG_LITECOIN || attTag === TAG_ETHEREUM) {
      // Block-header attestations carry exactly one varuint block height.
      if (!payload.length) throw new Error('empty block-height attestation');
      const pr = new Reader(payload);
      pr.varuint();
      if (!pr.done) throw new Error('trailing bytes in block-height attestation');
    } else if (attTag === TAG_PENDING) {
      // PendingAttestation payload is a utf-8 calendar URI — nonempty
      // and decodable, or the receipt is corrupt.
      if (!payload.length) throw new Error('empty pending attestation');
      try { new TextDecoder('utf-8', { fatal: true }).decode(payload); }
      catch { throw new Error('malformed pending-attestation URI'); }
    }
    yield { tag: attTag, bound: true };
    return;
  }
  // Binary ops read an arg; unary ops don't.
  const arg = (tag === 0xf0 || tag === 0xf1) ? r.varbytes(MAX_MSG) : new Uint8Array(0);
  if (tag === 0x03 || tag === 0x67) {   // ripemd160 / keccak — not in WebCrypto
    yield { tag: 'uncomputable', bound: false };
    return;
  }
  const next = await applyOtsOp(tag, arg, msg);
  if (next === null) throw new Error(`unknown op 0x${tag.toString(16)}`);
  yield* walk(r, next, depth + 1, budget);
}

// Op transforms per upstream opentimestamps/core/op.py — exported so the
// order is testable: a parseable path "binds" either direction, so the
// inverted-order finding (2026-11-30 DizAstraDex) is only lockable here.
export async function applyOtsOp(
  tag: number, arg: Uint8Array, msg: Uint8Array,
): Promise<Uint8Array | null> {
  switch (tag) {
    case 0xf0: return concat(msg, arg);       // OpAppend:  msg + arg
    case 0xf1: return concat(arg, msg);       // OpPrepend: arg + msg
    case 0xf2: return Uint8Array.from([...msg].reverse());
    case 0xf3: return new TextEncoder().encode(hex(msg));
    case 0x08: return sha('SHA-256', msg);
    case 0x02: return sha('SHA-1', msg);
    default: return null;
  }
}

// Verify an OTS receipt against the hex digest it should commit. Two wire
// shapes exist on the calendar protocol (2026-11-30 DizAstraDex: the
// submit helper only accepted the first):
//   - detached .ots file: magic + version + hashop + digest + tree —
//     what `ots verify` and upgrades produce
//   - raw Timestamp serialization: the tree alone, evaluated from the
//     submitted digest — what POST /digest and GET /timestamp return
// For the raw form there is no embedded digest to compare — the check IS
// that op-paths starting from our digest reach attestations.
export async function verifyOtsReceipt(
  receipt: Uint8Array, digestHex: string,
): Promise<OtsResult> {
  try {
    if (!receipt.length) return { verdict: 'invalid', attestations: [], detail: 'empty receipt' };
    const r = new Reader(receipt);
    const expected = Uint8Array.from(digestHex.match(/../g)!.map((h) => parseInt(h, 16)));
    if (expected.length !== 32)
      return { verdict: 'invalid', attestations: [], detail: 'bad expected digest' };
    const detached = receipt.length > MAGIC.length
      && eq(receipt.subarray(0, MAGIC.length), MAGIC);
    if (detached) {
      r.bytes(MAGIC.length);
      if (r.byte() !== 1) return { verdict: 'invalid', attestations: [], detail: 'unsupported major version' };
      const hashOp = r.byte();
      if (hashOp !== 0x08)
        return { verdict: 'invalid', attestations: [], detail: `file hash op 0x${hashOp.toString(16)} — sha256 expected` };
      if (!eq(r.bytes(32), expected))
        return { verdict: 'invalid', attestations: [], detail: 'committed digest mismatch' };
    }

    const atts: string[] = [];
    let uncomputable = false;
    for await (const a of walk(r, expected, 0, { paths: MAX_PATHS })) {
      if (!a.bound) { uncomputable = true; continue; }
      atts.push(
        a.tag === TAG_BITCOIN ? 'bitcoin'
        : a.tag === TAG_LITECOIN ? 'litecoin'
        : a.tag === TAG_ETHEREUM ? 'ethereum'
        : a.tag === TAG_PENDING ? 'pending'
        : `unknown:${a.tag}`);
    }
    if (!r.done) return { verdict: 'invalid', attestations: atts, detail: 'trailing bytes' };
    if (!atts.length)
      return { verdict: 'invalid', attestations: [], uncomputablePaths: uncomputable || undefined, detail: 'no attestations' };
    const confirmed = atts.some((a) => a === 'bitcoin' || a === 'litecoin' || a === 'ethereum');
    return {
      verdict: confirmed ? 'attested' : 'pending',
      attestations: atts,
      uncomputablePaths: uncomputable || undefined,
    };
  } catch (e) {
    return { verdict: 'invalid', attestations: [], detail: String(e).slice(0, 120) };
  }
}

// Decode the base64 receipt stored on anchor rows.
export const decodeReceipt = (b64: string): Uint8Array =>
  Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export const encodeReceipt = (b: Uint8Array): string =>
  btoa(String.fromCharCode(...b));

const hexBytes = (h: string) =>
  Uint8Array.from(h.match(/../g)!.map((x) => parseInt(x, 16)));

// Submit a digest to one OTS calendar. The response is validated BEFORE
// the caller stores it — an HTTP 200 carrying bytes that don't parse, or
// that commit a different digest, is a failed submission, not an anchor.
export async function otsSubmitDigest(
  cal: string, digestHex: string,
): Promise<
  | { ok: true; receipt: string; status: 'pending' | 'attested'; attestations: string[] }
  | { ok: false; error: string }
> {
  const r = await fetch(`${cal}/digest`, { method: 'POST', body: hexBytes(digestHex) });
  if (!r.ok) return { ok: false, error: `http ${r.status}` };
  const bytes = new Uint8Array(await r.arrayBuffer());
  const res = await verifyOtsReceipt(bytes, digestHex);
  if (res.verdict === 'invalid')
    return { ok: false, error: `invalid receipt (${res.detail ?? 'unparseable'})` };
  return { ok: true, receipt: encodeReceipt(bytes), status: res.verdict, attestations: res.attestations };
}

// Poll a calendar for an upgraded receipt. 404 = not aggregated yet —
// still legitimately pending. Any 200 is parsed against the committed
// digest: a completed attestation upgrades, a still-pending receipt
// refreshes the stored bytes, and anything unparseable or
// wrong-commitment is reported so callers keep the prior receipt.
export type OtsPoll =
  | { state: 'attested'; receipt: string; attestations: string[] }
  | { state: 'pending'; receipt?: string }
  | { state: 'unreachable' }
  | { state: 'invalid'; detail: string };

export async function otsPollUpgrade(cal: string, digestHex: string): Promise<OtsPoll> {
  let r: Response;
  try {
    r = await fetch(`${cal}/timestamp/${digestHex}`);
  } catch {
    return { state: 'unreachable' };
  }
  if (r.status === 404) return { state: 'pending' };
  if (!r.ok) return { state: 'unreachable' };
  const bytes = new Uint8Array(await r.arrayBuffer());
  const res = await verifyOtsReceipt(bytes, digestHex);
  if (res.verdict === 'attested')
    return { state: 'attested', receipt: encodeReceipt(bytes), attestations: res.attestations };
  if (res.verdict === 'pending') return { state: 'pending', receipt: encodeReceipt(bytes) };
  return { state: 'invalid', detail: res.detail ?? 'unparseable or wrong-commitment receipt' };
}
