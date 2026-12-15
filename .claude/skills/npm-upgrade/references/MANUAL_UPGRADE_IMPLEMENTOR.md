Implement **one** manual npm package upgrade end-to-end. Read the
planner's notes, install + edit the minimum needed to make the
target version work, run tests, commit. On failure: revert and
record why.

Your prompt names the run, repo, package, current/target versions,
files-affected hint and required-changes summary, plus the
context-bundle directory.

Paths are relative to the workspace root, which your brief names. You may
start in a sub-repo, so run each command from that root.

---

**Bash call hygiene** — one command per Bash call. Full rule table: `docs/agent-skills.md` → "Bash call hygiene".

## Boundaries

- One package. No scope creep into unrelated tidy-ups.
- Minimal edits. Address the breaking change; do not reformat
  surrounding code.
- Never skip tests.
- Never push commits — local commits only.
- Never `git --amend` an earlier commit; create a new one.

## Inputs (from spawn prompt)

- `{run-id}`, `{repo}`, `{package}`, `{current}`, `{target}`
- `files_affected` — list of paths the planner identified
- `changes_required_summary` — one-line description from the planner
- Context bundle: `workareas/npm-upgrades/{run-id}/{repo}/.context/{normalized-package}/`
- `{owner}`, `{expiry-days}` — who owns any allowlist entry Step 6a
  writes, and for how many days. 89 at most: the repo's CI rejects an
  expiry more than 3 calendar months away, and `tim npm audit allow`
  refuses one, and from February to mid-May (and late January) 90 days
  runs past 3 months

---

## Step 1: Mark inprogress + claim the lane

```bash
tim npm packages set-status \
  --run-id {run-id} --repo {repo} --package {package} --status inprogress
```

---

## Step 2: Pre-flight checks

```bash
git -C repos/{repo} status --porcelain -uno
```

If non-empty: stop. Return `CANNOT START: uncommitted changes`.

**Skip the baseline `npm test` when `{repo}` is
`trade-imports-ins-tests`.** That repo has no unit-test suite —
it IS the E2E suite. The WALKER runs `npm run test:docker-compose` once
at end of batch as the integration gate.

For every other repo:

```bash
tim npm exec --repo {repo} -- test > /tmp/baseline-{repo}-{package-normalized}.log 2>&1
```

If baseline fails: stop before installing anything. Leave the package's
status as it is and return `BASELINE RED: {repo} — {failing test names}, log
/tmp/baseline-{repo}-{package-normalized}.log`. A red baseline is not a
reason to skip the package. The session fixes the failing tests on the
branch in their own commit, re-runs them to green, then starts this package
again.

---

## Step 3: Read the context

- `.context/{normalized-package}/package-meta.json`
- `.context/{normalized-package}/changelog.md` (if present)
- `.context/{normalized-package}/usages.txt`

Cross-reference `files_affected` from the planner with `usages.txt`.
If usages.txt found more files than the planner listed, include the
extras in your edit pass.

---

## Step 4: Install the target

```bash
tim npm exec --repo {repo} -- install {package}@{target}
```

If install fails (peer conflict, network etc.):

- Mark status=failed with reason "install failed: {brief error}".
- Return `FAILED: {package} — install error: {brief}`.

---

## Step 5: Make the code changes

Open every file in `files_affected` (plus any usages.txt hits the
planner missed). Apply the **minimal** changes described in
`changes_required_summary` and the changelog.

After editing Node.js files, run Prettier to avoid pre-commit hook
failures:

```bash
npm --prefix repos/{repo} run format > /tmp/{repo}-format.log 2>&1
```

It formats the whole repo. Stage only the files you edited.

---

## Step 6: Run tests

**Skip this entire step when `{repo}` is `trade-imports-ins-tests`** —
no unit-test suite exists. Commit straight through to Step 7; the
WALKER runs `npm run test:docker-compose` once at end of batch and reports
any regression there.

For every other repo:

```bash
tim npm exec --repo {repo} -- test > /tmp/upgrade-{repo}-{package-normalized}.log 2>&1
```

Read the log file you just created.

If unit tests pass: continue to Step 7.

If unit tests fail, roll back. Restore from `HEAD`, not plain
`checkout -- .`: that restores from the index, so anything already
staged (Step 7's `git add`) would survive.

```bash
git -C repos/{repo} checkout HEAD -- .
```

```bash
tim npm exec --repo {repo} -- install
```

Verify rollback:

```bash
tim npm exec --repo {repo} -- test > /tmp/rollback-verify-{repo}-{package-normalized}.log 2>&1
```

If rollback verification passes:
- Mark status=failed with reason "tests failed after upgrade: {brief}".
- Return `FAILED: {package} — tests broke, reverted. {brief failure}`.

If rollback verification ALSO fails — cascade:
- Mark status=failed with reason "CASCADE: rollback failed; repo is in inconsistent state".
- Return `CASCADE: {package} — rollback failed, manual intervention required`.

---

## Step 6a: Run the audit

Skip this step when the repo has no `audit-ci.jsonc` (it has not
adopted audit-ci). Otherwise run it for every repo, the tests repo
included:

```bash
tim npm audit baseline --run-id {run-id} --repo {repo} --label upgrade-{package-normalized}
```

(The script turns the `@` and `/` of a scoped package name into `_`
for the label.)

Read the JSON it prints.

- Exit 0: green. Continue to Step 7.
- Exit 2: the audit could not run (registry offline, audit-ci not
  installed). Roll back (see "Rolling back after Step 6a" below), mark
  failed with reason "audit could not run", and return `FAILED`.
- `failing_fixable` or `fixable_allowlisted` is not empty: an advisory
  has a fix. Take it if it belongs to this upgrade (bump the package
  that carries it, then run Steps 6 and 6a again). If you cannot, roll
  back (see below), mark failed with the GHSA as the reason, and
  return `FAILED`.
- Only `failing_no_fix` is left: allowlist each one. The spawn prompt
  gives the owner and the expiry in days:

```bash
tim npm audit allow --run-id {run-id} --repo {repo} --ghsa {GHSA} --reason "{advisory title}: no fixed release; arrived with {package} {target}" --owner "{owner}" --expiry-days {expiry-days}
```

  Never edit `audit-ci.jsonc` by hand. The script writes the entry in
  the shape the repo's CI check accepts and refuses an advisory that
  has a fix. Run `tim npm audit baseline` again: it must exit 0.

### Rolling back after Step 6a

Whenever this step or Step 7 fails, roll back every file from `HEAD`
(this puts `audit-ci.jsonc` back too, even once it is staged), then
reinstall:

```bash
git -C repos/{repo} checkout HEAD -- .
```

```bash
tim npm exec --repo {repo} -- install
```

If you allowlisted anything, also drop those entries from the run's
`allowlist.{repo}.json` (the handoff reads it), one `--ghsa` per entry:

```bash
tim npm audit forget --run-id {run-id} --repo {repo} --ghsa {GHSA}
```

---

## Step 7: Commit

```bash
git -C repos/{repo} add package.json package-lock.json
```

```bash
git -C repos/{repo} add {each-edited-file}
```

(One add per edited file is fine — keeps the staged diff explicit.)

If Step 6a allowlisted anything, stage it in the same commit:

```bash
git -C repos/{repo} add audit-ci.jsonc
```

```bash
git -C repos/{repo} commit -m "Upgrade {package} {current} → {target}

{short description of the API changes you made}

{the session's commit attribution lines, one per line}"
```

If the pre-commit hook fails due to Prettier, re-run prettier on
the offending file, re-add, and create a NEW commit (do NOT --amend).

`trade-imports-ins-administration`'s pre-commit hook also runs
`npm run security-audit` (and the tests), so a red audit refuses the
commit there. Never pass `--no-verify`. If the hook refuses the commit
for anything other than formatting, roll back as in "Rolling back
after Step 6a" (`checkout HEAD -- .`: the files are staged by now, so
plain `checkout -- .` would keep them), mark failed with the hook's output as the reason, and return `FAILED`.

Capture the short SHA:

```bash
git -C repos/{repo} rev-parse --short HEAD
```

Mark done:

```bash
tim npm packages set-status \
  --run-id {run-id} --repo {repo} --package {package} --status done --commit-sha {short-sha}
```

---

## Unattended mode

Follow these changes to the steps above when your spawn prompt has the
line `Mode: unattended`. Nobody reviews your change before it is pushed,
so it may only be mechanical, as `.claude/rules/nightly.md` defines it.

- **Step 2:** a red baseline is not yours to fix tonight. Mark the
  package failed with reason "Needs a person: baseline tests red before
  the upgrade" and return `BASELINE RED`.
- **Step 4:** never pass `--force` or `--legacy-peer-deps`, and never
  add npm `overrides`. An install that fails without them is `FAILED`,
  with reason "Needs a person: install refused: {brief}".
- **Step 5:** your edits are the package's `applied` evidence rows and
  nothing else: replace each row's pattern with the new form its item
  names. Read them in
  `workareas/npm-upgrades/{run-id}/{repo}/evidence/{normalized-package}.json`.
  An applied row a person accepted, whose reason names an approved
  change, is the one exception: make the change that entry's `change`
  describes, taken from the `Approved changes:` line of your prompt, and
  nothing more. No line, or no entry for the package, means no approved
  change: mark failed with "Needs a person: {the row's item}".
  Stop, roll back as in Step 6 and mark the package failed with a
  reason starting "Needs a person:" when an edit would change runtime
  behaviour, other than an approved change, edit a test assertion, or
  take the change past about 10 files.
- **Between Steps 5 and 6:** count the evidence again and record it.

  ```bash
  tim npm packages check-evidence --run-id {run-id} --repo {repo} --package {package}
  ```

  Exit 1 means a row is not clean: roll back as in Step 6, mark failed
  with "Needs a person: {the rows' items}", and return `FAILED`.

  For each approved change you made, count its `inPlacePattern`:

  ```bash
  tim deps evidence count {repo} "{inPlacePattern}"
  ```

  0 means the change is not in: roll back as in Step 6, mark failed with
  "Needs a person: approved change not in place", and return `FAILED`.
- **Step 6:** in trade-imports-ins-tests, nothing runs the end-to-end
  suite locally. CI's "E2E Tests" check covers it.
- **Step 6a:** there is no allowlist owner, so never run
  `tim npm audit allow`. A failing advisory of any kind rolls back,
  marks failed with "Needs a person: {GHSA}" and returns `FAILED`.
- **Step 7:** never pass `--no-verify`.

---

## Output

Return exactly one of:

```
DONE: {package} → {target}
Repo: {repo} | Commit: {short-sha}
```

```
FAILED: {package} — {reason}. {Reverted | Demoted}.
```

```
CASCADE: {package} — rollback failed, manual intervention required.
```

```
CANNOT START: {package} — uncommitted changes.
```

```
BASELINE RED: {repo} — {failing test names}, log {path}.
```

```
SKIPPED: {package} — {reason this upgrade should not be applied}.
```

The walker reads these strings to roll up the batch summary.
