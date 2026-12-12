# Upstream provenance

- Repository: https://github.com/Jmiller4/qf-variants
- Commit: 0f66ea9dbf95bcbaf7176c3c20f00841f303405e
- License: GPL-3.0-only (see COPYING)
- Vendored files: qf-variants.py (renamed qf_variants.py), other_mechanisms.py
- Springforth patch series: `+sf2` — sf1 removed plotting-only matplotlib dependency,
  added optional pairwise trust-discount coefficients, and added the upstreamable
  CO-QF Algorithm 2 helper; sf2 removes pandas `inplace=True` mutation in
  alignment/cluster cleanup for pandas 4 compatibility while preserving returned
  frame semantics.
