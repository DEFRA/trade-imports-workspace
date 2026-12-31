---
name: nightly-changelog-driven
description: 'The nightly changelog-driven job: inside the out-of-hours window tim nightly window gives, taking turns with deps-fix, it brings its own open pull requests up to date with main, checks their evidence again, fixes red ones with mechanical changes only and merges the clean, green ones (one at a time across jobs in the repos that deploy, there only while the window has 80 minutes left), then starts changelog-driven upgrades one after another until none is left or the window closes, each on one branch name in every repo it is behind in: govuk-frontend up one version, an npm major (a whole repo-scoped set when the package is in one), a Maven major in the Java services, or a GitHub Actions major from its release notes, with an evidence row for every changelog item, and retries a parked upgrade by itself once an installable release of the package that blocked it accepts the target. It drives the unattended modes of govuk-upgrade and npm-upgrade and its own Maven procedure, marks each pull request as a nightly one, keeps its state across runs in workareas/nightly/changelog-driven/state.json, and appends a "## changelog-driven" section to the window''s digest. Triggers: "[nightly:changelog-driven]", "run the nightly changelog-driven job". NOT for minors and patches (nightly-deps-fix), NOT for a set that spans repos other than govuk-frontend, such as Playwright or Node (the cross-repo-sets job), NOT for a held package or for re-checking a hold (nightly-deps-fix), NOT for writing the digest (nightly-digest) and NOT for changing what a nightly job may do (edit .claude/rules/nightly.md).'
---

govuk-frontend at any version, and every major, 0.x minor and prerelease
of any package, is `changelog-driven`: green CI is needed but not enough,
and every changelog item between the old version and the new one needs a
clean evidence row. A major of a transitive npm dependency, one no
`package.json` in the repo names, is the exception when every parent's
declared range already accepts it: that is `ci-is-enough`, and deps-fix
takes it. This job does that work out of hours, one upgrade
after another, so a person only sees the rows that need them.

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
| a GitHub Actions major | "A GitHub Actions major" below |

## Path conventions

Every path here is relative to the workspace root. Run Bash from there.

**Bash call hygiene**: one command per Bash call. Full rule table:
[`docs/agent-skills.md`](../../../docs/agent-skills.md) → "Bash call hygiene".
The waits are the one exception: they use the loops in
[`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Waiting". The hooks
refuse some commands outright: use the forms in `nightly-deps-fix`
"Commands the hooks refuse", in this run and in every worker.

`<date>` is `result.digestDate` from `tim nightly window --json`, read when
the run starts (step 1), as "The digest" in `nightly.md` says.
`workareas/nightly/<date>/` is the window's folder. Write logs and
anything you need only in this run under
`workareas/nightly/<date>/changelog-driven/`. What must last from one run
to the next lives under `workareas/nightly/changelog-driven/` (see "State
across runs"). Never write either into a repo.

## When to use

| Trigger | What to do |
|---|---|
| A cron prompt starting `[nightly:changelog-driven]` | Steps 1 to 12, unattended. Ask nothing |
| "run the nightly changelog-driven job" in an attended session | Steps 1 to 12, but stop before each merge and before step 9, and ask. The window does not apply: a person is there |

## What this job owns

`tim deps policy` decides. A package is this job's when the policy for its
jump to the target is `changelog-driven` and nothing below gives it to
someone else:

| Package | Owner |
|---|---|
| govuk-frontend, at any version, Dependabot's security updates included | This job, every repo behind on it, on one branch name |
| A major of a transitive npm dependency that every parent's declared range already accepts (`ci-is-enough`) | deps-fix |
| An npm major, 0.x minor or prerelease, on its own or inside a Dependabot group | This job, repo by repo. When the package is in a `scope: "repo"` set in `config/dependency-sets.json` (eslint, vitest), the whole set moves together |
| A Maven major, 0.x minor, prerelease or release-train step in a Java service, on its own, inside a Dependabot group, or one Dependabot cannot see | This job, repo by repo. The Java services are the repos `tim deps drift --maven` reads: `maven.repos` in `config/dependency-sets.json` |
| A version a hold covers (`held`) | Nobody: it waits on its hold. deps-fix re-checks holds |
| A member of a `cross-repo` set other than govuk-frontend | The cross-repo-sets job: Playwright, and the Node set (Node, its base image and the npm `packageManager` names), a Node major included |
| Anything in `trade-imports-plants-prototype` | Nobody: it takes every dependency through `sync:upstream` |
| A GitHub Actions major, on its own or inside a Dependabot group | This job, repo by repo, from the action's release notes, as "A GitHub Actions major" says |
| A Maven artifact renamed upstream, such as `bcprov-jdk15on` to `bcprov-jdk18on` | A person: no version check sees it. One digest line, once |

## The queue

`nightly.md` says a job works its queue until the queue is empty or the
window closes. For this job the queue is first its own open pull requests
from earlier runs, then new upgrades, one after another, until step 8
finds no candidate left. Work it in the order of the steps. There is no
limit on how many upgrades it starts or how many pull requests it merges.

Run one upgrade at a time: step 9 switches the checkouts of the run's
repos, so start the next only once every repo of the last one has pushed,
parked or stopped and its checkouts are clean. Its pull requests' checks
run in the background meanwhile.

The jobs take turns, as "The window" in `nightly.md` says. When the only
work left is merges in the repos that deploy (no upgrade to start, nothing
to fix and nothing to merge in a repo that does not deploy), make one,
finish its waits and end the run: write every other green pull request in
a repo that deploys as `waiting`. The next firing takes them up. A
govuk-frontend run is the exception: merge every repo of it in this run,
as step 7 says.

## The window and the kill switch

Before each merge, each push of a fix (step 6) or a conflict merge (step
5), each new upgrade (steps 8 and 9) and each new Maven worker, read the
window and the kill switch:

```bash
tim nightly window --json
```

```bash
tim nightly stopped --json
```

Before a merge in a repo that deploys, read the window with the margin
"The window" in `nightly.md` gives instead:

```bash
tim nightly window --margin 80 --json
```

| What you read | What to do |
|---|---|
| `result.stopped` is true | Finish any wait in progress, start nothing new and go to step 11 |
| `result.open` is false | The same: the window has closed |
| `result.hasMargin` is false, before a merge in a repo that deploys | Merge nothing more in the repos that deploy in this run. Carry on with everything else until the window closes |
| Otherwise | Carry on |

A wait already running when the window closes is finished, not cut short,
and so is an upgrade step 9 has started (see step 9). What the run did not
reach waits for the next window.

### The other nightly jobs

The jobs share this session, and a prompt that fires while another job
runs waits and starts when that job ends. deps-fix fires every hour and
works the `ci-is-enough` pull requests. This job fires a few minutes after
it, as `config/nightly-jobs.json` sets, so it usually waits for deps-fix's
run to end, and the cross-repo-sets job fires a few minutes after this one.
A firing outside the window finds it closed and ends. Inside it, the three
take turns, so the window and the weekend are shared between them. The
digest job fires on weekday mornings, once the window has
closed. Each run takes up what the last one left, from GitHub and the
state file.

deps-fix leaves every pull request with a `changelog-driven` package to
this job, and never touches this job's own. "One merge at a time in a repo
that deploys" holds across jobs, so before each merge in a repo that
deploys, do the cross-job check that section gives, whichever job made the
last merge. That check also finds a failed Publish run or a missing
deployment from an earlier run in the same window, and then this run
merges nothing in the repos that deploy until the window closes.

## Before you switch a checkout's branch

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Before you switch a
checkout's branch" for every branch switch, in this run and in every
worker. Note the branch each checkout was on the first time this run
touches it, so step 11 can put it back. This job switches the workspace
checkout only for a GitHub Actions major in `trade-imports-workspace`,
whose workflows live there, with `git` in place of `git -C repos/<repo>`.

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
  Maven and GitHub Actions.

The title is `chore(EUDPA-802): upgrade <package or set> to <target>`.
Open it with `--draft` when the evidence is not clean.

## Waiting

Use the wait loops in [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md)
"Waiting", deadlines included: new checks after a push or
`gh pr update-branch`, the Publish run, the dev deployment and the
20-minute settle. Copy each loop as it is written there, inline and with
no `&&`, changing only its deadline for a foreground wait as that section
says, and never move one into a script. Run each with
`run_in_background`, or the Monitor tool, and do other work while it
runs. When there is none, wait in the foreground, as "The window" in
`nightly.md` says, so the session never goes idle in the middle of a run. A wait keeps its own deadline, even when
that passes the window's close.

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

## State across runs

`workareas/nightly/changelog-driven/state.json` holds what one run hands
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
    },
    {
      "package": "sass",
      "to": "2.0.0",
      "repos": ["trade-imports-animals-frontend"],
      "reason": "A coupled member is not ready: sass-loader 17.1.1 declares peer sass ^1.3.0",
      "group": "",
      "groupMembers": [],
      "clashesWith": "sass-loader 17.1.1",
      "blockedBy": {
        "package": "sass-loader",
        "dependency": "sass",
        "mustAccept": "2.0.0",
        "tried": []
      },
      "date": "2026-12-24"
    },
    {
      "package": "org.springframework.cloud:spring-cloud-dependencies",
      "to": "2026.x",
      "repos": ["trade-imports-animals-backend"],
      "reason": "needs Spring Boot 4, held (EUDPA-852)",
      "group": "",
      "groupMembers": [],
      "clashesWith": "org.springframework.boot:spring-boot-starter-parent",
      "waitsOn": {
        "hold": "org.springframework.boot:spring-boot-starter-parent",
        "ticket": "EUDPA-852"
      },
      "date": "2026-12-30"
    }
  ]
}
```

- `ecosystem` is `govuk`, `npm`, `maven` or `actions`. `scope` is `cross-repo` for
  govuk-frontend and `repo` for everything else. `packages` lists every
  package the run moves: one, the members of a repo-scoped set, or for
  Maven every coordinate that shares the version property it moves.
- The run id is the branch without `chore/`. The upgrade tools key their
  own state by it.
- `pushes` counts push-and-watch cycles across runs. The first push
  counts as one. A `gh pr update-branch` does not count.
- A repo's `outcome` is `open`, `merged`, `draft`, `parked` (no pull
  request: see step 9) or `closed` (a person closed its pull request).
- `group` is the Dependabot group pull request this repo's move came out
  of, if any. Once this repo's pull request merges, comment
  `@dependabot recreate` on it (step 7).
- `localBranch` is true when a worker left the run's branch in the
  checkout with no remote: step 11 deletes it.
- `allPassed`, for a `cross-repo` run, turns true when every repo in the
  run has a ready, clean, green pull request at once (step 7). It stays
  true if the window closes part-way through the run's merges, so the next
  window merges the rest first.
- `parked` lists upgrades with no open pull request that cannot go ahead
  yet. `to` is a version, or `<major>.x` for a whole major (a Maven
  target that needs a held Spring Boot). Step 8 does not pick a parked
  repo again until a target outside the entry appears, a person removes
  the entry, a change a person approved covers it (see "A change a
  person approved"), or its blocker clears (see "A parked upgrade whose
  blocker clears"). `group` and `groupMembers` name the Dependabot group
  the parked package blocks, if any: deps-fix holds it back so the group
  can move without it. Every entry has `package`, `to`, `reason` and
  `date`, the day it was parked as YYYY-MM-DD, under those names:
  `tim deps drift` refuses the state file when one is missing.
- `blockedBy` is set when what stops the upgrade is another package's
  declared range: `package` is the blocker, `dependency` the package whose
  range it declares (usually the parked package itself) and `mustAccept`
  the version that range must accept (the parked target). `tried` lists
  the blocker releases a retry has already been made with. An entry with
  `blockedBy` retries by itself and waits for no one.
- `waitsOn` is set when what stops the upgrade is a hold, such as a
  Maven target that needs a held Spring Boot: `hold` is the held package,
  as `tim deps holds --json` names it, and `ticket` the ticket the hold's
  reason names, such as `EUDPA-852`, or an empty string when it names
  none. An entry with `waitsOn` waits for its hold to be lifted, not for a
  person, and the digest lists it under "Waiting".
- An entry with neither `blockedBy` nor `waitsOn`, or with the reason
  "closed by a person", waits for a person.

**When a run is done.** A run stays in the state while any repo is `open`
or `draft`. A draft keeps only its own repo out of new runs for the
package, and only until a person acts on it (step 4). Drop the run once
every repo is `merged`, `closed` or `parked`.

## A change a person approved

"A change a person approved" in `nightly.md` lets a person approve, in
advance, one change that is not mechanical. The entries live in
`approvedChanges` in `config/dependency-sets.json`. Read the ones that
cover one upgrade in one repo with:

```bash
tim deps approvals <package> --to <target> --repo <repo> --json
```

`result.approvedChanges` lists them. An empty list means none: the usual
rules apply. Wherever this skill would park an upgrade, stop a fix or
make a pull request a draft because a change is not mechanical, check this
first. When an entry covers the package, the target and the repo, and the
change needed is the one its `change` describes:

- **Make the change**, exactly as `change` says and nothing more, in the
  same commit series and pull request as the upgrade. Anything beyond it
  is still not mechanical.
- **Check it is in place.** Count the entry's `inPlacePattern` in the repo:

  ```bash
  tim deps evidence count <repo> "<inPlacePattern>"
  ```

  It must be at least 1. At 0 the change is not in, and the usual rules
  apply.
- **Record an evidence row** for it, `applied`, as a person's acceptance
  with no pattern. The approver and date are the entry's `approvedBy` and
  `approvedOn`. The reason names the entry and the search that shows the
  change in place. For npm, the PACKAGE_PLANNER records it, as its
  "Unattended mode" says:

  ```bash
  tim npm packages add-evidence --run-id <run-id> --repo <repo> --package <package> --item "<the changelog item>" --outcome applied --accepted-by "<approvedBy>" --accepted-on <approvedOn> --reason "Approved change in config/dependency-sets.json approvedChanges (<package> <versions>): <change> In place when tim deps evidence count <repo> \"<inPlacePattern>\" finds at least 1."
  ```

  For Maven, the same row through `tim deps evidence add`. For
  govuk-frontend, through `tim govuk add-evidence`.

The target is still the one step 8 works out: the newest installable
release in the next major. An entry applies only when its `versions`
range covers that target. When it does not, the entry does not apply.

A parked entry in `state.json` whose package, target and repos an
approved change now covers is unparked in step 8, and the upgrade taken
as a new candidate. The new run has the parked run's branch, so its run
id too, and each covered repo's old plan and evidence rows, its "needs a
person" row among them, would keep the new evidence red. So step 8 sets
those repos' state aside first, with the entry's `date` as the date and
one `--repo` for each covered repo:

```bash
tim nightly set-aside-run --run-id <run-id> --parked-on <date> --repo <repo> --repo <repo> --json
```

For each repo, it moves each of `workareas/npm-upgrades/<run-id>/<repo>`,
`workareas/govuk-upgrades/<run-id>/<repo>` and
`workareas/nightly/changelog-driven/<run-id>/<repo>` that exists to
`<run-id>.parked-<date>/<repo>` beside it, so the old record is kept but
no tool reads it. The folders of the run's other repos, which may still
have open pull requests, and the run's own files stay where they are.

Only when it exits 0 does step 8 take the covered repos out of the parked
entry, drop the entry once no repo is left, and write the state. When it
refuses because a set-aside folder of that name already exists, it has
moved nothing: leave the parked entry as it is, drop the repos from the
candidate, and write one digest line under "Needs you" naming both
folders. A person removes the one not needed, and the next run unparks
the repos.

A parked entry with the reason "closed by a person" is never unparked: a
person refused that pull request, and an approval does not overrule them.

## A parked upgrade whose blocker clears

An upgrade parked because another package's declared range refuses the
target, such as sass-loader 17.1.1 declaring peer `sass ^1.3.0` while the
target is sass 2.0.0, needs no person: it needs a release of the blocker
that accepts the target. The parked entry names it in `blockedBy` (see
"State across runs"), and step 8 retries it once such a release is
installable. Only a parked entry with neither `blockedBy` nor `waitsOn`,
or with the reason "closed by a person", waits for a person.

**Writing `blockedBy`.** When step 9 parks a repo because a package's
declared range refuses the target (`ERESOLVE` from npm, a peer that does
not accept the new version, a coupled member that is not ready), read the
range from the install log or from:

```bash
npm view <blocker>@<version in the lockfile> peerDependencies --json
```

and write `blockedBy` with the blocker, the dependency the range is for,
the target as `mustAccept` and `tried` as an empty list, or the list the
earlier entry for the same package and target had. When nothing named
blocks it, write no `blockedBy`: the entry waits for a person.

**Checking it**, in step 8, once a run for each parked entry with
`blockedBy`, and only while the window is open:

1. List the blocker's installable releases:

   ```bash
   tim deps versions <blocker> --installable --json
   ```

   Keep the releases newer than the one in each of the entry's repos
   (read its `package-lock.json` at `origin/main`), and not in `tried`.
   None left: the entry stays parked, waiting on its blocker, unless a
   repo's own release, when it is not in `tried`, already clears it
   (check that release with steps 2 and 3: a merge of the blocker's own
   major can bring it). A repo's own release already in `tried` has been
   retried and parked again, so it clears nothing.
2. Take the newest of them, and read the range it declares for the
   dependency:

   ```bash
   npm view <blocker>@<release> peerDependencies --json
   ```

   When the dependency is not among its peers, read `dependencies` the
   same way. A dependency in neither no longer constrains the target, so
   the release clears it.
3. Check the range accepts `mustAccept`. The registry lists every
   published version the range matches:

   ```bash
   npm view "<dependency>@<range>" version --json | jq --arg target <mustAccept> 'if type == "array" then index($target) != null else . == $target end'
   ```

   `false`: the release does not clear it. Add it to `tried`, write
   `state.json` and leave the entry parked.
4. `true`: the release clears it. It is the clearing release. For each
   repo of the entry, decide how the blocker moves:

   | The blocker in this repo | What happens |
   |---|---|
   | In its `package.json`, and `tim deps policy <blocker> --from <current> --to <clearing release> --repo <repo> --json` says `ci-is-enough` | The run moves it too, in step 9, to the clearing release |
   | In its `package.json`, and the policy is `changelog-driven` | The repo stays parked. The blocker's own major is a candidate like any other, and once it merges, the next check finds the repo's blocker already new enough |
   | In its `package.json`, and the policy is `held` | The repo stays parked: it waits on that hold |
   | Not in its `package.json` | The run's install takes the clearing release within its parents' ranges. If a parent pins it below, the install refuses and step 9 parks the repo again |
   | Already at a release that clears it | Nothing moves but the parked package |

   When `tim deps policy <package> --from <current> --to <target> --repo
   <repo> --json` says the parked package itself is `held`, because
   deps-fix held it back for a Dependabot group while it was parked, the
   repo stays parked this run. deps-fix lifts that hold once the blocker
   clears and at least one repo's row above lets it go ahead (its step
   10), and the next run takes the repo up.

5. For the repos that go ahead, set their state aside and unpark them
   exactly as "A change a person approved" does for an approval:
   `tim nightly set-aside-run` with the entry's `date` and one `--repo`
   for each, then, only when it exits 0, add the clearing release to
   `tried`, whether it came from the registry or is a repo's own release,
   take those repos out of the entry, drop the entry once no
   repo is left, and write `state.json`. When it refuses, leave the entry
   as it is and write one digest line under "Needs you" naming both
   folders. The unparked repos are a candidate in step 8, ranked with the
   packages Dependabot has raised.

A retry keeps every other rule. Its evidence is written again and must be
clean, every check must be green before its merge. When it parks again,
what step 9 writes depends on why:

| Why the retry parked | The new entry's `blockedBy` |
|---|---|
| The same package's range refuses the same `mustAccept` | The same `blockedBy`, `tried` included, so it is next retried on a newer release of the blocker |
| Another package's declared range refuses it | A new `blockedBy` for that package, with `tried` empty |
| Anything else: red tests, a "needs a person" row, a phase 1 that cannot pin the parked package's target | None. The entry waits for a person |

## A GitHub Actions major

An action pinned by its major tag, such as `actions/upload-artifact@v6`,
moves to the next major by changing that tag in the repo's workflow
files. It is `changelog-driven` like any other major:
`tim deps policy <owner>/<name> --from v<current> --to v<target>` says so.
The run moves one action, one major, in every repo that is behind, each
repo standing on its own. The workflow files are
`.github/workflows/*.yml` and every `action.yml` under `.github/actions/`,
in `repos/<repo>`, or in the workspace checkout for
`trade-imports-workspace`.

1. **Where it is used.** List every line that names the action:

   ```bash
   git -C repos/<repo> grep -n -F "uses: <owner>/<name>@" -- .github
   ```

   For the workspace, run `git grep` the same way without `-C`. An
   action inside another repo, such as `<owner>/<name>/<path>`, takes
   the releases of `<owner>/<name>`. Each line pinned to the major tag
   (`@v<current>`) or to a full release tag of that major
   (`@v<current>.x.y`) moves. A line pinned to a branch (`@main`) or a
   commit is not this run's: leave it.
2. **The target.** The next major only, never two at once. List the
   releases:

   ```bash
   gh release list --repo <owner>/<name> --exclude-pre-releases --limit 100 --json tagName,publishedAt
   ```

   Keep the releases in the next major published more than
   `defaults.cooldownDays` days ago (`config/dependency-sets.json`). None
   left: the target is not installable yet, so drop the candidate. The
   target is the major tag `v<next>`, but only while the release it points
   at is one of those kept. Read the commit it points at, and the commit of
   each kept release's tag:

   ```bash
   gh api repos/<owner>/<name>/commits/v<next> --jq .sha
   ```

   ```bash
   gh api repos/<owner>/<name>/commits/<release tag> --jq .sha
   ```

   When `v<next>` points at no kept release, it has moved to a release
   still inside the cooldown: the target is not installable yet, so drop
   the candidate this run. A line pinned to a full release tag moves to
   the newest kept release's full tag. Read `v<next>` again straight
   before the merge (step 7 of "Steps"). When it has moved to a release
   inside the cooldown by then, the merge waits for a later run.

3. **The release notes.** The notes start at the major's first release,
   `v<next>.0.0`, and run up to and including the newest release kept in
   step 2: every release after the newest `v<current>.x`. Save each one's
   notes under `workareas/nightly/<date>/changelog-driven/`:

   ```bash
   gh release view <tag> --repo <owner>/<name> --json body --jq .body > workareas/nightly/<date>/changelog-driven/<slug>-<tag>-notes.md
   ```

   When the notes are empty or only point to a changelog, read the
   changelog at the tag:

   ```bash
   gh api -H "Accept: application/vnd.github.raw" "repos/<owner>/<name>/contents/CHANGELOG.md?ref=<tag>" > workareas/nightly/<date>/changelog-driven/<slug>-<tag>-changelog.md
   ```

   Read each file. An action with no notes and no changelog to read gets
   one `needs-a-person` row, as "Merge policy" in `nightly.md` says.
4. **The evidence.** Make the branch from `origin/main` (do "Before you
   switch a checkout's branch" first). Then, before any change, write a
   row for every item in the notes that could change a workflow: a
   removed or renamed input or output, a changed default, a new runtime
   or minimum runner version, a changed permission, a moved option, a
   behaviour change. Check each against the lines from step 1 and the
   inputs they pass. Every row counts only in the workflow files, with
   `--within .github`, so a doc, a test fixture or a plan that quotes a
   workflow line never keeps a row from being clean:

   ```bash
   tim deps evidence add --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json --repo <repo> --within .github --item "<the item>" --outcome <outcome> [--pattern "<old form>"] --reason "<why>"
   ```

   The row keeps `within`, so step 6's recount counts in `.github` too.

   | The item | Outcome |
   |---|---|
   | A renamed or moved input, output or option the repo's workflows use | `applied`, with the old form as the pattern, such as `name: coverage-report` under the old input, or `uses: <owner>/<name>@v<current>` for the tag itself |
   | Something the repo's workflows do not use or rely on | `not-applicable`, with the reason, such as "no workflow passes `merge-multiple`" |
   | A new runtime GitHub's hosted runners already have | `not-applicable`, naming the runner the workflows use |
   | A behaviour change the workflows rely on, or anything the job cannot apply mechanically | `needs-a-person`, with what a person must decide |

   Always add one `applied` row for the tag move itself, with
   `uses: <owner>/<name>@v<current>` as its pattern. It matches the lines
   pinned to a full `v<current>.x.y` tag too, so it is clean only once
   every line from step 1 has moved.
5. **The change.** Make each `applied` change with the Edit tool: the tag
   on every line from step 1 (`@v<next>` for a major tag line, the newest
   kept release's full tag for a full tag line), and each renamed input or
   moved option.
   Nothing else: a change that is not mechanical (see "A mechanical
   change" in `nightly.md`) is a `needs-a-person` row instead.
6. **Count it.** Recount and check:

   ```bash
   tim deps evidence recount --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json --repo <repo>
   ```

   ```bash
   tim deps evidence check --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json --json
   ```

7. **Commit, push and raise the pull request**, as "Raising a pull
   request" says, with the table from:

   ```bash
   tim deps evidence render --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json
   ```

   Commit with the trailers, add one to `pushes` and push with
   `git -C repos/<repo> push -u origin <branch>` (`git push -u origin
   <branch>` for the workspace). Open it as a draft when `check` says a
   row is not clean. There is no local test run for a workflow: CI on the
   pull request is the proof, so its checks must all be green.

From there it is like every other run: step 5 recounts it after each
update (the `maven, actions` row of its table), step 6 fixes it on red with
mechanical changes only, and step 7 merges it when every row is clean and
every check is green, one at a time in the repos that deploy. The canary
is the first repo of the run, and the others start once its pull
request's checks are green.

## Steps

### 1. First steps

Do "First, every run" in `nightly.md`: the window, then the kill switch,
then read `nightly.md` and this skill. In an unattended run, if the window
is closed, end the run and write nothing. An attended run skips the window
checks throughout. If the kill switch is on, write the one digest line
under this run's `## changelog-driven` heading (step 12) and end the run.

Take `<date>` from the window you read (see "Path conventions").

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
| `open` with no `pr` | The upgrade never pushed here. Remove the repo from the run (drop the run if none is left), delete its local branch if step 11's rule allows, and write one digest line. Step 8 may choose it again |

Drop each run that is now done (see "State across runs").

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
   deadline, the pull request is `waiting` in this run: skip to the next one.
   Then start the rest of the "New checks" wait in the background.

2. **Check its evidence again, at the new head**, in the checkout. Do
   "Before you switch a checkout's branch". If the checkout is not clean,
   do not recount: the pull request is `waiting` in this run and does not join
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
   | maven, actions | `tim deps evidence recount --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json --repo <repo>` | `tim deps evidence check --file workareas/nightly/changelog-driven/<run-id>/<repo>/evidence.json --json`, `result.allClean` |

   `tim deps evidence recount` and `check` exit 1 when a row is not clean.
   With `ok: true` in the envelope that is an answer, not an error.

   A recount does not count an approved change's row again, since it has
   no pattern. For each such row, count the entry's `inPlacePattern` with
   `tim deps evidence count` (see "A change a person approved"). At 0, the
   update lost the change: the evidence is not clean.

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
   | Checks still pending at the wait's deadline | Waiting: a later run sorts it again |
   | Evidence clean, at least one check listed, every check `pass` or `skipping`, "E2E Tests" among them in a repo that has it | Green: into step 7's queue |

**Resolve a conflict.** deps-fix merges minors into these repos in every
window, so an open pull request often conflicts on the lockfile or the pom.
This is the mechanical conflict resolution "A mechanical change" in
`nightly.md` allows. Do it while the window is open, and when the next push
would not be the fourth:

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

One pull request at a time, in its `repos/<repo>` checkout, while the
window is open. Read why it is red from each failing check's link:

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

- A fix is a mechanical change only (see "A mechanical change"), or the
  change an entry in `approvedChanges` describes for this package, target
  and repo (see "A change a person approved"). Make it, check it and
  record its row as that section says.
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

**A GitHub Actions run** also merges only while the major tag it moves
to still points at a release past the cooldown: read it again straight
before the merge, as "A GitHub Actions major" step 2 says. When it does
not, leave the pull request for a later run.

**A govuk-frontend run moves together**, as "A cross-repo set moves
together" in `nightly.md` says: every repo merges in the same
window, or none does. `allPassed` turns true when every repo in the run
has a ready, clean, green pull request at once. Until then, merge none of
them. Any repo that is parked, stopped or made a draft before `allPassed`
turns every pull request in the run into a draft, with a reason naming
that repo, so no later run works them again. The digest says the whole run
waits on that repo.

Once `allPassed` is true, start the run's first merge only when
`tim nightly window --margin <minutes> --json` says `result.hasMargin`,
with 80 minutes for each of the run's repos that deploy, the margin "The
window" in `nightly.md` gives one merge. Then merge them one at a time in
this run, without handing the turn to deps-fix, each checked as step 5 says
straight before its merge, and each merge in a repo that deploys still
checked with `--margin 80`. Without the margin, merge none of them in this
run, and say so in the digest.

If the run is cut short after its first merge (the window closes sooner
than planned, a Publish run fails, a deployment never appears, or a pull
request goes red), the merged repos stay merged. The next run merges the
rest before any other pull request of this job, after step 5 has updated
and recounted each. The digest lists under "Needs you" which frontends are
on which govuk-frontend version until then. If one becomes a draft after
`allPassed`, merge no more of that run, and say in the digest which repos
moved and which did not. Each repo of any other run stands on its own.

Merge in the repos that do not deploy first, while the window is open.
Then take the repos that deploy in the order the runs opened, a govuk-frontend
run that is part-way through first, while `--margin 80` says there is room.
For each pull request:

1. Check it is still up to date (see "Waiting"). `main` may have moved
   since step 5, from deps-fix or this job's own last merge. If it is
   behind, do step 5.1 to 5.3 again, then come back.
2. Count each approved change in it again, even when step 5 did not run.
   The count reads the checkout, so first put the checkout at the pull
   request's head, as step 5.2 does. Do "Before you switch a checkout's
   branch". If the checkout is not clean, do not merge: the pull request
   is `waiting` in this run, with one digest line. Otherwise read the head:

   ```bash
   gh pr view <number> --repo DEFRA/<repo> --json headRefOid
   ```

   ```bash
   git -C repos/<repo> fetch origin <branch>
   ```

   ```bash
   git -C repos/<repo> rev-parse origin/<branch>
   ```

   Check the fetch got the new head: this must print that `headRefOid`.
   If it does not, the branch moved: go back to step 5.2.

   ```bash
   git -C repos/<repo> checkout <branch>
   ```

   ```bash
   git -C repos/<repo> merge --ff-only origin/<branch>
   ```

   A refused fast-forward means a local branch holds commits the remote
   does not: leave it, make the pull request a draft (step 6, "Make it a
   draft") with the reason "local branch ahead of the pull request",
   write one digest line, and go to the next one.

   Then, for each evidence row that records an approved change, run `tim deps evidence count <repo> "<inPlacePattern>"`
   with the entry's pattern (see "A change a person approved"). At 0, do
   not merge: make it a draft (step 6, "Make it a draft") with the reason
   "approved change not in place", and write one digest line.
3. Read the window and the kill switch (see "The window and the kill
   switch"), with `--margin 80` in a repo that deploys.
4. Follow [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 6,
   sub-steps 2 to 4: the cross-job check, `gh pr checks` straight before
   the merge, `gh pr merge <number> --repo DEFRA/<repo> --squash --delete-branch`,
   the empty-commit rule when the merge is refused with "the base branch
   policy prohibits the merge", the waits before the next merge in any
   repo that deploys, the Publish wait before the next merge in a repo
   that publishes without deploying, and the rerun of a Publish run a
   rerun fixes.
5. Record `merged`. If the repo has a `group`, comment
   `@dependabot recreate` on it once.

When "One merge at a time in a repo that deploys" says to merge nothing
more in those repos, stop merging in them and say so in the digest. Every
wait this run starts it also finishes, so nothing is handed to another
job: the cross-job check in that section finds a failed Publish run or a
missing deployment for every later run in the same window.

Once a pull request merges, Dependabot closes its own pull request for
that package by itself. Never close or push to Dependabot's.

### 8. Choose the next upgrade

Only while the window is open (see "The window and the kill switch"). Do
not wait for step 5 to 7 to finish: once step 5.2 has recounted every
carried-over pull request, their waits run in the background. Do steps 8
and 9 now, and handle steps 6 and 7 as each wait ends. Once step 9 has
finished one upgrade (see "The queue"), come back here and choose the
next, until no candidate is left or the window closes.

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
   reads them (`Bumps` and `Updates` lines), classify each package against
   the pull request's own lockfile, after `git -C repos/<repo> fetch
   origin`:

   ```bash
   tim deps policy <package> --from <old> --to <new> --repo <repo> --ref origin/<headRefName> --json
   ```

   Keep each package whose `result.policy` is `changelog-driven`, with the
   pull request it came from. Leave a transitive major that comes back
   `ci-is-enough` (every parent in `result.parents` accepts it) to
   deps-fix. When the pull request is a group, note the
   group's link and its `ci-is-enough` members. A GitHub Actions pull
   request is read the same way, by the action's name, such as
   `tim deps policy actions/upload-artifact --from v6 --to v7`: a
   `changelog-driven` one is a candidate for "A GitHub Actions major".

3. **Parked upgrades whose blocker has cleared.** Check each parked entry
   with `blockedBy`, as "A parked upgrade whose blocker clears" says. The
   repos it unparks are a candidate, at the entry's target.

4. **Majors Dependabot has not raised.**
   - npm, from the drift you read in 1: for each row in
     `result.repos[].packages` with `held: false` and `source: dependency`,
     run
     `tim deps policy <package> --from <current> --to <proposed> --repo <repo> --json`
     and keep the row when `result.policy` is `changelog-driven`. Drift
     rows have a `jump` (`major`, `minor` or `patch`) but no policy. A row
     with `source: packageManager` is the npm version the `packageManager`
     field names: the cross-repo-sets job moves it with the Node set, so
     leave it.
   - Maven:

     ```bash
     tim deps drift --maven --fetch --json
     ```

     It reads each pom at `origin/main`, version properties included, such
     as a Spring Boot-managed `testcontainers.version` that Dependabot
     cannot see. Its rows carry a `policy`: keep those whose `policy` is
     `changelog-driven` or `held`, since both are worked out against the
     newest release, not this upgrade's target. `result.repos[].repo` is the
     list of Java repos.

     Coordinates that share one version (the same `source.property`, or
     the same `source.line` with no property, in one repo) move together:
     `jjwt-api`, `jjwt-impl` and `jjwt-jackson` on `${jjwt.version}`.
     Treat each such group as one candidate, named by its first
     coordinate in drift order, with the rest in the run's `packages`.

**The target**, for a GitHub Actions candidate, is the next major tag, as
"A GitHub Actions major" step 2 says, and for an unparked one the parked
entry's target. For each other npm or Maven candidate: the newest installable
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

A Maven set is one whose `members` are `groupId:artifactId` patterns,
such as `aws-sdk` (`software.amazon.awssdk:*`, `io.awspring.cloud:*`).
deps-fix hands this job a Dependabot group for such a set when one
member is `changelog-driven`. Take the whole set in each Java service
that declares it, on one branch, `chore/EUDPA-802-<set name>-<target of
the changelog-driven member>`, and one pull request per repo:

- every member the repo declares moves to its own target, the newest
  installable release in the same line as Dependabot's group proposed
- M1 in [`references/MAVEN_UPGRADE.md`](references/MAVEN_UPGRADE.md)
  runs once for each version property or BOM the set's members use
- M2 starts one planner for each member project with its own changelog,
  such as the AWS SDK and Spring Cloud AWS, and the evidence table holds
  a row for every changelog item of every member that moves a major,
  0.x minor or release-train step. A member that moves a patch or minor
  only needs no rows of its own
- the run's `packages` in the state lists every coordinate the set moved
- leave Dependabot's group pull request open: Dependabot closes it once
  this job's pull request merges

Drop a repo from a candidate when any of these is true:

- "What this job owns" gives the package to someone else
- a run in the state has the package (or, for Maven, the same version
  property) with this repo `open` or `draft`, at any version
- a `parked` entry has the package and this repo, and its `to` is the
  target or a `<major>.x` that holds the target, and either its reason
  is "closed by a person" or no approved change covers the package at the
  target in this repo. When one does, and a person did not close it,
  first set aside the state of every repo of the entry the approval
  covers, with `tim nightly set-aside-run` and one `--repo` for each, as
  "A change a person approved" says. Only when it exits 0, take those repos out of the
  parked entry's `repos`, drop the entry once no repo is left, write
  `state.json`, and keep the repos as candidates. When it refuses, drop
  them and leave the parked entry as it is. An entry with `blockedBy` is
  unparked the same way once its blocker clears (candidate 3), and an
  entry with `waitsOn` once `tim deps holds --json` (step 3) no longer
  lists its `waitsOn.hold`
- the target is not installable yet
- this run has already chosen the package once, whatever came of it

Drop govuk-frontend as a whole while any govuk-frontend run is in the
state: its repos move together, so the next version waits until the last
has merged everywhere, been closed or been parked.

Choose one, in this order:

1. govuk-frontend, when it is behind.
2. A package Dependabot has raised, or a parked upgrade whose blocker has
   cleared, in the most repos. Break a tie by the oldest Dependabot pull
   request, then the oldest parked entry.
3. A package only drift found, in the most repos.

If none is left, write a digest line saying so and go to step 10.

The run's repos are every repo left for the package, never
`trade-imports-plants-prototype`.

Add the choice to `workareas/nightly/<date>/changelog-driven/choice.md`:
the package or set, the current version in each repo, the target, the
repos and the Dependabot pull requests it supersedes. Write it the way
`nightly-deps-fix` "Writing to the digest" writes the digest: the Read
tool, then the Edit tool to add it at the end, or the Write tool when the
file does not exist. Never through Bash.

### 9. Run the upgrade

The branch is `chore/EUDPA-802-<slug>-<target>`:

| Ecosystem | Slug | Example |
|---|---|---|
| govuk | `govuk-frontend`, named by `tim govuk start` | `chore/EUDPA-802-govuk-frontend-6.7.0` |
| npm | the package in lower case, `@` dropped, `/` as `-`; for a set, the set's name, with the target of the package that set is named after | `chore/EUDPA-802-cssnano-10.0.0`, `chore/EUDPA-802-eslint-10.0.0` |
| maven | the candidate's artifactId exactly as `tim deps drift --maven` reports it, since a branch cannot hold a colon | `chore/EUDPA-802-testcontainers-bom-2.0.5` |
| actions | the action's `<owner>/<name>` in lower case, `/` as `-`, with the major tag as the target | `chore/EUDPA-802-actions-upload-artifact-v7` |

Read the window and the kill switch first (see "The window and the kill
switch"). Add the run to `state.json` before you start, with every repo
`open` and `pushes` 0. When step 8 unparked the upgrade and the run id is
still in `runs`, because other repos of the parked run have open or
draft pull requests, keep that entry: set only the unparked repos to
`open`, with `pushes` 0, no `pr`, an empty `reason` and `localBranch`
false, and leave every other repo as it is.

Once the upgrade has started, finish it in every repo of the run (tests, commit, push and pull request) even if the window
closes meanwhile: opening a pull request merges and deploys nothing. Read
the window again only before choosing the next upgrade. Then:

**govuk-frontend.** Follow `govuk-upgrade` "Unattended mode" U1 to U5,
with one `--repo` for each repo of the run:

```bash
tim govuk start --unattended --ticket EUDPA-802 --target <target> --repo <repo> --repo <repo>
```

When `start` refuses with `DIRTY_TREE` (a checkout has uncommitted
changes), this choice ends there: one digest line naming the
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

When a parked upgrade's blocker cleared and the table in "A parked
upgrade whose blocker clears" moves the blocker in this run, give phase 1
the package and the blocker, each with its own `--package` and no `--to`,
and check what it records the same way: the package's target must be the
parked target, and the blocker's an installable release whose range
accepts it (step 3 of "Checking it"). Otherwise stop before phase 2 and
park the repos again: with the same `blockedBy` when only the blocker's
recorded release is wrong, and with none when the package's is. The blocker's move is
`ci-is-enough`, so it needs no evidence rows of its own.

**A Maven package.** Follow [`references/MAVEN_UPGRADE.md`](references/MAVEN_UPGRADE.md)
M1 to M7.

**A GitHub Actions major.** Follow "A GitHub Actions major", steps 1 to 7.

**Canary first** (CLAUDE.md rule 7), npm, Maven and Actions alike: move
the repo with the most `applied` rows first, or the first repo when there
is no plan yet. Start the others only once it has pushed with its tests
green (for Actions, once its pull request's checks are green). If it
parks or stops, park the run for every repo with its reason.

All four, with these changes:

- **Read the approved changes first.** For each repo, run
  `tim deps approvals <package> --to <target> --repo <repo> --json` (for a
  set, once for each member). Give each entry it lists to the workers
  that plan and make the change, so they make it as "A change a person
  approved" says. For npm, add this line to every PACKAGE_PLANNER and
  MANUAL_UPGRADE_IMPLEMENTOR spawn prompt, after `Mode: unattended`, with
  the entries as JSON:

  ```
  Approved changes: {result.approvedChanges}
  ```

  The Maven and govuk-frontend workers do not read approved changes yet.
  For those, an approved change is made as a fix (step 6) once the pull
  request is open.
- **Mark each pull request** as "Raising a pull request" says: the label,
  the first line, and `--label nightly` on `gh pr create`.
- **Count the push.** Set the repo's `pushes` to 1 and record the pull
  request number, `supersedes` and `group` in the state.
- **A repo whose move could not be pushed gets no pull request.** When
  nothing was committed (npm U5 step 4, govuk stopping at its first
  version), or the local tests or the pre-push gate stayed red, so the
  push was refused with every approved change that covers it already
  made: put the checkout back clean, record the repo as
  `parked` with the reason and the log's path, and add a `parked` entry.
  When the package came out of a Dependabot group, the entry names the
  group and its `ci-is-enough` members. When another package's declared
  range is what refused it, the entry carries `blockedBy`, as "A parked
  upgrade whose blocker clears" says, and the digest lists it under
  "Waiting" with what it waits for. When a hold is what refused it, the
  entry carries `waitsOn` with the hold and its ticket (see "State across
  runs"), and the digest lists it under "Waiting" too. Otherwise the
  digest lists it under "Needs you".
- **A repo with rows that need a person, but tests green**, is pushed, and
  its pull request opens as a draft with those rows.
- **Do not follow U8 to U11 (npm) or U6 to U9 (govuk).** Steps 10 and 12
  of this skill watch, merge and write the digest instead. Their merge
  steps have no one-merge-at-a-time wait.

### 10. Watch this run's pull requests

While the window is open, start the "New checks" wait for each pull
request step 9 opened. As each concludes, sort it as step 5.3 does. A
green one merges in this run (step 7): in a repo that does not deploy
until the window closes, in a repo that deploys while `--margin 80` says
there is room, and for govuk-frontend only once `allPassed` is true and
the run's margin allows. A red one goes to step 6, while the window is
open and the push cycles allow. Everything else waits for a later run's
step 5.

The run ends when step 8 finds no candidate left and every wait has
ended, when it is deps-fix's turn (see "The queue") and the current
merge's waits have ended, or when the window closes and every wait and
upgrade already running has ended. Then go to step 11.

### 11. Put the checkouts back

For each checkout this run or a worker switched, switch it back to the
branch it was on before, once its tree is clean. When a repo's run branch
exists locally with no remote branch, and every commit on it carries this
job's trailers, delete it with `git -C repos/<repo> branch -D <branch>`;
otherwise leave it, set `localBranch` true and name it in the digest.
Put the workspace checkout back the same way when an Actions run switched
it. Write `state.json` one last time.

### 12. Write the digest section

Add the section to `workareas/nightly/<date>/digest.md` as
[`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Writing to the digest"
says: the Read tool, then the Edit tool, or the Write tool when the file
does not exist, in the main session. Head the section with the job's name
and the weekday and time the run started, as "The digest" in `nightly.md`
says:

```markdown
## changelog-driven, Tuesday 23:41

- trade-imports-ins-administration #15: cssnano 10.0.0, evidence clean, merged; deployed to dev 23:58. <link>
- trade-imports-defra-id-stub #33: cssnano 10.0.0, red: "Run Pull Request Checks", fixed (2 of 3 cycles), waiting. <link>
- trade-imports-dynamics-gateway #52: testcontainers-bom 1.21.4 to 2.0.5, draft. "MSSQLServerContainer moved package" needs a person: the module has no 2.x artifact for the azure emulator. <link>
- Upgrade started: puppeteer 25.19.0 to 26.0.0 in trade-imports-animals-frontend, -ins-frontend and -plants-frontend, on chore/EUDPA-802-puppeteer-26.0.0. Evidence clean in all three, pull requests open: <links>. Supersedes Dependabot's <links>.
- Parked: @ministryofjustice/frontend 13.0.0 in trade-imports-animals-frontend, "header markup changes" needs a person. It blocks Dependabot's group <link>, whose ci-is-enough members are govuk-frontend-extra 2.1.0. Evidence: tim npm packages render-evidence --run-id EUDPA-802-ministryofjustice-frontend-13.0.0 --repo trade-imports-animals-frontend.
- Parked, waiting on its blocker: sass 2.0.0 in trade-imports-animals-frontend, until an installable sass-loader accepts sass 2.0.0 (17.2.0 does, installable from 25 December). This job retries it then.
- Parked, waiting on a hold: spring-cloud-dependencies 2026.x in trade-imports-animals-backend, needs Spring Boot 4, held (EUDPA-852). This job takes it up once the hold is lifted.
- trade-imports-workspace #421: actions/upload-artifact v6 to v7, evidence clean, merged. <link>
- Too little of the window left for another merge in the repos that deploy, 1 left: <link>
```

One line per pull request the run touched or opened, with its repo,
number, package and versions, outcome and link. The outcome is one of:
merged; draft, with the rows or reason a person must decide; red, with
the check, what the job did and the cycles used; waiting (checks running,
a dirty checkout, or left when the window closed); parked, with the
reason, the log or evidence to read, the group it blocks, and, when it
has `blockedBy`, the blocker and the version its range must accept, or,
when it has `waitsOn`, the hold and the ticket. Add a line
for each upgrade the run started, or for why there was none, one for each
candidate left for a person, one for a govuk-frontend run cut short,
naming which frontends are on which version, and one if the run stopped
early because the window closed or had too little margin, the kill switch
or a failed Publish run.

Leave the other jobs' sections as they are. The digest job writes the
summary at the top. It lists every draft, and every parked upgrade that
waits on nothing named or that a person closed, under "Needs you", and
every parked upgrade with `blockedBy` or `waitsOn`, or whose reason names
a hold or a ticket, under "Waiting".

## What this job never does

Everything `nightly.md` bans, and also:

- merge a pull request whose evidence is not clean at its current head,
  or without reading `gh pr checks` straight before it
- merge one repo of a govuk-frontend run before `allPassed` is true, or
  start its merges without the margin for them all
- run two upgrades at once, move a package more than one major at a time,
  more than one major in a run outside one repo-scoped set, or
  govuk-frontend more than one version in a run
- upgrade a held package, a cross-repo set member other than
  govuk-frontend, or anything in `trade-imports-plants-prototype`
- take a release still inside the cooldown, npm or Maven
- re-run `tim npm upgrade --phase 0` or `--phase 1`, or
  `tim govuk start --force`, on a run that already has pull requests
- merge in a repo that deploys while an earlier merge's wait is still
  running, this job's or another's, or when `tim nightly window --margin 80`
  says `result.hasMargin` is false
- push a fourth time to one pull request, across all runs
- take a pull request out of draft
- pass `--accepted-by` or `--accepted-on` to any `add-evidence` or
  `tim deps evidence add`, except to copy the `approvedBy` and
  `approvedOn` of an approved change's entry onto its row: only a person
  accepts a row
- add, widen or remove an entry in `approvedChanges`, or make more than
  the change an entry describes
- close or push to a Dependabot pull request: once this job's pull request
  merges, Dependabot closes its own
- treat a pull request as its own by its author
- switch the workspace checkout, other than for a GitHub Actions major in
  `trade-imports-workspace`
- start anything new once the window has closed
- send a push notification (the digest job sends the only one)
- run a command `nightly-deps-fix` "Commands the hooks refuse" lists, or
  write a script to get round one
