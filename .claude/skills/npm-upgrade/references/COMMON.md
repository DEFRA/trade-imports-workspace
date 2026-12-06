# Common Reference — NPM Upgrade

Shared reference for all npm-upgrade phases.

Every command below is a `tim` command. With `--json`, each gives its
report as the JSON envelope's `.result`.

## Prerequisites

- VPN connected (Defra/Artifactory access)
- On the feature branch with a clean working directory
- Node version correct (`nvm use`)

## Scripts (cheat-sheet)

| Command | Phase | Purpose |
|--------|-------|---------|
| `tim npm upgrade` | All | Single dispatcher (`--phase 0\|1\|2\|3\|4`) |
| `tim npm audit baseline` | 0, 2 | Run one repo's audit-ci check; report failing, allowlisted, stale and fixable-allowlisted advisories |
| `tim npm audit allow` | 0–4 | Write or renew one `audit-ci.jsonc` allowlist entry (refuses an advisory with a fix, or an expiry over 3 months) |
| `tim npm audit forget` | 2–3 | Drop entries from `allowlist.{repo}.json` after a hand rollback (the implementor's; scripts do it themselves) |
| `tim npm audit gate` | 2–3 | Audit after one package upgrade; allowlist advisories with no fix when given an owner and expiry |
| `tim npm exec --repo R -- <npm args>` | 2–3 | Run npm in a repo at its real path, so a symlinked workspace never rewrites the lockfile |
| `tim npm refresh-lockfile` | 2 | End-of-batch `npm update` of transitive dependencies, checked and committed |
| `tim npm reset-overrides` | 4 | Remove overrides in a throwaway worktree, keep only the proven ones, commit |
| `tim npm discover` | 1 | Find outdated packages + seed `packages.{repo}.json` |
| `tim npm context prebake` | 1 | Per-package context bundle (best-effort) |
| `tim npm context best-practices` | 1 | Per-repo best-practices bundle |
| `tim npm packages set-classification` / `tim npm packages set-status` | All | JSON state writers (atomic) |
| `tim npm packages list` / `tim npm packages counts` | All | JSON state queries |
| `tim npm packages verify` | 1 | Phase 1 gate |
| `tim npm run-auto` | 2 | Per-repo automated runner |
| `tim npm upgrade-one` | 2 | Internal: install + test + commit + rollback, JSON-aware |
| `tim npm run-manual` | 3 | Per-package manual runner (spawned by WALKER) |
| `tim deps policy` / `tim npm packages set-policy` | 1 (unattended) | A package's policy and set from `config/dependency-sets.json`; record them on every row |
| `tim npm packages add-evidence` / `tim npm packages check-evidence` | 1–3 (unattended) | Record a changelog item's evidence row; count it again after the edits |
| `tim npm packages render-evidence` | After 3 (unattended) | Packages and evidence tables for a pull request body, or `--json` with the clean flags |
| `tim deps evidence count` | 1–3 (unattended) | The hits a pattern has in a repo now |

## State model

All per-package state is in `packages.{repo}.json` under
`workareas/npm-upgrades/{run-id}/{repo}/`.
Schema: `assets/packages-table.md`.

There are no `.auto.md` / `.manual.md` plan files on disk — the
classification, risk, rationale, files_affected and change summary
all live in the JSON. `tim npm packages list --classification manual --json`
is the canonical query for "what needs manual work". With `--json`, every
`tim npm packages` command prints a tim JSON envelope: read its `.result`.

There are no `.todo` / `.inprogress` / `.done` / `.failed` marker
files either — implementation status lives on `implementation_status`
in the same JSON row.

## Tests-repo exception

`trade-imports-ins-tests` has **no unit-test suite** — it IS the
E2E suite (Playwright runner against the live stack). The per-package
`npm test` baseline + post-upgrade checks are SKIPPED for this repo
inside both `tim npm upgrade-one` and `tim npm run-manual`.

Instead, the orchestrating runner — `tim npm run-auto` for
the auto side, and the WALKER for the manual side — runs
`npm run test:docker-compose` **once at end of batch** as the integration
gate. A failure there means at least one of the just-landed
upgrades broke E2E; the upgrades are already committed, so the
operator decides whether to revert or fix forward (read
`test-results/*/error-context.md` to diagnose — never grep the
streaming log tail).

An unattended run never runs `test:docker-compose`: `tim npm run-auto
--unattended` skips it, and CI's "E2E Tests" check is the integration
gate.

## Failure Types

| Type | Cause | Action |
|------|-------|--------|
| Connectivity | VPN/Artifactory down | Stop, report to user |
| Baseline failure | Repo tests red before the upgrade | Stop this package and return `BASELINE RED`. The session fixes the tests on the branch in their own commit, re-runs to green, then starts the package again. Never skip it as someone else's problem |
| Install failure | Peer conflict etc. | Auto-demote: classification → manual, `demoted_from_auto: true`, failure_reason populated |
| Test failure after upgrade | Breaking change | Rollback, auto-demote (same as above) |
| Cascade failure | Rollback itself fails | Stop immediately, report — repo is in an inconsistent state |
| Audit red at baseline | Phase 0, or the audit before a package's install, fails (or cannot run). A repo with no `audit-ci.jsonc` is red in phase 0: adoption is required before phase 1 | Phase 0 exits 1 and phase 1 refuses. In phase 2, that package is marked failed (not demoted) and the repo's batch stops (`stopped` in the phase 2 summary), skipping the lockfile refresh. Not an upgrade issue: take the fix, or allowlist an advisory with no fix, then rerun |
| Audit could not run after an upgrade | Registry offline, `npm view` failing, audit-ci missing | Roll back, mark failed without demoting, stop the repo's batch (`stopped`). Rerun when the registry is back |
| Advisory with fix available | The audit after an upgrade fails on an advisory that has a fixed version, or an allowlisted advisory now has one (`fixable_allowlisted`) | Roll back, auto-demote with the GHSA as the reason. Take the fix; never allowlist it |
| New advisory with no fix | The audit after an upgrade fails only on advisories with no fixed version | `tim npm audit allow` writes the entries and they go in the upgrade's commit (needs `--allowlist-owner` and `--expiry-days`; without them, treated as above) |
| Commit refused | The repo's pre-commit hook (ins-administration runs the audit and the tests) rejects the commit | Roll back, auto-demote, failure_reason holds the hook output. Never `--no-verify` |

## Audit allowlist

Each repo that has adopted audit-ci keeps a comment-free
`audit-ci.jsonc` at its root (`"high": true`, never `skip-dev`). Every
entry has one shape:

```json
{"GHSA-xxxx-xxxx-xxxx": {"active": true, "notes": "<reason>. Owner: <name>", "expiry": "YYYY-MM-DD"}}
```

Write or renew entries only with `tim npm audit allow`. It refuses
an advisory that has a fixed version unless `--blocked-by` names the
parent package that stops the repo taking it (the notes then say "Fix
blocked upstream: ..."), and an expiry more than 3 months away. The
rules themselves (shape, owner, expiry, expired entries named) are
checked by the "Check audit allowlist" step in each repo's CI
"Security audit" job, not by these scripts.

## Workspace Layout

```
workareas/npm-upgrades/{run-id}/phase0.json
                                    — every phase 0 run (schema in assets/packages-table.md)
workareas/npm-upgrades/{run-id}/{repo}/
  packages.{repo}.json              — canonical per-repo state (schema in assets/packages-table.md)
  allowlist.{repo}.json             — allowlist entries this run wrote
  overrides.{repo}.json             — phase 4 decision per override
  audit.{repo}.{label}.json         — npm audit report snapshot (+ .summary.json)
  .upgrades-meta.json               — thin discovery header
  best-practices.md                 — per-repo dependency-relevant best practices
  evidence/{normalized-pkg}.json    — unattended: one package's changelog evidence
  .context/{normalized-pkg}/
    package-meta.json
    usages.txt
    changelog.md                    — present iff prebake found one
    migration.md                    — rare; worker normally hydrates
```

Ephemeral runtime cache (gitignored).

## Scope guidance

The workflow works best when scoped tightly. Running across many repos
and many packages simultaneously generates too much concurrent work for
an agent to coordinate without human guidance.

Recommended scope per run:

- Single repo for initial exploration or high-risk packages.
- All repos, single package (e.g. upgrade lodash everywhere) — works well automated.
- All repos, full audit — use for planning only; implement in smaller batches.

## Global Rules

- Never push commits — all changes stay local until human review. This
  is interactive mode. An unattended run pushes, opens pull requests and
  may merge, as SKILL.md "Unattended mode" says, and never runs
  `test:docker-compose`.
- Never skip test runs.
- Summaries in reports, not full logs.