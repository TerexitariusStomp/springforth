# Vendored skills — provenance

| Skill | Upstream | License | Version |
|---|---|---|---|
| `.agents/skills/styleseed/` (unified router + internal `workflows/ss-*` + node scripts) | https://github.com/bitjaru/styleseed (`npx skills add bitjaru/styleseed`, edge channel) | MIT (`licenses/STYLESEED-MIT.txt`) | engine 5.0.0, upstream `2745f04c3bec`, core rev `sha256:66e6dba043f3f406049faf55a43f2ff11b099d9f4073fb16eddb3607b2aba1e8`, skills dist rev `sha256:90d676426f895a71749a39973d7d4e841370767fbea768e0a5f189dac4c65f45` |
| `claude-design/` | Hermes `creative/` skill (BadTechBandit) | MIT | 1.1.0 |
| `popular-web-designs/` (54 real design systems) | VoltAgent/awesome-design-md via Hermes | MIT | 1.0.0 |
| `design-md/` (Google DESIGN.md spec) | Hermes `creative/` skill | MIT | — |

## StyleSeed 5.x migration

The current upstream distribution registers one `styleseed` skill. The former
split host registrations (`ss-*`, `styleseed`, `styleseed-engine`) are archived
at `.devin/skills/styleseed-backups/legacy-split-5.0.0/` for migration review
and are not active skill registrations or a runtime dependency.

Use the internal workflow documents/scripts through the unified skill path:

```bash
# Read-only install/bundle health
node .agents/skills/styleseed/workflows/ss-resolve/scripts/styleseed-doctor.mjs --project-root .

# Compile a design bundle for one artifact; use the project default agent codex
node .agents/skills/styleseed/workflows/ss-resolve/scripts/resolve-context.mjs \
  --project-root . --artifact <id> --agent codex

# Deterministic design score (SS001–SS006)
node .agents/skills/styleseed/workflows/ss-score/scripts/styleseed-check.mjs scan \
  --project-root . --artifact <id> --format json

# Exact revision/update health
node .agents/skills/styleseed/workflows/ss-update/scripts/check-update.mjs \
  --project-root . --json --require-current
```

ss-verify remains a workflow, not a slash command: screenshot the rendered page
with Playwright, read the PNG, score the golden rules against the pixels, fix,
and re-shoot when an authorized build/repair task requires it.
