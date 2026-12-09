---
name: nightly-cross-repo-sets
description: 'The nightly cross-repo-sets job: inside the out-of-hours window tim nightly window gives, taking turns with deps-fix and changelog-driven, it moves each cross-repo set other than govuk-frontend (today Playwright: playwright, playwright-core and @playwright/*) to its newest installable release in every repo that is behind, tim included, on one branch name, with the version pins outside package.json (a Docker image tag, a script default) moved too. It brings its own open pull requests up to date with main, fixes red ones with mechanical changes only, and merges a move only once every pull request in it is green at once and the window has room for them all: every repo in the same window, or none. It keeps its state across runs in workareas/nightly/cross-repo-sets/state.json and appends a "## cross-repo-sets" section to the window''s digest. Triggers: "[nightly:cross-repo-sets]", "run the nightly cross-repo-sets job". NOT for govuk-frontend (the changelog-driven job), NOT for the Node set (a person, for now), NOT for a set inside one repo such as eslint or vitest (deps-fix or changelog-driven), NOT for writing the digest (nightly-digest) and NOT for changing what a nightly job may do (edit .claude/rules/nightly.md).'
---

Some packages must be on one version in every repo. A Playwright trace
opens only in the Playwright that recorded it, and the frontends record
traces that the tests repo and tim read. So each repo's generated
Dependabot config ignores every version update of a cross-repo set
member, and this job moves the set instead: one version, one branch name,
every repo behind, merged together.

It runs under [`.claude/rules/nightly.md`](../../rules/nightly.md). That
file says what a job may and may never do, how a nightly pull request is
marked, what a mechanical change is, when to stop, and the merge policy,
including "A cross-repo set moves together" and "One merge at a time in a
repo that deploys". This skill applies those sections. Where a step names
a section, follow it as written.

## Path conventions

Every path here is relative to the workspace root. Run Bash from there.

**Bash call hygiene**: one command per Bash call. Full rule table:
[`docs/agent-skills.md`](../../../docs/agent-skills.md) → "Bash call hygiene".
The waits are the one exception: they use the loops in
[`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Waiting".

`<date>` is `result.digestDate` from `tim nightly window --json`, read when
the run starts (step 1). Write logs and anything you need only in this run
under `workareas/nightly/<date>/cross-repo-sets/`. What must last from one
run to the next lives in `workareas/nightly/cross-repo-sets/state.json`.
Never write either into a repo.

## When to use

| Trigger | What to do |
|---|---|
| A cron prompt starting `[nightly:cross-repo-sets]` | Steps 1 to 10, unattended. Ask nothing |
| "run the nightly cross-repo-sets job" in an attended session | Steps 1 to 10, but stop before step 7 and before each merge, and ask. The window does not apply: a person is there |

## What this job owns

The sets whose `scope` is `cross-repo` in `config/dependency-sets.json`:

| Set | Owner |
|---|---|
| `playwright` (`playwright`, `playwright-core`, `@playwright/*`) | This job, in every repo `tim deps drift` lists as behind, and tim in the workspace |
| `govuk-frontend` | The changelog-driven job |
| `node` (no npm members: `.nvmrc`, `engines.node`, the Dockerfile `PARENT_VERSION` and `setup-node`) | A person, for now: this job has no procedure for its four pins. One digest line when `.nvmrc` on a repo's `main` is behind the others |
| A set member a hold covers (`held` in the drift) | Nobody: the set waits on its hold. One digest line |
| Anything in `trade-imports-plants-prototype` | Nobody: it takes every dependency through `sync:upstream` |

The `playwright` set is `ci-is-enough`. A move inside one major merges on
green CI. A move to a new major, or a 0.x minor of a member, is
`changelog-driven` (`tim deps policy` says which): this job parks it, and
the digest lists it for a person.

## The queue

The queue is this job's open pull requests from earlier runs, then a new
move for each set that is behind and ready. One move at a time: step 7
switches every checkout of the move's repos. There is no limit on how many
moves it makes in a window.

A move is the exception to taking turns (see "The window" in `nightly.md`):
once every pull request in it is green, it merges them all in one run.

## The window and the kill switch

Before each merge, each push, each new move and each repo of a move, read
the window and the kill switch:

```bash
tim nightly window --json
```

```bash
tim nightly stopped --json
```

| What you read | What to do |
|---|---|
| `result.stopped` is true | Finish any wait in progress, start nothing new and go to step 9 |
| `result.open` is false | The same: the window has closed |
| Otherwise | Carry on |

Before the first merge of a move, read the window with the margin for
every repo in it that deploys (see step 6). Before each later merge in a
repo that deploys, read it with `--margin 80`.

A wait already running when the window closes is finished, not cut short,
and so is a move step 7 has started. What the run did not reach waits for
the next window.

### The other nightly jobs

The jobs share this session, and a prompt that fires while another job
runs waits and starts when that job ends. deps-fix fires every hour,
changelog-driven a few minutes after it, and this job a few minutes after
that, as `config/nightly-jobs.json` sets. A firing outside the window finds
it closed and ends. Each run takes up what the last one left, from GitHub
and the state file.

The other jobs never move a cross-repo set member other than
govuk-frontend, and never touch this job's pull requests. "One merge at a
time in a repo that deploys" holds across jobs, so before each merge in a
repo that deploys, do the cross-job check that section gives, whichever
job made the last merge. That check also finds a failed Publish run or a
missing deployment from an earlier run in the same window, and then this
run merges nothing in the repos that deploy until the window closes.

## Before you switch a checkout's branch

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Before you switch a
checkout's branch" for every branch switch: each `repos/<repo>`, and the
workspace checkout for tim. Note the branch each checkout was on the first
time this run touches it, so step 9 can put it back.

## Raising a pull request

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Raising a pull
request", with these changes:

- The body's first line is exactly:

  ```text
  Raised by the nightly cross-repo-sets job.
  ```

  Then what moves (each member, from and to), the pins outside
  `package.json` it moved, why the set moves together, the local checks
  and their results, and the move's pull requests in the other repos, as
  links. End with the attribution lines.
- Write the body to
  `workareas/nightly/cross-repo-sets/<run-id>/<repo>/pr-body.md`. The run
  id is the branch without `chore/`.
- The title is `chore(EUDPA-802): move <set> to <version>`.

After every repo of the move has its pull request, edit each body once
with `gh pr edit --body-file`, so each lists all the others.

## Waiting

Use the wait loops in [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md)
"Waiting", deadlines included: new checks after a push or
`gh pr update-branch`, the Publish run, the dev deployment and the
20-minute settle. Run each with `run_in_background`, or the Monitor tool,
and do other work while it runs. When there is none, wait in the
foreground, as "The window" in `nightly.md` says, so the session never
goes idle in the middle of a run.

To tell whether a pull request is behind `main`, count the commits `main`
has that its head does not; never go by `mergeStateStatus`:

```bash
gh api repos/DEFRA/<repo>/compare/<headRefOid>...main --jq .ahead_by
```

## State across runs

`workareas/nightly/cross-repo-sets/state.json` holds what one run hands
the next. Read it with the Read tool and write it with the Write tool after
every change. Create it as `{"runs": {}, "parked": []}` when it does not
exist.

```json
{
  "runs": {
    "EUDPA-802-playwright-1.65.2": {
      "set": "playwright",
      "branch": "chore/EUDPA-802-playwright-1.65.2",
      "opened": "2026-12-09",
      "members": {
        "@playwright/test": "1.65.2",
        "playwright": "1.65.2",
        "@playwright/cli": "0.1.25"
      },
      "allPassed": false,
      "repos": {
        "trade-imports-workspace": {
          "moves": ["@playwright/test 1.65.0 to 1.65.2", "playwright 1.65.0 to 1.65.2"],
          "pr": 421,
          "pushes": 1,
          "outcome": "open",
          "reason": ""
        }
      }
    }
  },
  "parked": [
    {
      "set": "playwright",
      "members": { "@playwright/test": "2.0.0" },
      "reason": "changelog-driven: a new major",
      "date": "2026-12-15"
    }
  ]
}
```

- `trade-imports-workspace` stands for tim: its pull request is in
  `DEFRA/trade-imports-workspace`.
- `pushes` counts push-and-watch cycles across runs. The first push
  counts as one. A `gh pr update-branch` does not count.
- A repo's `outcome` is `open`, `merged`, `draft`, `stopped` (no pull
  request: the local build was red, or the move was not ready) or `closed`
  (a person closed its pull request).
- `allPassed` turns true when every repo in the run has a ready, green pull
  request at once. It stays true if the window closes part-way through the
  run's merges, so the next window merges the rest first.
- `parked` lists moves that need a person. Step 7 does not start a parked
  move again until a newer target appears or a person removes the entry.

A run stays in the state while any repo is `open` or `draft`. Drop it once
every repo is `merged` or `closed`, or every one is `stopped`.

## Steps

### 1. First steps

Do "First, every run" in `nightly.md`: the window, then the kill switch,
then read `nightly.md` and this skill. In an unattended run, if the window
is closed, end the run and write nothing. If the kill switch is on, write
the one digest line under this run's `## cross-repo-sets` heading (step 10)
and end the run.

### 2. List the repos and how each merges

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 2: which repos
deploy, in which `environments/dev/` folder, and which skip the 20-minute
settle. The workspace and `trade-imports-ins-tests` do not deploy.

### 3. Read the holds and the state

```bash
tim deps holds --json
```

Then read `workareas/nightly/cross-repo-sets/state.json`.

### 4. Find this job's open pull requests

For every repo in the state whose outcome is `open` or `draft`:

```bash
gh pr view <pr> --repo DEFRA/<repo> --json state,isDraft,headRefOid,mergeable
```

| What you see | What to do |
|---|---|
| `MERGED` | Record `merged` |
| `CLOSED` | A person refused it. Record `closed`. If any repo of the run is still open, make each a draft with the reason "a person closed <repo>'s pull request", and add a `parked` entry for the move |
| Open and a draft | A person decides it. Record `draft`, one digest line with the reason its description gives |
| Open, not a draft, recorded `draft` | A person took it out of draft. Record `open` |

Then, for each repo plus `trade-imports-workspace`, list the open pull
requests with the `nightly` label, and keep only those whose body's first
line is exactly `Raised by the nightly cross-repo-sets job.`:

```bash
gh pr list --repo DEFRA/<repo> --state open --label nightly --json number,title,url,isDraft,headRefName,body
```

One with no run in the state cannot be checked: make it a draft with the
reason "state lost", one digest line. Never go by the author: this session
signs in to GitHub as a person.

### 5. Bring each open pull request up to date, and sort it

For each `open` pull request, earliest run first:

1. **Update it** if it is behind `main` (see "Waiting"): note its
   `headRefOid`, then

   ```bash
   gh pr update-branch <number> --repo DEFRA/<repo>
   ```

   and start the "New checks" wait. If the head has not moved by that
   wait's first deadline, the pull request is `waiting` in this run.
2. **Sort it** once its checks have concluded:

   ```bash
   gh pr checks <number> --repo DEFRA/<repo> --json name,bucket,link
   ```

   | What you see | What to do |
   |---|---|
   | `mergeable` is `CONFLICTING` | Merge `main` into the branch in the checkout, keeping `main`'s side of every line the branch did not move and regenerating the lockfile, as "A mechanical change" in `nightly.md` allows; then push (it counts as a cycle). Any other conflict: make it a draft |
   | A check `fail` or `cancel` | Red: step 5.3 |
   | Checks still pending at the wait's deadline | `waiting` |
   | At least one check listed, every check `pass` or `skipping`, "E2E Tests" among them in a repo that has it | Green |

3. **Fix a red one** in its checkout, while the window is open. Read the
   log from each failing check's link as
   [`nightly-changelog-driven`](../nightly-changelog-driven/SKILL.md) step
   6 does, to `workareas/nightly/<date>/cross-repo-sets/<repo>-<number>-ci.log`.
   A fix is a mechanical change only. Before each push, add one to the
   repo's `pushes`; when it would be the fourth, make it a draft instead.
   A failing visual comparison is an assertion: never update a snapshot or
   baseline, make it a draft naming the spec. Stop and make it a draft
   when anything on "When to stop" in `nightly.md` holds.

**Make it a draft**: write the reason into the body under "Why this is a
draft", update it with `gh pr edit`, then
`gh pr ready <number> --repo DEFRA/<repo> --undo`. Record `draft`. A draft
is a person's from now on: never take one out of draft.

A run whose repos are all green at once gets `allPassed: true`. A run with
any repo `draft`, `stopped` or `closed` before `allPassed` turns every
other pull request in the run into a draft, with a reason naming that
repo, so no later run works them again.

### 6. Merge a run whose pull requests are all green

Only a run with `allPassed` true, under "A cross-repo set moves together"
in `nightly.md`:

1. Count the run's repos that deploy and have not merged. Before the first
   merge, read the window with room for them all:

   ```bash
   tim nightly window --margin <80 times that count> --json
   ```

   If `result.hasMargin` is false, merge none of them in this run, and say
   so in the digest. A run part-way through its merges skips this check.
2. Merge the repos that do not deploy first (the workspace, then
   `trade-imports-ins-tests`), then the ones that deploy, one at a time.
   For each, straight before its merge:
   1. Check it is still up to date. If `main` moved, do step 5 again for
      it; a red result stops the rest of the run's merges.
   2. Read the window and the kill switch, with `--margin 80` in a repo
      that deploys.
   3. Follow [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 6,
      sub-steps 2 and 3: the cross-job check, `gh pr checks` straight
      before the merge, `gh pr merge <number> --repo DEFRA/<repo> --squash --delete-branch`,
      the empty-commit rule, and the waits after a merge in a repo that
      deploys.
   4. Record `merged`.
3. Do not hand the turn to another job until the last has merged, or the
   run is cut short. When it is cut short, the merged repos stay merged and
   the digest says under "Needs you" which repos are on which version.

### 7. Start a new move

Only while the window is open, and only when no run in the state is `open`
or `draft` for the same set. Read the drift:

```bash
tim deps drift --fetch --json
```

Take `result.setsBehind`, leaving out `govuk-frontend` and any repo named
`trade-imports-plants-prototype`. Each entry has the set and its `behind`
list: `repo` (`tim` is the workspace), `package`, `current`, `proposed` and
`held`.

1. **Held.** If any member of the set is `held`, the set waits on the hold.
   One digest line; no move.
2. **Targets.** For each member package, read what can be installed:

   ```bash
   tim deps versions <package> --installable --json
   ```

   The target is the newest installable release, newer than every repo's
   current version, in the same major (the same minor for a 0.x version).
   Members that share a version line (`playwright`, `playwright-core` and
   `@playwright/test`) all take the newest version installable for every
   one of them. A member with no such release keeps its version in this
   move. A newer major, or 0.x minor, is never the target: if one is
   installable, add a `parked` entry ("changelog-driven: a new major") once,
   and say so in the digest.
3. **Policy.** For each member and repo:

   ```bash
   tim deps policy <package> --from <current> --to <target> --repo <repo> --json
   ```

   Anything but `ci-is-enough` parks the move.
4. **Parked.** A move that matches a `parked` entry waits for a person.

The branch is `chore/EUDPA-802-<set>-<version>`, where `<version>` is the
target of the set's main member (`@playwright/test` for `playwright`), and
the run id is the branch without `chore/`. Add the run to the state now.

Then move each repo in the move, **tim first**, because tim's own tests
check that tim's Playwright is at least as new as every cloned repo's. Read
the window and the kill switch before each repo.

1. **Check out.** Do "Before you switch a checkout's branch". Then, for a
   repo:

   ```bash
   git -C repos/<repo> fetch origin main
   ```

   ```bash
   git -C repos/<repo> checkout -b <branch> origin/main
   ```

   For tim, the same on the workspace checkout, with `git` in place of
   `git -C repos/<repo>`.

2. **Move the members** this repo declares, each at its target, in one
   install:

   ```bash
   npm --prefix repos/<repo> install <package>@<target> <package>@<target> --save-exact
   ```

   For tim, `npm --prefix tim install ... --save-exact`. A peer
   dependency clash makes npm refuse: that is the set not being ready.
   Never retry with `--force` or `--legacy-peer-deps`: the repo is
   `stopped`, "a member of a coupled set is not ready" (see "When to
   stop"), and so is the move.

   Check the diff names only those packages:

   ```bash
   git -C repos/<repo> diff --stat
   ```

   Only `package.json` and `package-lock.json` may change, and in
   `package.json` only the lines of the members moved.

3. **Move the pins outside `package.json`.** Search the repo for each old
   version of a member, outside the lockfile:

   ```bash
   git -C repos/<repo> grep -n -F "<old version>" -- ':!package-lock.json' ':!package.json' ':!CHANGELOG.md'
   ```

   A line that names that member, or its image, such as
   `FROM mcr.microsoft.com/playwright:v1.65.0-jammy` or a script default
   `PLAYWRIGHT_IMAGE="${PLAYWRIGHT_IMAGE:-mcr.microsoft.com/playwright:v1.65.0-jammy}"`,
   moves to the target. Check a Docker image is published first:

   ```bash
   docker manifest inspect mcr.microsoft.com/playwright:v<target>-<suffix>
   ```

   If it is not, the move is not ready: the repo is `stopped`. A line that
   only happens to hold the same digits, or names another package, stays.
   A CI workflow that reads the version from `package.json` needs nothing.

4. **Check it locally.** Write each command's output to
   `workareas/nightly/<date>/cross-repo-sets/<repo>-<step>.log`:

   | Repo | Checks |
   |---|---|
   | tim | `cd tim`, `npm ci`, `cd ..` (each its own call), then `npm --prefix tim test` and `npm --prefix tim run lint` |
   | `trade-imports-ins-tests` | `npm --prefix repos/<repo> run lint`, `npm --prefix repos/<repo> run format:check`, and `npm --prefix repos/<repo> exec -- playwright test --list`, which loads every spec without running one. Never `npm test` here: it runs the suite against a stack |
   | Any other repo | `npm --prefix repos/<repo> test`, `npm --prefix repos/<repo> run lint`, `npm --prefix repos/<repo> run format:check --if-present` |

   A red check you cannot fix mechanically makes the repo `stopped`: put
   the checkout back clean with `git -C repos/<repo> checkout -- .`, keep
   the log, and list it under "Needs you".

5. **Commit and push.** One commit:

   ```bash
   git -C repos/<repo> commit -am "chore(EUDPA-802): move <set> to <version>" -m "<trailers>"
   ```

   with the attribution trailers the session gives. Add one to `pushes`,
   then push:

   ```bash
   git -C repos/<repo> push -u origin <branch>
   ```

   The pre-push Sonar gate may refuse the push: the repo is `stopped`,
   with the log.

6. **Raise the pull request** (see "Raising a pull request"), record its
   number, and start its "New checks" wait.

A repo `stopped` before the others have pushed stops the move: push no
more repos, make the pull requests already open drafts naming the repo,
and list the move under "Needs you". A move with no pull request at all is
dropped from the state once the checkouts are back.

Every repo of a move runs E2E against the others' branch images, because
they share the branch name: that is the cross-repo branch pickup CLAUDE.md
rule 2 describes, and it is what proves the set works together.

### 8. Watch this run's pull requests

While the window is open, sort each pull request as its wait ends (step
5.2). Fix a red one (step 5.3). When every one is green at once, set
`allPassed` and merge (step 6).

The run ends when nothing is left to start and every wait has ended, or
when the window closes and every wait and move already running has ended.

### 9. Put the checkouts back

For each checkout this run switched, switch it back to the branch it was on
before, once its tree is clean. A run branch that exists locally with no
remote branch, and every commit on it carries this job's trailers, is
deleted with `git -C repos/<repo> branch -D <branch>` (`git branch -D` for
the workspace); otherwise leave it and name it in the digest. Write
`state.json` one last time.

### 10. Write the digest section

Append to `workareas/nightly/<date>/digest.md`, creating the folder and
file if they do not exist. Head the section with the job's name and the
weekday and time the run started, as "The digest" in `nightly.md` says:

```markdown
## cross-repo-sets, Wednesday 22:23

- Move started: playwright to 1.65.2 (@playwright/cli to 0.1.25) on chore/EUDPA-802-playwright-1.65.2, in tim, animals-frontend, ins-frontend, ins-tests and plants-frontend. Pull requests: <links>.
- trade-imports-ins-tests #190: playwright 1.65.2, red: "E2E Tests", fixed (2 of 3 cycles), waiting. <link>
- playwright 1.65.2: every pull request green, merged in all five, the last deployed to dev 01:40. <links>
- Parked: @playwright/test 2.0.0, a new major. Needs a person.
- Node: .nvmrc is 26.13.1 in 9 repos and 26.12.0 in 2. Left for a person.
```

One line per pull request the run touched or opened, with its repo,
number, set, version, outcome and link, and one for each move started,
merged, parked, cut short or waiting on a hold.

Leave the other jobs' sections as they are.

## What this job never does

Everything `nightly.md` bans, and also:

- merge one repo of a move before `allPassed` is true, or start a move's
  merges without the margin for every repo in it that deploys
- move a set member in one repo alone, or two sets in one move
- move a member to a new major, or a 0.x member to a new minor
- update a visual snapshot or baseline
- run `npm test` in `trade-imports-ins-tests`, or start the Docker stack
- move govuk-frontend, the Node set or anything in
  `trade-imports-plants-prototype`
- push a fourth time to one pull request, across all runs
- take a pull request out of draft
- treat a pull request as its own by its author
- start anything new once the window has closed
- send a push notification (the digest job sends the only one)
