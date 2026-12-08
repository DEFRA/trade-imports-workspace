---
name: nightly-changelog-driven
description: 'The nightly changelog-driven job: every night from 23:17 it brings its own open pull requests up to date with main, checks their evidence again, fixes red ones with mechanical changes only and merges the clean, green ones (at most 2 in the repos that deploy, none there at or after 00:05, one at a time across jobs), then starts one new changelog-driven upgrade on one branch name in every repo it is behind in: govuk-frontend up one version, an npm major (a whole repo-scoped set when the package is in one), or a Maven major in the Java services, with an evidence row for every changelog item. It drives the unattended modes of govuk-upgrade and npm-upgrade and its own Maven procedure, marks each pull request as a nightly one, keeps its state across nights in workareas/nightly/changelog-driven/state.json, ends by 01:05 so deps-fix starts on time, and appends a "## changelog-driven" section to the night''s digest. Triggers: "[nightly:changelog-driven]", "run the nightly changelog-driven job". NOT for minors and patches (nightly-deps-fix), NOT for a set that spans repos other than govuk-frontend, such as Playwright or Node (the cross-repo-sets job), NOT for a held package or for re-checking a hold (nightly-deps-fix), NOT for writing the digest (nightly-digest) and NOT for changing what a nightly job may do (edit .claude/rules/nightly.md).'
---

govuk-frontend at any version, and every major, 0.x minor and prerelease
of any package, is `changelog-driven`: green CI is needed but not enough,
and every changelog item between the old version and the new one needs a
clean evidence row. This job does that work overnight, one upgrade a
night, so a person only sees the rows that need them.

It runs under [`.claude/rules/nightly.md`](../../rules/nightly.md). That
file says what a job may and may never do, how a nightly pull request is
marked, what a mechanical change is, when to stop, and the merge policy,
including "One merge at a time in a repo that deploys" and the evidence
table. This skill applies those sections. Where a step names a section,
follow it as written.

The upgrade itself is done by:

| Ecosystem | Procedure |
|---|---|
| govuk-frontend | [`govuk-upgrade`](../govuk-upgrade/SKILL.md) "Unattended mode", with the changes in step 9 |
| any other npm package, or a repo-scoped set | [`npm-upgrade`](../npm-upgrade/SKILL.md) "Unattended mode", with the changes in step 9 |
| a Maven package in a Java service | [`references/MAVEN_UPGRADE.md`](references/MAVEN_UPGRADE.md), with its workers [`references/MAVEN_PLANNER.md`](references/MAVEN_PLANNER.md) and [`references/MAVEN_REPO_WORKER.md`](references/MAVEN_REPO_WORKER.md) |

## Before this job is turned on

`config/nightly-jobs.json` has this job `enabled: false`. A person turns
it on, in an attended session, once `.claude/rules/nightly.md` says what
this skill does. A nightly job never edits that file. These are the edits
it needs, each on the branch `chore/EUDPA-802-nightly-changelog-driven`:

1. **Branches.** The changelog-driven job raises its own branch,
   `chore/EUDPA-802-<slug>-<target>`, in place of pushing to Dependabot's,
   and leaves Dependabot's pull request open until its own merges.
2. **Merge policy.** `changelog-driven` covers govuk-frontend at every
   version and, as `tim deps policy` says, every major, 0.x minor,
   prerelease target and Spring Cloud release-train step.
3. **When to stop.** The 3 push-and-watch cycles count across nights, in
   the job's state file. When the pre-push gate refuses a push because the
   local build is red, the job cannot leave a draft pull request: it
   parks the upgrade with its log and lists it under "Needs you".
4. **Cross-repo runs.** A govuk-frontend run merges only once every repo
   in it has been ready, clean and green on one night, then one repo at a
   time over as many nights as the merge limit needs. A person signs off
   that the frontends may sit on mixed govuk-frontend versions for those
   nights.
5. **One merge at a time.** The changelog-driven job merges at most 2 pull
   requests a night in the repos that deploy, none at or after 00:05.
   When one of its merges' waits is still running when it ends, or failed,
   it writes the merge to `workareas/nightly/<date>/deploy-pending.json`,
   and the next job to merge in a repo that deploys finishes those waits
   first, treating a failure as "merge nothing more tonight".
6. **Hold back one package.** A Dependabot group whose only
   `changelog-driven` members are parked by the changelog-driven job may be
   held back the same way as a group one package turns red.
7. **A mechanical change.** Merging `main` into a nightly branch whose
   only conflicts are in `package.json` and `package-lock.json`, or in
   `pom.xml` lines the run did not move, keeping `main`'s side of every
   line the run did not move and regenerating the lockfile.

## Path conventions

Every path here is relative to the workspace root. Run Bash from there.

**Bash call hygiene**: one command per Bash call. Full rule table:
[`docs/agent-skills.md`](../../../docs/agent-skills.md) → "Bash call hygiene".
The waits are the one exception: they use the loops in
[`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Waiting".

This job starts before midnight, so the digest date is not the date it
starts. `<date>` is the morning the digest is read, as `yyyy-mm-dd`: the
next day when the run starts at or after 12:00, else today. Read the hour:

```bash
date +%H
```

At 12 or later, the date is tomorrow's:

```bash
date -v+1d +%Y-%m-%d
```

Otherwise it is today's:

```bash
date +%Y-%m-%d
```

`workareas/nightly/<date>/` is the night's folder. Write logs and
anything you need only tonight under
`workareas/nightly/<date>/changelog-driven/`. What must last from one
night to the next lives under `workareas/nightly/changelog-driven/` (see
"State across nights"). Never write either into a repo.

## When to use

| Trigger | What to do |
|---|---|
| A cron prompt starting `[nightly:changelog-driven]` | Steps 1 to 12, unattended. Ask nothing |
| "run the nightly changelog-driven job" in an attended session | Steps 1 to 12, but stop before each merge and before step 9, and ask |

## What this job owns

`tim deps policy` decides. A package is this job's when the policy for its
jump to the target is `changelog-driven` and nothing below gives it to
someone else:

| Package | Owner |
|---|---|
| govuk-frontend, at any version, Dependabot's security updates included | This job, every repo behind on it, on one branch name |
| An npm major, 0.x minor or prerelease, on its own or inside a Dependabot group | This job, repo by repo. When the package is in a `scope: "repo"` set in `config/dependency-sets.json` (eslint, vitest), the whole set moves together |
| A Maven major, 0.x minor, prerelease or release-train step in a Java service, on its own, inside a Dependabot group, or one Dependabot cannot see | This job, repo by repo. The Java services are the repos `tim deps drift --maven` reads: `maven.repos` in `config/dependency-sets.json` |
| A version a hold covers (`held`) | Nobody: it waits on its hold. deps-fix re-checks holds |
| A member of a `cross-repo` set other than govuk-frontend (Playwright, Node) | The cross-repo-sets job |
| Anything in `trade-imports-plants-prototype` | Nobody: it takes every dependency through `sync:upstream` |
| A GitHub Actions major | A person, for now: no evidence procedure exists for an action major yet. One digest line |
| A Maven artifact renamed upstream, such as `bcprov-jdk15on` to `bcprov-jdk18on` | A person: no version check sees it. One digest line, once |

## One piece of work for this job

`nightly.md` says a job does one piece of work per run. For this job the
piece of work is the night's queue: first this job's own open pull
requests from earlier nights, then one new upgrade. Work it in the order of
the steps until it is empty or the stop times below come.

## When it runs, and its stop times

The jobs share one session, and a cron that fires while another job runs
waits until that job ends. This job runs first, at 23:17, and ends by
01:05, before deps-fix's prompt at 01:13.

The crons run in local time on the always-on Mac, which keeps London time.
The run crosses midnight, so never compare `HH:MM` as text. Read the
night's clock as minutes since the noon before:

```bash
echo $(( ( $(date +%-H) < 12 ? $(date +%-H) + 24 : $(date +%-H) ) * 60 + $(date +%-M) ))
```

23:17 is 1397. Compare the number with these:

| Time | Clock | What stops |
|---|---|---|
| 00:05 | 1445 | No new merge in a repo that deploys. Its Publish run (60 minutes) and deployment (40 minutes) deadlines then end by 01:05 |
| 00:15 | 1455 | No new upgrade: no step 8 or 9, and no new Maven worker |
| 00:55 | 1495 | No new merge anywhere, no new push and no new fix |
| 01:05 | 1505 | End. Stop any wait still running, write it to `deploy-pending.json` (step 7) and go to step 11 |

A run that starts late, because the session was busy, keeps the same
times and does only these steps:

| Clock at step 1 | Steps |
|---|---|
| 1505 or more | 1 and 12 only: one digest line saying it started too late |
| 1495 to 1504 | 1 to 4, 11 and 12 |
| 1455 to 1494 | 1 to 7, 10 to 12 |

Check the clock and the kill switch before each merge, each push, each fix
and step 9:

```bash
tim nightly stopped --json
```

If `result.stopped` turns true mid-run, finish any wait in progress, start
nothing new and go to step 11.

### At most 2 merges a night in the repos that deploy

A merge in a repo that deploys costs about 30 minutes before the next one
anywhere (Publish, deployment, 20-minute settle), and deps-fix needs the
rest of the night. This job merges at most 2 pull requests a night in the
repos that deploy, none at or after 00:05. It merges in the repos that do
not deploy without a limit until 00:55.

### The other nightly jobs

deps-fix runs at 01:13 and works the `ci-is-enough` pull requests. It
leaves every pull request with a `changelog-driven` package to this job,
and never touches this job's own. "One merge at a time in a repo that
deploys" holds across jobs, so before each merge in a repo that deploys,
do the cross-job check that section gives, whichever job made the last
merge.

## Before you switch a checkout's branch

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Before you switch a
checkout's branch" for every branch switch, in this run and in every
worker. Note the branch each checkout was on the first time this run
touches it, so step 11 can put it back. This job never switches the
workspace checkout.

## Raising a pull request

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Raising a pull
request", with two changes:

- The body's first line is exactly:

  ```text
  Raised by the nightly changelog-driven job.
  ```

  Then what moves, the evidence table as the ecosystem's render command
  prints it, a "Why this is a draft" paragraph when it is not clean, the
  Dependabot pull requests it supersedes, and the attribution line.
- Write the body where the ecosystem keeps it:
  `workareas/govuk-upgrades/<run-id>/<repo>/pr-body.md`,
  `workareas/npm-upgrades/<run-id>/<repo>/pr-body.md`, or
  `workareas/nightly/changelog-driven/<run-id>/<repo>/pr-body.md` for
  Maven.

The title is `chore(EUDPA-802): upgrade <package or set> to <target>`.
Open it with `--draft` when the evidence is not clean.

## Waiting

Use the wait loops in [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md)
"Waiting", deadlines included: new checks after a push or
`gh pr update-branch`, the Publish run, the dev deployment and the
20-minute settle. Run each with `run_in_background`, or the Monitor tool,
and do other work while it runs. No loop's deadline may pass 01:05: cut
the deadline to 01:05 when it would.

Two more:

- **`mergeable` is `UNKNOWN`**: GitHub has not worked it out yet, often
  just after a push or an update. Wait at most 2 minutes in the background
  until it is not:

  ```bash
  end=$(( $(date +%s) + 120 )); until [ "$(gh pr view <number> --repo DEFRA/<repo> --json mergeable --jq .mergeable)" != UNKNOWN ] || [ "$(date +%s)" -ge "$end" ]; do sleep 15; done
  ```

  Still `UNKNOWN` at the deadline: the pull request is `waiting`.
- **Is it behind `main`?** Never go by `mergeStateStatus`: a behind pull
  request with a red check reads `BLOCKED`, and the first read is often
  `UNKNOWN`. Count the commits `main` has that its head does not:

  ```bash
  gh api repos/DEFRA/<repo>/compare/<headRefOid>...main --jq .ahead_by
  ```

  More than 0 means behind.

## State across nights

`workareas/nightly/changelog-driven/state.json` holds what one night hands
the next. `workareas/` is not committed, so it lives only on the always-on
Mac. Read it with the Read tool and write it with the Write tool, after
every change to a run. Create it as `{"runs": {}, "parked": []}` when it
does not exist.

```json
{
  "runs": {
    "EUDPA-802-cssnano-10.0.0": {
      "ecosystem": "npm",
      "package": "cssnano",
      "packages": ["cssnano"],
      "to": "10.0.0",
      "branch": "chore/EUDPA-802-cssnano-10.0.0",
      "opened": "2026-12-09",
      "scope": "repo",
      "allPassed": false,
      "repos": {
        "trade-imports-ins-administration": {
          "from": "9.9.0",
          "pr": 15,
          "pushes": 1,
          "outcome": "open",
          "reason": "",
          "supersedes": "https://github.com/DEFRA/trade-imports-ins-administration/pull/14",
          "group": "",
          "localBranch": false
        }
      }
    }
  },
  "parked": [
    {
      "package": "@ministryofjustice/frontend",
      "to": "13.0.0",
      "repos": ["trade-imports-animals-frontend"],
      "reason": "Needs a person: header markup changes",
      "group": "https://github.com/DEFRA/trade-imports-animals-frontend/pull/501",
      "groupMembers": ["govuk-frontend-extra 2.1.0"],
      "clashesWith": "",
      "date": "2026-12-15"
    }
  ]
}
```

- `ecosystem` is `govuk`, `npm` or `maven`. `scope` is `cross-repo` for
  govuk-frontend and `repo` for everything else. `packages` lists every
  package the run moves: one, the members of a repo-scoped set, or for
  Maven every coordinate that shares the version property it moves.
- The run id is the branch without `chore/`. The upgrade tools key their
  own state by it.
- `pushes` counts push-and-watch cycles across nights. The first push
  counts as one. A `gh pr update-branch` does not count.
- A repo's `outcome` is `open`, `merged`, `draft`, `parked` (no pull
  request: see step 9) or `closed` (a person closed its pull request).
- `group` is the Dependabot group pull request this repo's move came out
  of, if any. Once this repo's pull request merges, comment
  `@dependabot recreate` on it (step 7).
- `localBranch` is true when a worker left the run's branch in the
  checkout with no remote: step 11 deletes it.
- `allPassed`, for a `cross-repo` run, turns true on the night every repo
  in the run has a ready, clean, green pull request at once (step 7).
- `parked` lists upgrades that need a person and have no open pull
  request. `to` is a version, or `<major>.x` for a whole major (a Maven
  target that needs a held Spring Boot). Step 8 does not pick a parked
  repo again until a target outside the entry appears, or a person removes
  the entry. `group` and `groupMembers` name the Dependabot group the
  parked package blocks, if any: deps-fix holds it back so the group can
  move without it.

**When a run is done.** A run stays in the state while any repo is `open`
or `draft`. A draft keeps only its own repo out of new runs for the
package, and only until a person acts on it (step 4). Drop the run once
every repo is `merged`, `closed` or `parked`.

## Steps

### 1. First steps

Do "First, every run" in `nightly.md`: the kill switch, then read
`nightly.md` and this skill. If the kill switch is on, write the one digest
line under `## changelog-driven` and end the run.

Work out `<date>` (see "Path conventions") and read the clock. Choose the
steps from the late-start table.

### 2. List the repos and how each merges

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 2: the repos in
`repos.json` plus `trade-imports-workspace`, which of them deploy, in which
`environments/dev/` folder, and which skip the 20-minute settle. The Java
repos are those step 8 reads from `tim deps drift --maven`.

### 3. Read the holds and the state

```bash
tim deps holds --json
```

Then read `workareas/nightly/changelog-driven/state.json`.

### 4. Find this job's open pull requests

First, for every repo in the state whose outcome is `open` or `draft`:

```bash
gh pr view <pr> --repo DEFRA/<repo> --json state,mergedAt,isDraft
```

| What you see | What to do |
|---|---|
| `MERGED` | Record `merged`. If the repo has a `group`, comment once on it: `gh pr comment <number> --repo DEFRA/<repo> --body "@dependabot recreate"` |
| `CLOSED` | A person refused it. Record `closed`, and add a `parked` entry for the package at this target and repo, with the reason "closed by a person". Delete the local branch if step 11's rule allows |
| Open and a draft | A person decides it. Record `draft`, one digest line naming the reason its description gives |
| Open, not a draft, recorded `draft` | A person took it out of draft. Record `open` |

Drop each run that is now done (see "State across nights").

Then, for each repo, plus `trade-imports-workspace`:

```bash
gh pr list --repo DEFRA/<repo> --state open --label nightly --json number,title,url,isDraft,headRefName,body,mergeable,headRefOid
```

Keep only those whose body's first line is exactly `Raised by the nightly
changelog-driven job.`. Never go by the author: this session signs in to
GitHub as a person. Group them by `headRefName`: one branch name is one
run.

| What you find | What to do |
|---|---|
| A pull request with no run in the state, or whose run's workareas folder is missing | The evidence cannot be checked. Make it a draft with the reason "evidence state lost" (step 6, "Make it a draft"), one digest line |
| A draft | Already handled above |
| Otherwise, `open` in the state | Into step 5 |

### 5. Bring each pull request up to date and check it again

Do this for every pull request step 4 sent here, before step 9 switches
any checkout. Earlier work first: it is closest to merging.

1. **Update it.** If it is behind `main` (see "Waiting"), note its
   `headRefOid`, then update it. Every ruleset needs the branch up to date
   with `main`, so a pull request left behind never merges.

   ```bash
   gh pr update-branch <number> --repo DEFRA/<repo>
   ```

   GitHub makes the merge commit later. Run the first loop of the "New
   checks" wait in the foreground (it ends within 10 minutes), until
   `headRefOid` differs from the one you noted. If it has not moved by its
   deadline, the pull request is `waiting` tonight: skip to the next one.
   Then start the rest of the "New checks" wait in the background.

2. **Check its evidence again, at the new head**, in the checkout. Do
   "Before you switch a checkout's branch". If the checkout is not clean,
   do not recount: the pull request is `waiting` tonight and does not join
   step 7's queue. One digest line. Otherwise:

   ```bash
   git -C repos/<repo> fetch origin <branch>
   ```

   Check the fetch got the new head: this must print the `headRefOid` 5.1
   saw (or the one step 4 read, when there was no update):

   ```bash
   git -C repos/<repo> rev-parse origin/<branch>
   ```

   ```bash
   git -C repos/<repo> checkout <branch>
   ```

   ```bash
   git -C repos/<repo> merge --ff-only origin/<branch>
   ```

   A refused fast-forward means a local branch holds commits the remote
   does not: someone's work. Leave it, make the pull request a draft with
   the reason, and go to the next one.

   Then count every row again, by ecosystem:

   | Ecosystem | Recount, for each version or package the run moved | Clean flag |
   |---|---|---|
   | govuk | `tim govuk check-evidence --run-id <run-id> --repo <repo> --govuk-version <version>` | `tim govuk render-evidence --run-id <run-id> --repo <repo> --json`, `result.allClean` |
   | npm | `tim npm packages check-evidence --run-id <run-id> --repo <repo> --package <package>` | `tim npm packages render-evidence --run-id <run-id> --repo <repo> --json`, `result.clean` |
   | maven | `tim deps evidence recount --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json --repo <repo>` | `tim deps evidence check --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json --json`, `result.allClean` |

   `tim deps evidence recount` and `check` exit 1 when a row is not clean.
   With `ok: true` in the envelope that is an answer, not an error.

   `main` can bring an old pattern back, so the recount after the update
   is the one that counts. Never re-run `tim npm upgrade --phase 1` or
   `tim govuk start --force` on an earlier run: phase 1 drops a package
   that is already upgraded from the run's state, and the flag then reads
   clean for a repo with nothing in it.

   Write the body again from the new render and update it:

   ```bash
   gh pr edit <number> --repo DEFRA/<repo> --body-file <body file>
   ```

3. **Sort it**, once its checks have concluded (see "Waiting"). Read
   `mergeable` again with `gh pr view`; if it is `UNKNOWN`, wait for it.
   Then:

   ```bash
   gh pr checks <number> --repo DEFRA/<repo> --json name,bucket,link
   ```

   Take the first row that matches:

   | What you see | What to do |
   |---|---|
   | `mergeable` is `CONFLICTING` | "Resolve a conflict" below |
   | Evidence not clean | Make it a draft, naming the rows that need a person |
   | A check `fail` or `cancel` | Red: step 6 |
   | Checks still pending at the wait's deadline | Waiting: leave it for the next night |
   | Evidence clean, at least one check listed, every check `pass` or `skipping`, "E2E Tests" among them in a repo that has it | Green: into step 7's queue |

**Resolve a conflict.** deps-fix merges minors into these repos every
night, so an open pull request often conflicts on the lockfile or the pom.
Before 00:55, and when the next push would not be the fourth:

1. In the checkout, on the run's branch, merge `main`:

   ```bash
   git -C repos/<repo> fetch origin main
   ```

   ```bash
   git -C repos/<repo> merge --no-edit origin/main
   ```

2. List the conflicted files:

   ```bash
   git -C repos/<repo> diff --name-only --diff-filter=U
   ```

3. Resolve only these cases, keeping `main`'s side of every line the run
   did not move:

   | Conflicted files | Resolve |
   |---|---|
   | `package-lock.json`, with or without `package.json` (npm, govuk) | In `package.json`, keep `main`'s lines and the run's own version lines, with the Edit tool. Take `main`'s lockfile with `git -C repos/<repo> checkout --theirs package-lock.json`, then regenerate it with `npm --prefix repos/<repo> install` |
   | `pom.xml` only, no hunk on a line the run moved (Maven) | Keep `main`'s side of each hunk, with the Edit tool |

   Anything else: `git -C repos/<repo> merge --abort` and make it a draft,
   naming the conflicted files.

4. `git add` the resolved files, commit the merge with the trailers, add
   one to `pushes`, and push. Then recount as 5.2 says, and wait as after
   any push.

### 6. Fix the red ones

One pull request at a time, in its `repos/<repo>` checkout, before 00:55.
Read why it is red from each failing check's link:

| The link has | Read it with |
|---|---|
| `/actions/runs/<id>` | `gh run view <id> --repo DEFRA/<repo> --log-failed` |
| `/DEFRA/<repo>/runs/<id>` (a job id, not a run id) | `gh run view --job <id> --repo DEFRA/<repo> --log-failed` |
| `sonarcloud.io` | `sonar list issues --project DEFRA_<repo>`, or the "SonarCloud Scan" job's log as above |

Write the log to `workareas/nightly/<date>/changelog-driven/<repo>-<number>-ci.log`
and read it. Then fix it with the fix guidance only of the ecosystem's
"Fix on red" step: `npm-upgrade` U9, `govuk-upgrade` U7, or
`MAVEN_UPGRADE.md` M8. Count pushes, watch and re-render as this step
says, never as theirs: never enter their `--watch` loops.

- A fix is a mechanical change only (see "A mechanical change").
- Before each push, add one to the repo's `pushes` in the state. When it
  would be the fourth, do not push: make it a draft instead.
- After the push, recount and re-render as step 5.2 says, and start the
  "New checks" wait. A pull request that goes green joins step 7's queue.

Stop and make it a draft when anything on "When to stop" in `nightly.md`
holds.

**Make it a draft**: write the reason into the body's "Why this is a
draft" paragraph and update it with `gh pr edit`, then:

```bash
gh pr ready <number> --repo DEFRA/<repo> --undo
```

Record `draft` and the reason in the state. A draft is a person's from now
on: never take one out of draft.

### 7. Merge the green ones

Merge under "Merge policy" in `nightly.md`. A pull request merges only
when every change was mechanical, every check is green, "E2E Tests"
included, and every evidence row is clean (step 5).

**A govuk-frontend run moves together.** `allPassed` turns true on the
night every repo in the run has a ready, clean, green pull request at
once. Until then, merge none of them. Any repo that is parked, stopped or
made a draft before `allPassed` turns every pull request in the run into a
draft, with a reason naming that repo: that frees the open pull request
cap and stops the nightly re-runs. The digest says the whole run waits on
that repo. Once `allPassed` is true, its pull requests merge one at a
time, over as many nights as the limit of 2 needs, each checked as step 5
says straight before its merge. If one becomes a draft after `allPassed`,
merge no more of that run, and say in the digest which repos moved and
which did not. Each repo of any other run stands on its own.

Merge in the repos that do not deploy first. Then, while the clock is
before 00:05 and fewer than 2 have merged tonight, take the repos that
deploy in the order the runs opened. For each pull request:

1. Check it is still up to date (see "Waiting"). `main` may have moved
   since step 5, from deps-fix or this job's own last merge. If it is
   behind, do step 5.1 to 5.3 again, then come back.
2. Follow [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 6,
   sub-steps 2 and 3: the cross-job check, `gh pr checks` straight before
   the merge, `gh pr merge <number> --repo DEFRA/<repo> --squash --delete-branch`,
   the empty-commit rule when the merge is refused with "the base branch
   policy prohibits the merge", and the waits before the next merge in any
   repo that deploys.
3. Record `merged`. If the repo has a `group`, comment
   `@dependabot recreate` on it once.

When "One merge at a time in a repo that deploys" says to merge nothing
more in those repos tonight, stop merging in them and say so in the
digest.

**Hand over any wait you cannot finish.** At 01:05, or when a merge's
Publish run failed or its deployment never appeared, append the merge to
`workareas/nightly/<date>/deploy-pending.json` with the Write tool, as a
list of `{"repo", "folder", "mergeSha", "mergedAt", "status"}`: `status`
is `pending` for a wait cut short and `failed` for a failure. deps-fix
reads it before its first merge in a repo that deploys.

Once a pull request merges, Dependabot closes its own pull request for
that package by itself. Never close or push to Dependabot's.

### 8. Choose tonight's upgrade

Only while the clock is before 00:15. Do not wait for step 5 to 7 to
finish: once step 5.2 has recounted every carried-over pull request, their
waits run in the background. Do steps 8 and 9 now, and handle steps 6 and
7 as each wait ends.

Skip to step 10 when this job already has 4 or more open pull requests
that are not drafts in repos that deploy: they need the merge slots first.

List the candidates.

1. **govuk-frontend.** Read the drift:

   ```bash
   tim deps drift --fetch --json
   ```

   Look for the `govuk-frontend` entry in `result.setsBehind`. Each repo's
   `current` is a range such as `^6.3.0`: its version is the range without
   the prefix. The target is the next stable release after the lowest of
   them, not the latest, from:

   ```bash
   tim deps versions govuk-frontend --installable --json
   ```

   The run's repos are those in `setsBehind[].behind[]` whose version is
   below the target.

2. **Changelog-driven Dependabot pull requests.** For each repo, as
   [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 4 lists and
   reads them (`Bumps` and `Updates` lines), classify each package:

   ```bash
   tim deps policy <package> --from <old> --to <new> --repo <repo> --json
   ```

   Keep each package whose `result.policy` is `changelog-driven`, with the
   pull request it came from. When the pull request is a group, note the
   group's link and its `ci-is-enough` members.

3. **Majors Dependabot has not raised.**
   - npm, from the drift you read in 1: for each row in
     `result.repos[].packages` with `held: false`, run
     `tim deps policy <package> --from <current> --to <proposed> --repo <repo> --json`
     and keep the row when `result.policy` is `changelog-driven`. Drift
     rows have a `jump` (`major`, `minor` or `patch`) but no policy.
   - Maven:

     ```bash
     tim deps drift --maven --fetch --json
     ```

     It reads each pom at `origin/main`, version properties included, such
     as a Spring Boot-managed `testcontainers.version` that Dependabot
     cannot see. Its rows carry a `policy`: keep those whose `policy` is
     `changelog-driven` or `held`, since both are worked out against the
     newest release, not tonight's target. `result.repos[].repo` is the
     list of Java repos.

     Coordinates that share one version (the same `source.property`, or
     the same `source.line` with no property, in one repo) move together:
     `jjwt-api`, `jjwt-impl` and `jjwt-jackson` on `${jjwt.version}`.
     Treat each such group as one candidate, named by its first
     coordinate in drift order, with the rest in the run's `packages`.

**The target**, for each npm or Maven candidate: the newest installable
release in the next major (the next minor for 0.x), never two majors at
once. Installable means published more than `defaults.cooldownDays` days
ago:

```bash
tim deps versions <package> --installable --json
```

Take `result.versions`, keep those in the next major, and take the
newest. When Dependabot's pull request moves to a version that is not
installable, or not in the next major, the target is still this one,
never Dependabot's. Maven's Dependabot has no cooldown, so this matters
most there.

**The policy at the target.** Drift's `policy` and `held` are worked out
against the newest release, not the target. For each repo, run:

```bash
tim deps policy <package> --from <current> --to <target> --repo <repo> --json
```

Drop the repo when `result.policy` is `held`, and the candidate when no
repo has `changelog-driven` left.

**A package in a repo-scoped set.** When the package is in a set with
`scope: "repo"` in `config/dependency-sets.json` (read it with the Read
tool), the run's unit is the whole set: every member the repo has moves,
each to its own target worked out as above. More than one major moves in
one run only inside one set.

Drop a repo from a candidate when any of these is true:

- "What this job owns" gives the package to someone else
- a run in the state has the package (or, for Maven, the same version
  property) with this repo `open` or `draft`, at any version
- a `parked` entry has the package and this repo, and its `to` is the
  target or a `<major>.x` that holds the target
- the target is not installable yet

Choose one, in this order:

1. govuk-frontend, when it is behind.
2. A package Dependabot has raised, in the most repos. Break a tie by the
   oldest Dependabot pull request.
3. A package only drift found, in the most repos.

If none is left, write a digest line saying so and go to step 10.

The run's repos are every repo left for the package, never
`trade-imports-plants-prototype`.

Write the choice to `workareas/nightly/<date>/changelog-driven/choice.md`:
the package or set, the current version in each repo, the target, the
repos and the Dependabot pull requests it supersedes.

### 9. Run the upgrade

The branch is `chore/EUDPA-802-<slug>-<target>`:

| Ecosystem | Slug | Example |
|---|---|---|
| govuk | `govuk-frontend`, named by `tim govuk start` | `chore/EUDPA-802-govuk-frontend-6.7.0` |
| npm | the package in lower case, `@` dropped, `/` as `-`; for a set, the set's name, with the target of the package that set is named after | `chore/EUDPA-802-cssnano-10.0.0`, `chore/EUDPA-802-eslint-10.0.0` |
| maven | the candidate's artifactId exactly as `tim deps drift --maven` reports it, since a branch cannot hold a colon | `chore/EUDPA-802-testcontainers-bom-2.0.5` |

Add the run to `state.json` before you start, with every repo `open` and
`pushes` 0. Then:

**govuk-frontend.** Follow `govuk-upgrade` "Unattended mode" U1 to U5,
with one `--repo` for each repo of the run:

```bash
tim govuk start --unattended --ticket EUDPA-802 --target <target> --repo <repo> --repo <repo>
```

When `start` refuses with `DIRTY_TREE` (a checkout has uncommitted
changes), tonight's choice ends there: one digest line naming the
checkout, then fall through to the next candidate in step 8's order.

**Any other npm package or set.** Follow `npm-upgrade` "Unattended mode"
U1 to U7, on the branch above, with one `--repo` per repo. For one
package, pin the target in phase 1:

```bash
tim npm upgrade EUDPA-802 --unattended --branch <branch> --phase 1 --repo <repo> --package <package> --to <target> --json
```

For a set, give one `--package` per member and no `--to`, since `--to`
takes one package. Phase 1 then records npm-check-updates' proposal for
each member: when any member's recorded target is not the one step 8
worked out, stop the run before phase 2, park the set with the reason
"phase 1 cannot pin each member's target", and put the checkouts back.

**A Maven package.** Follow [`references/MAVEN_UPGRADE.md`](references/MAVEN_UPGRADE.md)
M1 to M7.

**Canary first** (CLAUDE.md rule 7), npm and Maven alike: move the repo
with the most `applied` rows first, or the first repo when there is no
plan yet. Start the others only once it has pushed with its tests green.
If it parks or stops, park the run for every repo with its reason.

All three, with these changes:

- **Mark each pull request** as "Raising a pull request" says: the label,
  the first line, and `--label nightly` on `gh pr create`.
- **Count the push.** Set the repo's `pushes` to 1 and record the pull
  request number, `supersedes` and `group` in the state.
- **A repo whose move could not be pushed gets no pull request.** When
  nothing was committed (npm U5 step 4, govuk stopping at its first
  version), or the local tests or the pre-push gate stayed red, so the
  push was refused: put the checkout back clean, record the repo as
  `parked` with the reason and the log's path, and add a `parked` entry.
  When the package came out of a Dependabot group, the entry names the
  group and its `ci-is-enough` members. The digest lists it under "Needs
  you".
- **A repo with rows that need a person, but tests green**, is pushed, and
  its pull request opens as a draft with those rows.
- **Do not follow U8 to U11 (npm) or U6 to U9 (govuk).** Steps 10 and 12
  of this skill watch, merge and write the digest instead. Their merge
  steps have no one-merge-at-a-time wait.

### 10. Watch tonight's pull requests

While the clock is before 00:55, start the "New checks" wait for each
pull request step 9 opened. As each concludes, sort it as step 5.3 does. A
green one in a repo that does not deploy merges tonight (step 7). A green
one in a repo that deploys merges tonight only while the clock is before
00:05 and the limit of 2 allows, and for govuk-frontend only once
`allPassed` is true. A red one gets one fix (step 6) while there is time.
Everything else waits for the next night's step 5.

### 11. Put the checkouts back

For each checkout this run or a worker switched, switch it back to the
branch it was on before, once its tree is clean. When a repo's run branch
exists locally with no remote branch, and every commit on it carries this
job's trailers, delete it with `git -C repos/<repo> branch -D <branch>`;
otherwise leave it, set `localBranch` true and name it in the digest.
Never touch the workspace checkout. Write `state.json` one last time.

### 12. Write the digest section

Append to `workareas/nightly/<date>/digest.md`, creating the folder and
file if they do not exist:

```markdown
## changelog-driven

- trade-imports-ins-administration #15: cssnano 10.0.0, evidence clean, merged; deployed to dev 23:58. <link>
- trade-imports-defra-id-stub #33: cssnano 10.0.0, red: "Run Pull Request Checks", fixed (2 of 3 cycles), waiting. <link>
- trade-imports-dynamics-gateway #52: testcontainers-bom 1.21.4 to 2.0.5, draft. "MSSQLServerContainer moved package" needs a person: the module has no 2.x artifact for the azure emulator. <link>
- Tonight's upgrade: puppeteer 25.19.0 to 26.0.0 in trade-imports-animals-frontend, -ins-frontend and -plants-frontend, on chore/EUDPA-802-puppeteer-26.0.0. Evidence clean in all three, pull requests open: <links>. Supersedes Dependabot's <links>.
- Parked: @ministryofjustice/frontend 13.0.0 in trade-imports-animals-frontend, "header markup changes" needs a person. It blocks Dependabot's group <link>, whose ci-is-enough members are govuk-frontend-extra 2.1.0. Evidence: tim npm packages render-evidence --run-id EUDPA-802-ministryofjustice-frontend-13.0.0 --repo trade-imports-animals-frontend.
- Left for a person: actions/checkout 7 in trade-imports-workspace #420, no evidence procedure for an action major yet. <link>
- Stopped at 00:05 for the repos that deploy, 2 merged, 1 left: <link>
```

One line per pull request the run touched or opened, with its repo,
number, package and versions, outcome and link. The outcome is one of:
merged; draft, with the rows or reason a person must decide; red, with
the check, what the job did and the cycles used; waiting (checks running,
a dirty checkout, or left at a stop time); parked, with the reason, the
log or evidence to read, and the group it blocks. Add a line for tonight's
choice, or for why there was none, one for each candidate left for a
person, and one if the run stopped early for the time, the kill switch or
a failed Publish run.

Leave the other jobs' sections as they are. The digest job writes the
summary at the top, and lists every draft and parked upgrade under "Needs
you".

## What this job never does

Everything `nightly.md` bans, and also:

- merge a pull request whose evidence is not clean at its current head,
  or without reading `gh pr checks` straight before it
- merge one repo of a govuk-frontend run before `allPassed` is true
- start more than one upgrade a night, move a package more than one major
  at a time, more than one major in a run outside one repo-scoped set, or
  govuk-frontend more than one version a night
- upgrade a held package, a cross-repo set member other than
  govuk-frontend, or anything in `trade-imports-plants-prototype`
- take a release still inside the cooldown, npm or Maven
- re-run `tim npm upgrade --phase 0` or `--phase 1`, or
  `tim govuk start --force`, on a run that already has pull requests
- merge in a repo that deploys while an earlier merge's wait is still
  running, this job's or another's, at or after 00:05, or more than twice
  a night
- push a fourth time to one pull request, across all nights
- take a pull request out of draft
- pass `--accepted-by` or `--accepted-on` to `tim deps evidence add`: only
  a person accepts a row
- close or push to a Dependabot pull request: once this job's pull request
  merges, Dependabot closes its own
- treat a pull request as its own by its author
- switch the workspace checkout
- run past 01:05
- send a push notification (the digest job sends the night's one)
