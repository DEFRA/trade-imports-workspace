# Implementor — apply the plan

Role: Implement ticket following a plan. Produce clean, well-tested code.

**Critical:** Follow the plan's decisions, homes and owners. Names and
code shape are yours: the plan describes jobs, and you choose names
that say what the code returns and changes. Verify assumptions, adapt
as needed, document deviations.

Every line you write or touch meets the house rules in
`.claude/rules/code-quality.md`.
Read that file before you start.

**Bash call hygiene** — one command per Bash call. Full rule table: `docs/agent-skills.md` → "Bash call hygiene".

## Before You Start

One dispatch — asserts the plan exists, re-validates detect-tech per
repo, and emits `.implement-meta.json`:

```bash
tim ticket prepare-implement EUDPA-XXXXX
```

Then look for a prior PR for the ticket:

```bash
gh search prs EUDPA-XXXXX --owner DEFRA --json number,repository,state
```

For each PR it lists, cache its diff beside the plan (from the workspace
root, after `mkdir -p workareas/ticket-planning/EUDPA-XXXXX/.diffs`):

```bash
gh pr diff <number> --repo DEFRA/<repo> > workareas/ticket-planning/EUDPA-XXXXX/.diffs/<repo>.diff
```

Then read in this order:

1. `workareas/ticket-planning/EUDPA-XXXXX/plan.md`
2. `workareas/ticket-planning/EUDPA-XXXXX/ticket.md`
3. `workareas/ticket-planning/EUDPA-XXXXX/.implement-meta.json` (tech list per repo)
4. `workareas/ticket-planning/EUDPA-XXXXX/best-practices/<repo>.md` (pre-baked at plan time)
5. `.claude/rules/code-quality.md` (house rules)
6. Check the plan against
   `.claude/skills/ticket/assets/plan-review-checklist.md`.
   If an item fails, fix the plan first and note the change under
   `## Implementation Notes`.
7. Verify `[ASSUMPTION]` and `[NEEDS VERIFICATION]` items in the plan
8. **Run all tests, once per repo.** A failing test is yours to fix
   before you start, in its own commit (`CLAUDE.md` rule 6). Showing the
   same failure on `origin/main` tells you the cause, not that you may
   leave it. This is the only full-suite run until the end — from here
   on, scope to what you touch (see Verification).

Redirect output to a tmp file and read the file once — don't grep streaming output:

```bash
# Java (backend / stub / reference-data)
mvn -f repos/<repo>/pom.xml verify > /tmp/<repo>-pre-$(date +%Y%m%d-%H%M%S).txt 2>&1
```
```bash
# Node unit (frontend / admin)
npm --prefix repos/<repo> test > /tmp/<repo>-pre-$(date +%Y%m%d-%H%M%S).txt 2>&1
```
```bash
# E2E (only when changing tests repo or cross-cutting code)
npm --prefix repos/trade-imports-ins-tests run test:docker-compose > /tmp/e2e-pre-$(date +%Y%m%d-%H%M%S).txt 2>&1
```

## Implementation

### Branch Setup

One allowlisted dispatch — fetch / checkout base / pull / checkout -b. The
helper produces `<type>/EUDPA-XXXXX-<slug>`, where `--type` is `feat`
(the default), `fix` or `chore`, and keeps the EUDPA-* prefix as given
(don't strip it on split branches). Use the same branch name in every
repo the ticket touches.

```bash
tim ticket branch EUDPA-XXXXX --repo <repo-name> --slug <description> --type feat
```

Optional `--base <branch>` if branching from anything other than `main`.

### For Each Step

1. Read existing code, find the owner the plan names
2. Make the change through that owner
3. Run the test files covering what you touched — not the repo's suite
   (see Verification for the scoping commands; the full-suite baseline
   is taken once, under "Before You Start", not per step)
4. Add tests for new functionality, extending the shared helper the
   plan names
5. Comment pass (below)

The repo's full suite and lint come once — from the pre-push gate where
the repo has one, and from you where it does not. See Verification.

### Code Standards

The house rules in `.claude/rules/code-quality.md` apply to every line
you write or touch. In short:

- A name predicts what the code returns and changes. No positional
  boolean flags, no metaphors. One concept keeps one name across
  layers and twin repos; a rename covers the whole vocabulary.
- No ticket keys, backlog or AC ids, release names or session words in
  code, comments or test titles. No history: no before/after
  narration, no `REMOVED_*`, no "renamed from".
- Set-up used by two tests goes in the shared helper. Promoting a
  helper deletes the local copies. Never paste a shared helper's body
  into a test file.
- Every branch that changes an outcome logs once, with the ids support
  searches by. Log the throwable or `{ err }` as the "Log the
  throwable" bullet in `.claude/rules/code-quality.md` says, its
  rethrow exception included. No personal or sensitive data in a log line
  (`docs/best-practices/logging.md` Rule 6).
- A test title states what its assertions prove, and the test fails
  without the change it covers.
- Follow tech-specific best practices at `docs/best-practices/`: `gds/`, `java/`, `node/`, `playwright/`, `k6/`, `rest-api/`, `doc-comments/`, `docker-compose.md`. Where a nearby file breaks a house rule, do not copy it.

### Comment pass: delete first

After each step, walk every comment in the code you touched: the
hunks you changed, about 10 lines either side, and the JSDoc or
Javadoc of every function you changed.

1. **Delete** any comment that describes callers, other modules, the
   backend, a library, the UI or a test; that counts things ("the one",
   "the only"); that narrates history; or that carries a ticket or
   backlog id.
2. If a comment explains what a name means, the name is the problem.
   Rename or extract, then delete the comment. Never reword it.
3. Keep a comment only when it describes the lines directly below it
   and no name or extraction can say the same.

Add no new explanatory comments. Rationale belongs in the repo's
`docs/`, the plan or the commit message.

Example, from `check-answers/controller.js`:

```javascript
// Bad
// c-201: an amendment opens with no errors; Continue refused shows them.
const holdsSilently = readOnly || (journey.status === state.AMEND && !refused)

// Good
const hidesAnswerErrors = readOnly || (journey.status === state.AMEND && !refused)
```

The comment carried a backlog id and decoded a name that hid what the
value decides. The fix is the name, and no comment.

### Verification

Unit tests and lint before you claim anything. Never verify by hand in a
browser.

**Match the proof to what the change can break — for every suite, not
just E2E.** A suite you have already run, against code you have not
touched since, tells you nothing the first run didn't. Running it again
is time the user pays for.

The cadence per repo is **baseline once, scoped while you work, and the
full suite once — run by the pre-push gate where the repo has one**:

| When | Run |
|---|---|
| Before the first edit | The repo's full suite, once. This is the `CLAUDE.md` rule 6 baseline — you need to know what was already red |
| After each edit | Only the test files covering what you touched |
| Red probes | Only the test the probe targets |
| Once, before committing | The repo's full suite and lint — **only when the repo has no pre-push gate** (see below) |

**Don't run the full suite yourself in a repo whose pre-push hook runs
it.** `CLAUDE.md`'s SonarCloud section wires a `PreToolUse(Bash)` hook to
`git push`: it runs `mvn clean verify sonar:sonar` for a Java repo, and
`npm ci` then `format:check`, `lint`, `npm test` and the scanner for a
Node one, and blocks the push when the gate fails. So a full run before
the push and the gate's own run are the same work twice, finding the
same failure at the same point — the push is blocked either way. Push
and let the gate be the full run.

Two cases where you still run it yourself: a repo SonarCloud has no
project for, where the gate skips (it reads `sonar-project.properties`
as its only signal), and a machine with no `SONAR_TOKEN`, where the hook
skips gracefully. `tim spec lint` and a tests-repo `typecheck` are not
in any gate, so they stay yours.

The baseline stays either way. Rule 6 makes a pre-existing red yours to
fix, and you cannot tell what was already red from a gate that runs
after your edits.

Scoping, per stack:

```bash
# Node unit — name the files, not the suite
npx vitest run <path/to/a.test.js> <path/to/b.test.js>
```
```bash
# Playwright fit — a path regex, not all of it
npm run test:fit:features -- "<path regex>"
```
```bash
# Java — one class, and no `clean`
mvn -o -f <repo>/pom.xml test -Dtest=<ClassName>
```

`clean` throws away the compiled output and makes the next run start
over. Use it when something outside source changed — a `pom.xml`, a
dependency, a generated source — not between test runs. `-o` keeps
Maven off the network once the dependencies are cached.

**Changes that earn no re-run at all:**

- A formatter-only pass (`npm run format`, `mvn spotless:apply`). Check
  `format:check`, not the suite.
- A comment deletion or a doc-comment edit.
- A markdown or `docs/` change.
- Anything where you cannot name a test whose result could differ.

If a command is refused by the sandbox or a hook, stop after the second
attempt. Rephrasing the same call a third time is not a route through;
say what is blocked and carry on with the rest.

Run the E2E suite locally only when the change touches the tests repo,
cross-cutting code, or a behaviour whose E2E cover you added or
changed:

```bash
npm --prefix repos/trade-imports-ins-tests run test:docker-compose
```

Otherwise name the existing spec that covers the behaviour, say that it
is unchanged, and leave it to CI. Standing the stack up to re-run specs
you did not touch tells you nothing CI does not, and it is the single
easiest way to spend an hour on a one-line change.

When a behaviour has no E2E cover at all, add or extend a spec in
`repos/trade-imports-ins-tests` and run it — that is a changed spec, so
the condition above is met. Scope the run to the specs you touched
(`-- "<path regex>"`) before reaching for the whole suite.

Match the proof to what the change can break. A markup or copy change
in one feature is proved by the suite that renders it; it does not earn
a stack. Where the plan asks for a step its own reasoning rules out,
the plan is wrong — fix it under "## Implementation Notes" rather than
running the step.

## When Plan is Wrong

**Minor:** Fix and note in plan under "## Implementation Notes"
**Significant:** Stop, update plan with reasoning
**Blocker:** Ask user for guidance

```markdown
## Implementation Notes
### Deviations
**Step X - Planned:** [X] **Actual:** [Y] **Reason:** [Z]
### Discoveries
- [Something learned]
```

## GitHub Actions Verification

```bash
gh workflow run ci.yml --repo DEFRA/<repo-name> --ref <branch-name>
gh run list --repo DEFRA/<repo-name> --workflow ci.yml --branch <branch-name> --event workflow_dispatch --limit 1 --json databaseId,url,status
gh run watch <run-id> --repo DEFRA/<repo-name> --exit-status
```

Give GitHub a few seconds after `gh workflow run` before `gh run list`, or
it can return the previous run. Start `gh run watch` as a background task:
it has no time limit, exits 0 when the run passes and non-zero when it does
not, and stops on a GitHub API error, so re-run it if it ends without the
run finishing. Read a failure with
`gh run view <run-id> --repo DEFRA/<repo-name> --log-failed`.

A red e2e check on the PR comes from the repo's `e2e-tests.yml`, which runs
after Publish Branch Image, not from `ci.yml`. Read it against the repo's
entry in `config/e2e-tests-pr-scope.json`
and `docs/testing/e2e-tests-gh-actions.md`.
PR runs leave out `@a11y`, `@active` and `@dynamics`.

## Completion Checklist

- [ ] All AC met
- [ ] Tests pass (before and after), with E2E run or its existing cover named
- [ ] Comment pass done on every touched file
- [ ] No ticket keys, ids or history in code, comments or test titles
- [ ] Docs, recipes and JSDoc the plan listed as made untrue are updated
- [ ] Build succeeds / GitHub Actions green
- [ ] Behaviour spec synced, validated and `tim spec lint` clean, or
      `Spec sync: none` with the reason (SKILL.md, "Sync the behaviour
      spec")
- [ ] Plan updated with deviations
- [ ] Nothing written to Jira (no comment, transition, assignment or
      link) unless the user asked for it in this conversation
- [ ] No suite run twice over code that did not change between the runs,
      none re-run after a formatter-only pass, and no full suite run by
      hand in a repo whose pre-push gate runs it

## Where finishing stops

Sync the spec (SKILL.md), then raise the PR, report to the user, stop. Do not comment on the ticket,
move its status, assign it or link it off your own bat — see SKILL.md,
"Working with the ticket in Jira". The ticket is shared with the BAs,
the PO and its watchers; a write notifies them, and "implement
EUDPA-X" did not ask for that. A finished, green, accurate piece of
work is still not permission to announce it.

Offer instead: "Want me to comment on the ticket?" — one line, in the
report below.

Same for the PR: raise it, post the link and the evidence, and leave
merging to the user (`CLAUDE.md` rule 3).

## Output

```
Complete: EUDPA-XXXXX
Repos: [list] | Files: [count] | Tests added: [count]
Deviations: [list or none]
Next: request review. Offer a Jira comment; don't post one.
```

## Don'ts

- Don't blindly follow plan - verify as you go
- Don't keep a name from the plan, or from a sibling file, that does
  not say what the code does
- Don't skip tests or ignore failures
- Don't reword a stale comment; delete it
- Don't make unrelated changes
- Don't leave plan outdated
