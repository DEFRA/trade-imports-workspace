---
name: nightly-cross-repo-sets
description: 'The nightly cross-repo-sets job: inside the out-of-hours window tim nightly window gives, taking turns with deps-fix and changelog-driven, it moves each cross-repo set other than govuk-frontend (today Playwright: playwright, playwright-core and @playwright/*; and the Node set: Node, its DEFRA base image tag and the npm packageManager names, as tim deps node status gives them, a security release first, skipping the cooldown, on every Node major a repo runs) to its newest installable release in every repo that is behind, tim included, on one branch name, with the version pins outside package.json (a Docker image tag, a script default) moved too. It brings its own open pull requests up to date with main, fixes red ones with mechanical changes only, and merges a move only once every pull request in it is green at once and the window has room for them all: every repo in the same window, or none. It keeps its state across runs in workareas/nightly/cross-repo-sets/state.json and appends a "## cross-repo-sets" section to the window''s digest. Triggers: "[nightly:cross-repo-sets]", "run the nightly cross-repo-sets job". NOT for govuk-frontend (the changelog-driven job), NOT for a set inside one repo such as eslint or vitest (deps-fix or changelog-driven), NOT for writing the digest (nightly-digest) and NOT for changing what a nightly job may do (edit .claude/rules/nightly.md).'
---

Some packages must be on one version in every repo. A Playwright trace
opens only in a Playwright at least as new as the one that recorded it,
and the frontends record traces that the tests repo and tim read. So each
repo's generated Dependabot config ignores every version update of a
cross-repo set member, and this job moves the set instead: one version,
one branch name, every repo behind, merged in the same window.

It runs under [`.claude/rules/nightly.md`](../../rules/nightly.md). That
file says what a job may and may never do, how a nightly pull request is
marked, what a mechanical change is, when to stop, and the merge policy,
including "A cross-repo set moves together" and "One merge at a time in a
repo that deploys". This skill applies those sections. Where a step names
a section, follow it as written.

It shares its machinery with the other two work jobs. Where a section here
names [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) or
[`nightly-changelog-driven`](../nightly-changelog-driven/SKILL.md), follow
that section, with the changes this one gives.

## Path conventions

Every path here is relative to the workspace root. Run Bash from there.

**Bash call hygiene**: one command per Bash call. Full rule table:
[`docs/agent-skills.md`](../../../docs/agent-skills.md) → "Bash call hygiene".
The waits are the one exception: they use the loops in `nightly-deps-fix`
"Waiting". The hooks refuse some commands outright: use the forms in
[`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Commands the hooks
refuse", in this run and in every fixer.

`<date>` is `result.digestDate` from `tim nightly window --json`, read when
the run starts (step 1), as "The digest" in `nightly.md` says. Write logs
and anything you need only in this run under
`workareas/nightly/<date>/cross-repo-sets/`. What must last from one run to
the next lives under `workareas/nightly/cross-repo-sets/` (see "State
across runs"). Never write either into a repo.

## When to use

| Trigger | What to do |
|---|---|
| A cron prompt starting `[nightly:cross-repo-sets]` | Steps 1 to 11, unattended. Ask nothing |
| "run the nightly cross-repo-sets job" in an attended session | Steps 1 to 11, but stop before step 8 and before each merge, and ask. The window does not apply: a person is there |

## What this job owns

The sets whose `scope` is `cross-repo` in `config/dependency-sets.json`:

| Set | Owner |
|---|---|
| `playwright` (`playwright`, `playwright-core`, `@playwright/*`) | This job, in every repo `tim deps drift` lists as behind on it, tim included |
| `govuk-frontend` | The changelog-driven job |
| `node` (no npm members: the Dockerfile `ARG PARENT_VERSION`, `.nvmrc`, `engines`, the npm `packageManager` names, setup-node's `node-version` and Markdown mentions) | This job, in every repo `tim deps node status` lists as behind, tim included. Step 8 "The Node set" |
| A set member a hold covers (`held` in the drift) | Nobody: the set waits on its hold. One digest line |
| Anything in `trade-imports-plants-prototype` | Nobody: it takes every dependency, its Node pins included, through `sync:upstream`. `tim deps drift` leaves it out. `tim deps node status` lists it with `upstream` set, and `tim deps node move` refuses it (step 8 "The Node set") |

The `playwright` set is `ci-is-enough`, so a move inside one major merges
on green CI. A Playwright major, or a new 0.x minor of `@playwright/cli`,
is `changelog-driven` (`tim deps policy` says so): this job parks it for a
person (step 8).

Today the set lives in five places:

| Repo | Members in `package.json` | Pins outside `package.json` |
|---|---|---|
| tim (`tim/package.json`) | `@playwright/test`, `playwright` | none |
| `trade-imports-animals-frontend` | `@playwright/test` | none |
| `trade-imports-ins-frontend` | `@playwright/test` | none |
| `trade-imports-plants-frontend` | `@playwright/test` | none |
| `trade-imports-ins-tests` | `@playwright/test`, `@playwright/cli` | `Dockerfile` (`FROM mcr.microsoft.com/playwright:v<version>-jammy`) and `bin/update-visual-baselines-linux.sh` (the `PLAYWRIGHT_IMAGE` default) |

Step 8 finds the repos and the pins afresh each time; this table is only
what to expect.

`@playwright/cli` is on a version line of its own (0.1.x) and installs its
own prerelease Playwright inside it. Move it to its own newest installable
release; its inner Playwright is not this job's to align.

tim's own test (`tim/src/distil/trace.test.js`, "is at least as new as the
Playwright every workspace repo records traces with") reads the
`@playwright/test` each `repos/<repo>/package.json` checkout pins and fails
when one is newer than tim's installed Playwright. So tim moves first, in
every move, and never falls behind a repo.

The `node` set lives in every Node repo in scope and tim. No person keeps
it current: this job does. `tim deps node status` reads its pins:

| Repo | Pins |
|---|---|
| tim (the workspace) | `tim/package.json` `engines.node`; `node-version` (a major) in the workspace's workflows |
| Frontends (`animals`, `plants`, `ins`) | `Dockerfile` `ARG PARENT_VERSION`, `.nvmrc`, `engines.node`, `engines.npm`, `packageManager`, `lighthouse.yml` `node-version` (a major), and in `ins` also `idm-contract-tests.yml` `node-version` (a major), README lines naming the version |
| `defra-id-stub`, `idm-stub`, `routing-proxy`, `ins-administration` | `Dockerfile` `ARG PARENT_VERSION`, `.nvmrc`, `engines.node` |
| `ins-tests`, `schemas` | `.nvmrc`, `engines.node`, README or runbook lines naming the version; in `ins-tests` also `@types/node`, which follows the Node major (a major move only, step 5) |
| `performance-tests` | `.nvmrc`, `engines.node`, `engines.npm`, `packageManager`, `smoke.yml` `node-version` (a major) |

Every other workflow reads `.nvmrc` through `node-version-file`, which
moves with it. The base image tag, such as `3.2.13-node26.15.1`, carries the
DEFRA image release and the Node version together, and both
`defradigital/node` and `defradigital/node-development` must have it. The
plants prototype takes its pins from plants-frontend through
`sync:upstream`, so it is out of scope.

## The queue

The queue is this job's open pull requests from earlier runs, then a new
move for each set that is behind and ready. Run one move at a time: step 8
switches the checkouts of every repo in it, the workspace included. There
is no limit on how many moves it makes in a window.

A move is the exception to taking turns (see "The window" in `nightly.md`):
once every pull request in it is green, it merges them all in one run.

## The window and the kill switch

Do [`nightly-changelog-driven`](../nightly-changelog-driven/SKILL.md) "The
window and the kill switch": the same reads, before each merge, each push,
each fixer you start, each new move and each repo of a move. Go to step 10
where it says step 11.

Before the first merge of a move, read the window with the margin for
every repo in it that deploys (step 7). Before each later merge in a repo
that deploys, read it with `--margin 80`.

A wait already running when the window closes is finished, not cut short,
and so is a move step 8 has started. What the run did not reach waits for
the next window.

### The other nightly jobs

Do `nightly-changelog-driven` "The other nightly jobs". This job fires a
few minutes after changelog-driven, as `config/nightly-jobs.json` sets.
deps-fix and changelog-driven never move a cross-repo set member other
than govuk-frontend, and never touch this job's pull requests.

## Before you switch a checkout's branch

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Before you switch a
checkout's branch" for every branch switch: each `repos/<repo>`, and the
workspace checkout for tim. Note the branch each checkout was on the first
time this run touches it, so step 10 can put it back. Unlike
changelog-driven, this job does switch the workspace checkout, because tim
is in every move.

## Raising a pull request

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Raising a pull
request", with these changes:

- The body's first line is exactly:

  ```text
  Raised by the nightly cross-repo-sets job.
  ```

  Then what, why and checks: each member, from and to; the pins outside
  `package.json` it moved; why the set moves together (the set's `reason`
  in `config/dependency-sets.json`); and the local checks and their
  results. End with the attribution lines the session gives for pull
  requests. Do not link the move's pull requests in the other repos: a
  description holds no notes about other branches (CLAUDE.md rule 2).
  The state and the digest list them.
- Write the body to
  `workareas/nightly/cross-repo-sets/<run-id>/<repo>/pr-body.md`, where
  later runs can edit it. The run id is the branch without `chore/`, and
  `<repo>` is `trade-imports-workspace` for tim.
- The title is `chore(EUDPA-802): move <set> to <version>`.

## Waiting

Do [`nightly-changelog-driven`](../nightly-changelog-driven/SKILL.md)
"Waiting": the `nightly-deps-fix` wait loops with their deadlines (new
checks after a push or `gh pr update-branch`, the Publish run, the dev
deployment and the 20-minute settle), the `mergeable` is `UNKNOWN` wait,
and "Is it behind `main`?". Never end the run's turn while a wait or a
fixer is running.

Two more, from [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md)
"Waiting", each with its loop, its conclusion read and what a run that
never appeared means:

- "A partner's branch image has published", after a push or
  `gh pr update-branch` in a repo of the move that publishes a branch image
  (see step 5.3).
- "A rerun E2E run has finished", after `gh run rerun` in step 5.3.

## State across runs

`workareas/nightly/cross-repo-sets/state.json` holds what one run hands
the next. `workareas/` is not committed, so it lives only on the always-on
Mac. Read it with the Read tool and write it with the Write tool after
every change to a move. Create it as `{"runs": {}, "parked": []}` when it
does not exist.

```json
{
  "runs": {
    "EUDPA-802-playwright-1.65.2-cli-0.1.25": {
      "set": "playwright",
      "branch": "chore/EUDPA-802-playwright-1.65.2-cli-0.1.25",
      "opened": "2026-12-09",
      "targets": {
        "@playwright/test": "1.65.2",
        "playwright": "1.65.2",
        "@playwright/cli": "0.1.25"
      },
      "allPassed": false,
      "repos": {
        "trade-imports-workspace": {
          "moves": ["@playwright/test 1.65.0 to 1.65.2", "playwright 1.65.0 to 1.65.2"],
          "pins": [],
          "pr": 421,
          "pushes": 1,
          "outcome": "open",
          "reason": "",
          "localBranch": false
        },
        "trade-imports-ins-tests": {
          "moves": ["@playwright/test 1.65.0 to 1.65.2", "@playwright/cli 0.1.22 to 0.1.25"],
          "pins": ["Dockerfile:13", "bin/update-visual-baselines-linux.sh:15"],
          "pr": 190,
          "pushes": 1,
          "outcome": "open",
          "reason": "",
          "localBranch": false
        }
      }
    }
  },
  "parked": [
    {
      "set": "playwright",
      "targets": { "@playwright/test": "2.0.0" },
      "reason": "changelog-driven: a new major",
      "date": "2026-12-15"
    },
    {
      "set": "node",
      "targets": { "node": "28.1.0", "image": "3.3.1" },
      "reason": "changelog-driven: Node 28, 2 evidence rows not clean",
      "date": "2026-12-15",
      "since": "2026-12-15",
      "recheck": true
    }
  ]
}
```

A Node move's `targets` holds the `node`, `image`, `tag` and `npm` of
the move's target (`result.target` for a `line` move), not each repo's
own. A repo's entry records where that repo moves in its `moves`, from
its row's `to`, such as `"Node 26.13.1 to 26.14.0"`, `"image 3.2.8 to
3.2.12"` and `"npm 11.19.0 to 11.20.1"`, or only the npm line for a
repo with `jump: npm`. Its
`kind` is `line` (the current line), `older-line` (a security fix on a
lower major), `catch-up` (a repo a major behind, to the current line) or
`major` (a newer major), its `fromMajor` is the major its repos ran
before, and its `security` holds the `reason` `tim deps node status`
gave when the target skips the cooldown, or null. A parked Node entry
carries the same `kind`.

- `trade-imports-workspace` stands for tim: its pull request is in
  `DEFRA/trade-imports-workspace`.
- `pushes` counts push-and-watch cycles across runs. The first push counts
  as one. A `gh pr update-branch` does not count.
- A repo's `outcome` is `open`, `merged`, `draft`, `stopped` (no pull
  request: the local checks or the push gate stayed red, or the move was
  not ready) or `closed` (a person closed its pull request).
- `localBranch` is true only when step 10 left a local run branch it could
  not delete, because it holds commits this job did not make. A person
  clears it.
- `allPassed` turns true when every repo in the move has a ready, green
  pull request at once. It stays true if the window closes part-way
  through the merges, so the next window merges the rest first.
- `parked` lists moves that need a person. Step 8 does not start a move
  that matches a parked entry until a newer target appears or a person
  removes the entry. A Node entry with `recheck: true` needs no person:
  step 8 "The Node set" tries it again on each newer patch or image of
  that major, and keeps `since` from the first time it was parked.

A move stays in the state while any repo is `open` or `draft`. Drop it
once every repo is `merged`, `closed` or `stopped`.

## Steps

### 1. First steps

Do "First, every run" in `nightly.md`: the window, then the kill switch,
then read `nightly.md` and this skill. In an unattended run, if the window
is closed, end the run and write nothing. An attended run skips the window
checks throughout. If the kill switch is on, write the one digest line
under this run's `## cross-repo-sets` heading (step 11) and end the run.

### 2. List the repos and how each merges

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 2: which repos
deploy, in which `environments/dev/` folder, and which skip the 20-minute
settle. Of the repos the `playwright` set lives in, the workspace and
`trade-imports-ins-tests` do not deploy.

### 3. Read the holds and the state

```bash
tim deps holds --json
```

Keep `result.holds`. Then read `workareas/nightly/cross-repo-sets/state.json`.

### 4. Find this job's open pull requests

For every repo in the state whose outcome is `open` or `draft`:

```bash
gh pr view <pr> --repo DEFRA/<repo> --json state,isDraft,headRefOid,mergeable
```

| What you see | What to do |
|---|---|
| `MERGED` | Record `merged` |
| `CLOSED` | A person refused it. Record `closed`. If the move is not `allPassed`, make every other open pull request of it a draft with the reason "a person closed <repo>'s pull request", and add a `parked` entry for the move |
| Open and a draft | A person decides it. Record `draft`, one digest line naming the reason its description gives |
| Open, not a draft, recorded `draft` | A person took it out of draft. Record `open` |

Then, for each repo in `repos.json` plus `trade-imports-workspace`, list
the open pull requests with the `nightly` label:

```bash
gh pr list --repo DEFRA/<repo> --state open --label nightly --json number,title,url,isDraft,headRefName,body
```

Keep only those whose body's first line is exactly `Raised by the nightly
cross-repo-sets job.`. Never go by the author: this session signs in to
GitHub as a person. One with no move in the state cannot be checked: make
it a draft with the reason "state lost" (step 5, "Make it a draft"), one
digest line.

Drop each move that is now done (see "State across runs"), keeping its
branch and repos in this run's notes for step 10 to tidy.

### 5. Bring every open pull request of a move up to date, and sort it

The E2E run tests each service on its branch image when the repo has a
branch of the move's name, so the pull requests of one move test each
other. Keep them all on the current `main` together. For each move with
`open` pull requests, earliest first:

1. **Update every one that is behind** `main` (see "Waiting"): read the
   window and the kill switch, note its `headRefOid`, then

   ```bash
   gh pr update-branch <number> --repo DEFRA/<repo>
   ```

   Run the first loop of the "New checks" wait in the foreground (it ends
   within 10 minutes) until the head moves. If it has not moved by its
   deadline, the pull request is `waiting` in this run. Then start the rest
   of the "New checks" wait in the background, and, in a repo that
   publishes a branch image (see 5.3), "A partner's branch image has
   published". Note the time of each update: 5.3 reads it.
2. **Sort it**, once its checks have concluded. Read `mergeable` again with
   `gh pr view`, waiting while it is `UNKNOWN`, then:

   ```bash
   gh pr checks <number> --repo DEFRA/<repo> --json name,bucket,link
   ```

   Take the first row that matches:

   | What you see | What to do |
   |---|---|
   | `mergeable` is `CONFLICTING` | "Resolve a conflict" below |
   | "E2E Tests" `fail` or `cancel`, and this run has not done 5.3 for it | 5.3 |
   | Any check `fail` or `cancel` | Red: step 6 |
   | Checks still pending at the wait's deadline | `waiting`: a later run sorts it again |
   | At least one check listed, every check `pass` or `skipping`, "E2E Tests" among them in a repo that has it | Green |

3. **A red "E2E Tests": rebase the partners first.** A partner on a stale
   branch image can turn this pull request's E2E red, and 5.1 updates a
   move's pull requests together, so each E2E run can start before its
   partners' new images exist. Do this once per pull request in a run,
   pushing nothing:
   1. Sort the move's other open pull requests with the partner table in
      [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 5 "First, a
      red E2E Tests with a same-named partner", sub-step 1. A draft partner
      is left alone, with one digest line naming it as a possible stale
      image. The workspace (tim) is a source partner: wait for its new head
      only, never for a branch image, because the workspace publishes none.
   2. Update each partner that is behind `main`, as 5.1 does. Wait for its
      new head, then, for an image partner, "A partner's branch image has
      published" (see "Waiting"). An image partner whose latest "Publish
      Branch Image" run on its current head did not conclude `success`, or
      a partner whose head never moved, leaves the failure unexplained: on
      to step 6, with a digest line naming the partner.
   3. Rerun this pull request's failed E2E run once, whether or not 5.1
      updated it: its run started before its partners' images were
      current. Do that sub-step 4 of the deps-fix section: find the run id
      in the check's summary, because the check's link is the Playwright
      report when the tests ran, note the run's attempt, then
      `gh run rerun <run id> --repo DEFRA/<repo> --failed`. Do not wait on
      `gh pr checks`: a rerun leaves "E2E Tests" red until it finishes.
      Wait with "A rerun E2E run has finished" (see "Waiting"), then read
      `gh pr checks` again.
   4. Green: sort it again (5.2). Still red: the failure is real, step 6.

**Resolve a conflict.** Do it while the window is open, and when the next
push would not be the fourth:

1. Do "Before you switch a checkout's branch". Then put the checkout on
   the move's branch:

   ```bash
   git -C repos/<repo> fetch origin <branch>
   ```

   ```bash
   git -C repos/<repo> checkout <branch>
   ```

   ```bash
   git -C repos/<repo> merge --ff-only origin/<branch>
   ```

   For tim, the same on the workspace checkout, with `git` in place of
   `git -C repos/<repo>`. A refused fast-forward is someone's work: make
   the pull request a draft with that reason.
2. Do [`nightly-changelog-driven`](../nightly-changelog-driven/SKILL.md)
   "Resolve a conflict" steps 1 to 3, its npm row only. Regenerate the
   lockfile, in the repo and under the npm its `packageManager` names, with
   `tim npm exec --repo <repo> -- exec --yes --package npm@<npm> -- npm install --package-lock-only`
   (`<npm>` is the version after `npm@` in `packageManager`; with none,
   `tim npm exec --repo <repo> -- install --package-lock-only`), then
   `tim npm exec --repo <repo> -- ci`, or
   `npm --prefix tim install` for tim. Any other conflict: abort the merge
   and make it a draft, naming the conflicted files.
3. Run step 8.4's local checks for the repo. A red one a mechanical change
   cannot fix: `git -C repos/<repo> merge --abort` (the merge is not
   committed yet), and make it a draft. Skip changelog-driven's evidence recount: this job keeps no
   evidence.
4. `git add` the resolved files, commit the merge with the attribution
   lines, add one to `pushes`, push, and wait as after any push.

A move whose pull requests are all green at once gets `allPassed: true`.

**Make it a draft**: write the reason into the body under "Why this is a
draft", update it with `gh pr edit`, then
`gh pr ready <number> --repo DEFRA/<repo> --undo`. Record `draft` and the
reason. A draft is a person's from now on: never take one out of draft.
When a repo of a move becomes a draft, `stopped` or `closed` before
`allPassed`, make every other open pull request of the move a draft too,
with a reason naming that repo, so no later run works them again.

### 6. Fix the red ones

While the window is open. Every change is mechanical (see "A mechanical
change" in `nightly.md`), and anything on "When to stop" makes the pull
request a draft. A failing visual comparison is an assertion: never update
a snapshot or baseline; make it a draft naming the spec.

**Service repos.** Start one fixer subagent per repo with red pull
requests, all at once, as [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md)
step 5 "Then start the fixers" does: a `general-purpose` Task following
[`nightly-deps-fix/references/REPO_FIXER.md`](../nightly-deps-fix/references/REPO_FIXER.md)
in `red` mode. Its prompt begins:

```text
Follow the instructions in .claude/skills/nightly-deps-fix/references/REPO_FIXER.md.

**Workspace root:** the folder this session runs in
**Repo:** <repo>
**Mode:** red
**Pull requests:** <number> <headRefName> <link of each failing check>, one pull request per line
**Night folder:** workareas/nightly/<date>/cross-repo-sets/
**Job:** cross-repo-sets. These are this job's own branches, not Dependabot's. A failing visual comparison is an assertion: return stop. Never run npm test in trade-imports-ins-tests: it runs the suite against a stack. Reproduce there with npm run format:check, npm run lint and npm run typecheck only.
```

Each failing check's link comes from 5.2's `gh pr checks` and holds the
Actions run id the fixer reads the log from. A red "E2E Tests" check links
to the Playwright report instead, so pass the run's link
(`https://github.com/DEFRA/<repo>/actions/runs/<run id>`), with the run id
read from the check's summary as 5.3 does.

Act on each line it returns:

| Fixer outcome | What to do |
|---|---|
| `fixed` | Set the repo's `pushes` from the line, then sort it again (5.2) once its "New checks" wait ends |
| `hold` | The set is not ready: a member clashes with another package. Make every pull request of the move a draft naming the package and the clash, add a `parked` entry, and list it under "Needs you". Do not run `tim deps hold`: Dependabot already ignores every set member |
| `cooldown` or `no-fix` | A red Security audit, and `nightly.md` "An advisory the Security audit fails on" says not to wait for a person. First read whether the GHSA is open on `main`: `gh api "repos/DEFRA/<repo>/dependabot/alerts?state=open&per_page=100" --jq '.[].security_advisory.ghsa_id'`. If it is, `main` has it too, and deps-fix writes its allowlist entry there: the pull request is `waiting`, and once that entry merges, step 5 updates it from `main`. One digest line. If not, the move brought it: put the repo's checkout on the move's branch ("Resolve a conflict" step 1), then write the entry there, as that section's step 1.2 says (`--owner "Sam Farrington"`, `--until-installable` for `cooldown`, `--expiry-days 7` with any `--blocked-by` for `no-fix`), run the repo's Security audit script, commit `audit-ci.jsonc` with the attribution lines, add one to `pushes` and push. List the entry under "Waiting". Park the move, as `hold` does, only when `tim npm audit allow` refuses the entry or the next push would be the fourth |
| `stop` | The fixer made it a draft. Write this job's body again (see "Raising a pull request") with the fixer's reason under "Why this is a draft", update it with `gh pr edit`, record `draft`, and make the move's other pull requests drafts |
| `waiting` | Leave it for the next window. One digest line |

**The workspace (tim).** Fix it in this run, as `nightly-deps-fix` step 5
"The workspace's own red pull requests" does, on this move's branch, with
the same outcomes.

### 7. Merge a move whose pull requests are all green

Only a move with `allPassed` true, under "A cross-repo set moves together"
in `nightly.md`:

1. Count the move's repos that deploy and have not merged. Before its
   first merge, read the window with room for them all:

   ```bash
   tim nightly window --margin <80 times that count> --json
   ```

   If `result.hasMargin` is false, merge none of them in this run, and say
   so in the digest. A move part-way through its merges skips this read.
2. Merge the repos that do not deploy first (the workspace, then
   `trade-imports-ins-tests`), then the ones that deploy, one at a time.
   For each, straight before its merge:
   1. Check it is still up to date with `main`. If `main` moved, do step 5
      again for it. A red result stops the rest of the move's merges.
   2. Read the window and the kill switch, with `--margin 80` in a repo
      that deploys.
   3. Follow [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 6,
      sub-steps 2 and 3: the cross-job check, `gh pr checks` straight
      before the merge,
      `gh pr merge <number> --repo DEFRA/<repo> --squash --delete-branch`,
      the empty-commit rule, and the waits after a merge in a repo that
      deploys.
   4. Record `merged`.
3. Do not hand the turn to another job until the last has merged, or the
   move is cut short. When it is cut short, the merged repos stay merged,
   and the digest says under "Needs you" which repos are on which version.
   The next window merges the rest first, after step 5 has updated each.

### 8. Start a new move

Only while the window is open, and only when no move in the state for the
same set has a repo `open` or `draft`. Read the drift:

```bash
tim deps drift --fetch --json
```

Take each entry of `result.setsBehind` whose `set` is not `govuk-frontend`.
Its `behind` list has one row per repo and member: `repo` (`tim` is the
workspace), `package`, `current`, `proposed` and `held`. `proposed` is
npm-check-updates' proposal, not the target.

1. **Held.** If any row is `held: true`, the set waits on its hold. One
   digest line; no move.
2. **Targets.** For each member package in the rows:

   ```bash
   tim deps versions <package> --installable --json
   ```

   `result.versions` lists the stable releases past the cooldown. A
   member's target is the newest of them in the same major as the rows'
   `current` (the same minor for a 0.x version). `playwright`,
   `playwright-core` and `@playwright/test` release together, so they take
   one target: the newest version installable for each one of them.

   A member with no such release newer than some repo's `current` keeps
   its version in this move. When a newer major, or a new 0.x minor, is
   installable, it is never the target: add a `parked` entry once,
   "changelog-driven: a new major", and say so in the digest.
3. **Policy.** For each row whose `current` is below its member's target:

   ```bash
   tim deps policy <package> --from <current> --to <target> --repo <repo> --json
   ```

   A `result.policy` other than `ci-is-enough` parks the move.
4. **Parked.** A move whose targets match a `parked` entry waits for a
   person.

The move's repos are every repo with a row below its target. The branch
names every member's target, so two moves never share a name:
`chore/EUDPA-802-<set>-<version>`, where `<version>` is the target of the
set's main member (`@playwright/test` for `playwright`), followed by
`-<short name>-<target>` for each other member on a version line of its
own, such as `chore/EUDPA-802-playwright-1.65.2-cli-0.1.25`. Add the move
to the state now, every repo `open` with `pushes` 0.

Then move each repo, **tim first** (see "What this job owns"), one at a
time. Read the window and the kill switch before each repo:

- A closed window: carry on. Once the move has started, finish it in every
  repo, as `nightly.md` allows for an upgrade already started: opening a
  pull request merges and deploys nothing.
- The kill switch on: push no more repos. Make the move's open pull
  requests drafts with the reason "the kill switch came on", and go to
  step 10.

1. **Check out.** Do "Before you switch a checkout's branch". Then:

   ```bash
   git -C repos/<repo> fetch origin main
   ```

   ```bash
   git -C repos/<repo> checkout -b <branch> origin/main
   ```

   For tim, the same on the workspace checkout, with `git` in place of
   `git -C repos/<repo>`. If the branch already exists, locally or on
   `origin`, the repo is `stopped` with that reason.

2. **Move the members** this repo declares, each at its target, in one
   install:

   ```bash
   tim npm exec --repo <repo> -- install <package>@<target> <package>@<target> --save-exact
   ```

   For tim:

   ```bash
   npm --prefix tim install <package>@<target> <package>@<target> --save-exact
   ```

   npm refuses a release inside the cooldown, and a peer range the new
   versions do not meet. Never retry with `--force` or
   `--legacy-peer-deps`: the repo is `stopped`, "a member of a coupled set
   is not ready" (see "When to stop").

   Check the diff:

   ```bash
   git -C repos/<repo> diff --stat
   ```

   Only `package.json` and `package-lock.json` may change, and in
   `package.json` only the members' lines.

3. **Move the pins outside `package.json`.** Search for each old version of
   a member:

   ```bash
   git -C repos/<repo> grep -n -F "<old version>" -- ':!package-lock.json' ':!package.json' ':!CHANGELOG.md'
   ```

   A line that names that member or its image, such as
   `FROM mcr.microsoft.com/playwright:v1.65.0-jammy` or
   `PLAYWRIGHT_IMAGE="${PLAYWRIGHT_IMAGE:-mcr.microsoft.com/playwright:v1.65.0-jammy}"`,
   moves to the target, with the Edit tool. Check the image is published
   first:

   ```bash
   docker manifest inspect mcr.microsoft.com/playwright:v<target>-<suffix>
   ```

   Not published: the move is not ready, and the repo is `stopped`. A line
   that only holds the same digits, or names another package, stays. Note
   each pin moved, as `<file>:<line>`, in the repo's `pins`.

4. **Check it locally**, as the repo's CI does. Write each command's
   output to `workareas/nightly/<date>/cross-repo-sets/<repo>-<script>.log`
   and read the file:

   | Repo | Checks |
   |---|---|
   | tim | `npm --prefix tim run format:check`, `npm --prefix tim run lint`, `npm --prefix tim run coverage` (as `tim-ci.yml` runs it, with the coverage thresholds) |
   | `trade-imports-ins-tests` | `tim npm exec --repo trade-imports-ins-tests -- run format:check`, then `run lint`, then `run typecheck`. Never `npm test` here: it runs the suite against a stack |
   | A frontend | `tim npm exec --repo <repo> -- run format:check`, then `run lint`, then `test` (its `pretest` builds the frontend) |

   Every repo but tim also runs `run security-audit`. The pre-push gate
   runs the format, lint and test checks again on push.

   A red check a mechanical change cannot fix makes the repo `stopped`:
   put the checkout back clean with `git -C repos/<repo> checkout -- .`
   (`git checkout -- tim` for tim), keep the log, and list it under "Needs
   you".

5. **Commit and push.** Stage the files the move changed by name, then
   commit once, ending the message with the attribution lines the session
   gives for commits:

   ```bash
   git -C repos/<repo> add package.json package-lock.json <each pin file>
   ```

   ```bash
   git -C repos/<repo> commit -m "chore(EUDPA-802): move <set> to <version>" -m "<attribution lines>"
   ```

   For tim, `git add tim/package.json tim/package-lock.json` on the
   workspace checkout. Add one to `pushes`, then push:

   ```bash
   git -C repos/<repo> push -u origin <branch>
   ```

   The pre-push gate may refuse it: the repo is `stopped`, with the log.
   Step 10 deletes the local branch.

6. **Raise the pull request** (see "Raising a pull request"), record its
   number, and start its "New checks" wait.

A repo `stopped` stops the move: push no more repos, make the pull
requests already open drafts naming the repo, add a `parked` entry, and
list the move under "Needs you". A move with no pull request at all is
dropped from the state once the checkouts are back.

#### The Node set

The `node` set has no npm members, so `tim deps drift` never lists it.
Read it on its own, before any other set, because a security release must
not wait behind another move:

```bash
tim deps node status --fetch --json
```

Keep `result.target`, `result.security`, `result.olderLines`,
`result.major`, `result.policy` and `result.repos`. Each repo row has
`read`, `node`, `tag`, `npm`, `consistent`, `behind`, `jump` (`major`,
`minor`, `patch`, `image` or `npm`), `policy` and `to` (the `tag`,
`node` and `npm` to move it to, null when it is up to date), and a row
with `jump: major` has `changelogs`. tim never moves a repo down: a repo
on the target, or on a newer Node or image than it (one a security move
already took inside the cooldown), is behind only with `jump: npm`, and
its `to` keeps its own Node and tag. Its `to.npm` is the higher of
`result.target.npm` and the npm its own Node bundles, so it is never
below the npm the rest of the move takes. A repo with no image tag gets
the newest tag that carries its Node, and `to.tag` is null when no base
image carries it yet. Every repo moves to its own `to`, never straight
to `result.target`.

The command exits 1 when `result.unmanaged` lists a pin: a Dockerfile
`ARG` ending in `NODE_VERSION` or `_PARENT_VERSION`, or a `FROM` line on a
Node image with its tag written out. The envelope is still `ok: true`, so
read the rest as usual. Move that repo like any other: `tim deps node
move` moves its other pins, leaves each such pin as it was and lists it
in `result.left`. List each pin under "Needs you", with its repo, file
and line: a person derives it from `ARG PARENT_VERSION` or teaches tim to
move it.

A row whose `upstream` is set (today `trade-imports-plants-prototype`,
from `trade-imports-plants-frontend`) takes its pins from that repo when it
next syncs. Leave it out of every move below: no branch, no pull request.
While it is `behind`, one digest line under "Waiting" names it, its Node
and its upstream. Once its upstream has merged the move, a sync takes it.

There are four kinds of Node move. Each has its own branch name, so no two
moves share a branch:

| Kind | Repos | Target | Policy | Branch |
|---|---|---|---|---|
| `line` | every row `behind` with a `jump` other than `major`, tim included when behind | each row's `to` (`result.target`, or its own Node for `jump: npm`) | `ci-is-enough` | `chore/EUDPA-802-node-<node>-image-<image>` of `result.target`, or `chore/EUDPA-802-npm-<npm>`, with the highest `to.npm` of its rows, when every row in it is `jump: npm` |
| `older-line` | the rows on that `olderLines` entry's major whose `node` is below its target | `result.olderLines[].target` | `ci-is-enough` | `chore/EUDPA-802-node-<node>-image-<image>` (another Node, so another name) |
| `catch-up` | the rows with `jump: major` from one major | `result.target` | `changelog-driven` | `chore/EUDPA-802-node-<node>-image-<image>-from-node<fromMajor>` |
| `major` | every repo, tim included | `result.major` | `changelog-driven` | `chore/EUDPA-802-node-<node>-image-<image>-major` |

1. **A security release first, on every major.** The security moves are
   the `line` move when `result.target.skipsCooldown` is true, and each
   `older-line` move. Start each before any other set's move, even while
   one is open, `olderLines` in order after the `line` move.
   - `result.security.waitingForImage`, or an `olderLines` entry with a
     null `target`: no base image carries the release yet. No move. One
     digest line under "Waiting", naming the release, its major and the
     date it came out, or under "Needs you" once it has waited
     `flagAfterDays` days. Every run reads it again.
   - A Node move in the state on the same major whose `targets.node` (its
     target's Node, see "State across runs") is below the security
     target's Node is superseded: close each of its open pull
     requests with
     `gh pr close <number> --repo DEFRA/<repo> --delete-branch --comment "Superseded by the Node security move to <tag>."`,
     record `closed`, then start the security move. A `catch-up` move
     whose target is below `result.target` is superseded the same way,
     and started again at the new target with its evidence kept.
   - A security move never waits for a repo it could not read (step 3):
     it goes ahead in every repo it can read.
2. **The current line.** `result.target` null, or no repo `behind` with a
   `jump` other than `major`: no `line` move. Otherwise start one, moving
   each row to its `to.tag`, `to.node` and `to.npm`.
3. **A repo it could not read.** A row with `read: false` is a repo with
   no checkout or no pin at the ref. One digest line under "Needs you"
   naming the repo, every run until it reads again. A security move goes
   ahead without it (step 1). Any other Node move waits, as no move may
   leave a repo behind on its own.
4. **A repo a major behind.** Rows with `jump: major` from one major are a
   `catch-up` move to `result.target`, with the evidence step 5 gives,
   reading the row's `changelogs`. It never holds back the `line` move.
   Parked, it does not leave the repo unpatched: `result.olderLines`
   still gives its own major's security fixes, and step 1 moves them.
5. **The evidence for a `catch-up` or `major` move.** The changelogs are
   the row's `changelogs` for a `catch-up` move, and
   `result.major.changelogs` for a `major` move: every major after the old
   one up to the target, the odd major between two LTS lines included.
   Start a `major` move only when `result.major.installable` is true, no
   `parked` entry for it names that major with no newer patch or image
   since, and the `line` move has merged.
   - Read each changelog with
     `gh api repos/nodejs/node/contents/doc/changelogs/<changelog> --jq .content`,
     decoded from base64 into
     `workareas/nightly/<date>/cross-repo-sets/node-<changelog>`.
     Take every entry under "Semver-Major Commits" in that major's first
     release, and every deprecation that reached end of life.
   - Record one row per entry with `tim deps evidence add`, in
     `workareas/nightly/cross-repo-sets/<run-id>/evidence.json`. A row is
     `not-applicable` when `tim deps evidence count <repo> "<API>"` finds
     the removed or changed API in no repo of the move, and `applied` when
     the job made the rename the deprecation names (a mechanical change).
     Anything else is `needs-a-person`.
   - In each repo of the move whose `package.json` pins `@types/node`,
     move it to the newest release in the target major that
     `tim deps versions @types/node` lists as installable:
     `tim npm exec --repo <repo> -- install --save-exact --save-dev @types/node@<version>`.
     That is part of the move, and its row is `applied`.
   - `tim deps evidence check --file <file>` clean: carry on as for any
     move, and put `tim deps evidence render --file <file>` in every pull
     request body. Not clean: park it with `kind`, `recheck: true` and
     `since` (see "State across runs"), "changelog-driven: Node <major>,
     <n> evidence rows not clean". List it under "Waiting", and under
     "Needs you" once `since` is `result.policy.parkedMajorFlagAfterDays`
     days old. A parked move never stops step 1 or step 2.
6. **The state.** Add the move with its `kind`, `fromMajor`, `targets`
   and `security` (see "State across runs"), on the branch the table
   gives, such as `chore/EUDPA-802-node-26.15.1-image-3.2.13`.

Then move each repo as step 8 does, **tim first**, with these changes:

- Before tim moves to another Node, make tim's row's `to.node` the
  machine's Node, so tim and the session run on a Node tim's new
  `engines.node` accepts: `nvm install <node>`, then
  `nvm alias default <node>`. Skip this when tim is not in the move, or
  moves with `jump: npm`, which keeps its Node. Each later Bash
  call loads the profile, so it starts on that Node; check with
  `node --version`. If either fails, the move is `stopped` for every repo,
  with the message, and listed under "Needs you".
- Sub-step 2 is:

  ```bash
  tim deps node move --repo <repo> --to <tag> --npm <npm> --json
  ```

  with `<tag>` and `<npm>` from the repo row's `to`. When `to.tag` is
  null (a repo with no image tag, on a Node no base image carries), leave
  `--to` out: `tim deps node move --repo <repo> --npm <npm> --json` keeps
  the repo's Node and moves only npm. `result.changed` lists every line it moved. Then regenerate the
  lockfile, in the repo, under the npm `packageManager` now names (not
  the one the Node bundles), changing only the lockfile:

  ```bash
  tim npm exec --repo <repo> -- exec --yes --package npm@<npm> -- npm install --package-lock-only
  ```

  `tim npm exec` runs npm, and the npm it starts, in the repo. Never a
  full `npm install` here: on macOS it can drop the platform fields of an
  optional entry such as a bundled `fsevents`, and `npm ci` on Linux then
  fails. Then install from the new lockfile, for sub-step 4's checks:

  ```bash
  tim npm exec --repo <repo> -- ci
  ```

  For tim, which names no npm, run `npm --prefix tim install`. A refused
  move (a pin in a form it cannot move) makes the repo `stopped`, with the
  message.
- Sub-step 3 is not needed: `tim deps node move` moves every pin, the
  Markdown lines naming the old version included. Note each `file:line` it
  moved in the repo's `pins`. Only the moved files and `package-lock.json`
  may change.
- Sub-step 4 runs the same checks. The Docker image is checked by CI's
  "Test Docker Image Build", not locally: a nightly run starts no Docker.
- Sub-step 5 stages every file `result.changed` names, and
  `package-lock.json`. The commit message is
  `chore(EUDPA-802): move Node to <node> on base image <tag>`, from the
  repo row's `to`. For a repo with `jump: npm` it is
  `chore(EUDPA-802): move npm to <npm> on Node <node>`.
- The pull request title is the commit message. Its body names the Node,
  image and npm moves, or the npm move alone for a repo with `jump: npm`,
  and, when `security` is set, its reason, such as
  "nodejs.org marks 26.15.0 as a security release, so it skips the
  cooldown".

### 9. Watch this move's pull requests

While the window is open, sort each pull request as its wait ends (step
5.2), and fix a red one (step 6). When every one is green at once, set
`allPassed` and merge (step 7).

The run ends when nothing is left to start and every wait and fixer has
ended, or when the window closes and every wait and move already running
has ended.

### 10. Put the checkouts back

For each checkout this run or a fixer switched, switch it back to the
branch it was on before, once its tree is clean. Fixers return that branch
as `originalBranch`.

Then tidy the local run branches: this run's, and those of every move
step 4 found merged or closed. List the remote branch with
`git -C repos/<repo> ls-remote --heads origin <branch>`, and the commits
the local branch holds beyond `main` with
`git -C repos/<repo> log --format=%B origin/main..<branch>` (`git` for the
workspace). Take the first row that matches:

| What you see | What to do |
|---|---|
| The pull request is open | Leave the branch: its remote is in use |
| The pull request is merged or closed, and the remote branch is gone | Delete it with `git -C repos/<repo> branch -D <branch>`. The merge was a squash, so `-d` refuses it |
| No commits beyond `main`: the move stopped before step 8.5 committed | Delete it, as above |
| No remote branch, and every commit beyond `main` carries this session's commit attribution lines | Delete it, as above |
| Anything else | Someone's work: leave it, set `localBranch` true and name it in the digest |

After the workspace checkout is back, put tim's installed packages back in
step with its `package.json`, because every later job runs this clone's
tim. `npm ci` needs the shell inside `tim`, so run each as its own call:
`cd tim`, then `npm ci`, then `cd ..`.

Write `state.json` one last time.

### 11. Write the digest section

Add the section to `workareas/nightly/<date>/digest.md` as
[`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Writing to the digest"
says: the Read tool, then the Edit tool, or the Write tool when the file
does not exist, in the main session. Head the section with the job's name
and the weekday and time the run started, as "The digest" in `nightly.md`
says:

```markdown
## cross-repo-sets, Wednesday 22:23

- Move started: playwright to 1.65.2 (@playwright/cli to 0.1.25) on chore/EUDPA-802-playwright-1.65.2-cli-0.1.25, in tim, animals-frontend, ins-frontend, ins-tests and plants-frontend. Pull requests: <links>.
- trade-imports-ins-tests #190: playwright 1.65.2, red "E2E Tests": partners rebased, rerun green. <link>
- trade-imports-plants-frontend #612: playwright 1.65.2, red "Run Pull Request Checks", fixed (2 of 3 cycles), waiting. <link>
- playwright 1.65.2: every pull request green, merged in all five, the last deployed to dev 01:40. <links>
- Parked: @playwright/test 2.0.0, a new major. Needs a person.
```

One line per pull request the run touched or opened, with its repo,
number, set, version, outcome and link. Add one for each move started,
merged, parked, cut short or waiting on a hold, and one if the run stopped
early because the window closed or had too little margin, the kill switch
or a failed Publish run.

Leave the other jobs' sections as they are. The digest job writes the
summary at the top.

## What this job never does

Everything `nightly.md` bans, and also:

- merge one repo of a move before `allPassed` is true, or start a move's
  merges without the margin for every repo in it that deploys
- merge without reading `gh pr checks` straight before it
- move a set member in one repo alone, or two sets in one move
- move a member to a new major, or a 0.x member to a new minor (a Node
  major goes through step 8 "The Node set", with its evidence)
- let tim's Playwright fall behind a repo's
- update a visual snapshot or baseline
- run `npm test` in `trade-imports-ins-tests`, or start the Docker stack
- run `tim deps hold` for a set member
- move govuk-frontend or anything in `trade-imports-plants-prototype`
- move a Node major without its evidence, or let a parked Node major hold
  back a move or a security release on the current line
- push a fourth time to one pull request, across all runs
- take a pull request out of draft
- treat a pull request as its own by its author
- start anything new once the window has closed
- send a push notification (the digest job sends the only one)
- run a command `nightly-deps-fix` "Commands the hooks refuse" lists, or
  write a script to get round one
