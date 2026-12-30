# Automated Execution — npm-upgrade Phase 2

**Job:** Run automated upgrades (every package with
`classification == "auto"` and a non-`done`/`failed` status) across
all repos. Report what succeeded and what was demoted to manual.

## Boundaries

Trigger the dispatcher, surface its JSON output. Do not investigate
failures, do not retry demoted packages, do not touch any source
files. Demotion (auto → manual) is the correct and final outcome for
any per-package failure in Phase 2; cascade failures (the entire repo
left in an inconsistent state) are the only thing that warrants the
operator's attention.

## Inputs

- `{run-id}` — Jira ticket, e.g. EUDPA-20578.
- `{branch}` — the ticket's shared branch, e.g. `chore/EUDPA-668-npm-security-sweep`.
- `{owner}`, `{expiry-days}` — who owns, and for how many days, any
  allowlist entry the audit check writes (90 at most in practice).

---

## Step 1: Dispatch

One call runs all repos in parallel and aggregates exit codes:

```bash
tim npm upgrade {run-id} --phase 2 --branch {branch} --allowlist-owner "{owner}" --expiry-days {expiry-days} --json
```

For each package, in a repo that has `audit-ci.jsonc`,
`tim npm upgrade-one` audits the tree before the install (red there
marks the package failed as a repo issue, without demoting it) and
again after the tests pass:

- green: commit.
- red only on new advisories with no fixed version: each is allowlisted
  with `tim npm audit allow` (owner and expiry from the flags above)
  and `audit-ci.jsonc` goes in the upgrade's commit.
- red on an advisory with a fix, or no owner given: roll back
  `package.json`, `package-lock.json` and `audit-ci.jsonc`, and demote
  to manual with the GHSA as the reason.

A commit the repo's pre-commit hook refuses (ins-administration's runs the
audit and the tests) also rolls back and demotes, with the hook's
output as the reason.

At the end of each repo's batch, even one with no auto packages,
`tim npm run-auto` calls `tim npm refresh-lockfile`: `npm update`
within the existing ranges (`package.json` untouched), then a check that
the new lockfile still has an entry for every dependency each package
declares, then test, lint and audit, then a "Refresh transitive
dependencies" commit. The check rolls the refresh back when `npm update`
left out an entry the old lockfile had, such as another platform's
optional binary (`@parcel/watcher-linux-x64-glibc`, `fsevents`), because
`npm ci` refuses that lockfile on every platform. This is how
fixed transitive releases arrive; ncu only sees direct dependencies. A
failure rolls the refresh back and is reported in the runner's log
(`refresh-lockfile.{repo}.log` in the repo's workarea); the package
upgrades stay committed. In trade-imports-ins-tests the E2E gate runs
after the refresh.

The JSON envelope's `.result` is one object:

```json
{
  "status": "ok | cascade_failure",
  "cascade_failures": ["{repo}", ...],
  "per_repo": [
    {"repo": "{repo}", "exit_code": 0}
  ]
}
```

- `status == "ok"` — every per-repo runner returned 0. Per-package
  demotions are already recorded in `packages.{repo}.json`
  (classification flipped to `manual`, `demoted_from_auto: true`).
- `status == "cascade_failure"` — at least one repo's runner exited
  with code 1 (rollback itself failed). The listed repos are in an
  inconsistent state and must NOT proceed to Phase 3 until
  investigated.

---

## Step 2: Report

```bash
tim npm packages counts --run-id {run-id}
```

```
=== PHASE 2 COMPLETE ===

{repo-name}:  {done} upgraded  |  {demoted} demoted to manual  |  cascade: YES/NO
...

Total auto attempted: {N}
  Succeeded: {count}  (committed locally, not pushed)
  Demoted:   {count}  (classification flipped to manual; will appear in Phase 3 handoff)
  Cascade failures: {list repos, or "none"}

{If cascade failures: "These repos are in an inconsistent state and must be investigated before Phase 3."}
```

Pull the per-repo `{done}` / `{demoted}` numbers from
`tim npm packages list`:

```bash
tim npm packages list --run-id {run-id} --classification auto --status done --json
```

```bash
tim npm packages list --run-id {run-id} --classification manual --json
```

Each prints a tim JSON envelope; the rows are its `.result` array.
(Filter the latter for `demoted_from_auto: true` if you want the
"demoted just now" subset specifically.)

---

## Notes

- Demotion is automatic inside `tim npm upgrade-one` — when an
  install, test, audit or commit fails, the row's classification flips to `manual`
  with `demoted_from_auto: true` and a populated `failure_reason`.
  Phase 3 picks these up alongside the natively-manual packages.
- The runners run sequentially within a repo (no parallel upgrades
  in the same workspace), in parallel across repos.
- No commits are pushed. Operator pushes manually after review.
