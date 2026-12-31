# Nightly jobs: what they may do unattended

The nightly jobs are scheduled Claude runs in one ordinary Claude Code session
that a person opens at the workspace root over SSH and leaves open on the
always-on Mac. `/nightly-start` registers them
from [`config/nightly-jobs.json`](../../config/nightly-jobs.json). Each fires a
prompt that starts `[nightly:<job>]`. These rules apply only to a run that
started from such a prompt. They change nothing for an attended session, and
every skill keeps its interactive behaviour when a person is driving it.

The plan they come from is
[`workareas/shared/nightly-maintenance/plan.md`](../../workareas/shared/nightly-maintenance/plan.md),
under ticket EUDPA-802.

## The window

The jobs work only out of hours, so nothing changes on its own during the
working day. The window is set once, as `window` in
[`config/nightly-jobs.json`](../../config/nightly-jobs.json): 21:00 to 07:00
local time on weekdays, and the whole weekend, from Friday at 21:00 straight
through to Monday at 07:00. The always-on Mac keeps London time. A job never
writes a clock time into its own steps. It asks tim:

```bash
tim nightly window --json
```

`result.open` says whether the window is open, `result.closesAt` when it
closes and `result.minutesLeft` how long is left. With `--margin <minutes>`,
`result.hasMargin` says whether at least that long is left.
`result.digestDate` is the date of the digest a run writes to (see "The
digest").

Inside the window the jobs work their queues until the queues are empty or
the window closes. There is no limit on how many pull requests, upgrades or
merges they make. The limits that stay are for safety and for this machine:
one merge at a time in the repos that deploy, at most 3 Maven workers at
once, and 3 push-and-watch cycles on one pull request.

- **A merge in a repo that deploys** starts only when
  `tim nightly window --margin 80 --json` says `result.hasMargin` is true.
  80 minutes is the Publish run's 60-minute deadline plus the 20-minute
  settle that follows it, and the deployment's 40-minute deadline falls
  inside it, so the merge's waits end before the window closes. A merge
  usually settles in about 30 minutes.
- **A merge in a repo that does not deploy** may start until the window
  closes.
- **Once the window closes**, a job starts nothing new: no merge, fix,
  new upgrade, worker, fixer, hold or allowlist entry. It finishes any wait
  already running, and any upgrade it has already started (its pull
  requests opened, nothing merged), puts the checkouts back, writes its
  digest section and ends. What it did not reach waits for the next window.
  The `digest` job is the exception: it runs after the window closes, and
  commits, raises and merges its own report pull request then (see "The
  report").
- **The jobs take turns.** The work jobs fire every hour (see
  `config/nightly-jobs.json`), and the session runs one prompt at a time: a
  cron that fires while another job runs waits, and starts once that job
  ends. When the only work a job has left is merges in the repos that
  deploy, it makes one, finishes its waits and ends its run, listing the
  rest as `waiting`. Its next firing takes them up. So one job's queue of
  merges never keeps the other jobs out for the whole window. A cross-repo
  set is the exception: it merges every repo in one run (see "A cross-repo
  set moves together").
- **A job never ends its turn while one of its waits is running.** A
  session with no turn running is idle, and the next cron prompt starts in
  it straight away, in the middle of the first job's run. When a job has
  nothing else to do during a wait, it waits in the foreground: the same
  loop, with a deadline at most 9 minutes ahead, run again until the
  wait's own deadline. It never hands that wait to the Monitor tool or a
  background call, which end the turn. Every loop is written inline, with
  no `&&`, as
  [`nightly-deps-fix`](../skills/nightly-deps-fix/SKILL.md) "Waiting"
  writes them: the hooks refuse a loop with `&&` and any wait script.

## First, every run

1. Run `tim nightly window --json`. If `result.open` is false, end the run
   and write nothing: the work jobs fire every hour so they can work
   through the weekend, and outside the window they find it closed. The
   digest job is the exception: it only reads, apart from committing its
   report to this workspace, so it runs after the window closes.
2. Run `tim nightly stopped --json`. If `result.stopped` is true, write one
   line to the digest dated `result.digestDate` from step 1, saying the job
   did not run and why, then end the run. Do nothing else.
3. Read this file and the job's own skill.
4. Work the job's queue, as its skill says, until the queue is empty, the
   window closes or it is another job's turn (see "The window"). Check
   the window again before each new piece of work.

## The kill switch

`workareas/nightly/STOP` turns every job off. Anyone can create it, with an
optional reason inside:

```bash
echo "Holding while main is red" > workareas/nightly/STOP
```

Delete the file to turn the jobs back on. A job never creates or deletes it.

## What a job may do

The jobs own this machine, so a job may, without asking:

- switch branches in the workspace and in `repos/`, create branches, commit and
  push them
- run `npm ci`, `npm install`, unit tests, lint, format, Testcontainers-backed
  tests and the local Sonar push gate
- open, update and comment on pull requests with `gh`, and watch their checks
- close a pull request it raised itself (see "Marking a nightly pull request")
- create the `nightly` label in a repo that does not have it
- merge a pull request when the merge policy below allows it
- rerun a failed Publish run on `main` once, when a rerun fixes it (see
  "A Publish run a rerun fixes")
- write to `workareas/nightly/`
- commit and push `reports/dependency-updates.md`, raise its pull request
  in this workspace, merge it on green and close an earlier morning's one,
  and send the push notification (the `digest` job only: see "The report"
  and "The push notification")

Before switching a repo's branch, a job checks it has no uncommitted changes.
If it has, the job leaves that repo alone and reports it in the digest. It
never stashes, resets or deletes someone else's work.

## What a job never does

- Start new work while the window is closed (see "The window"), other than
  the `digest` job's report.
- Start the app's Docker Compose stack: no `tim docker`, no
  `npm run test:docker-compose`. End-to-end proof is CI's "E2E Tests" check,
  watched with `gh pr checks`.
- Use `--force`, `--legacy-peer-deps`, npm `overrides` or `--no-verify` to make
  an install, a commit or a push pass.
- Edit a test assertion.
- Merge a pull request a person raised. A job merges only pull requests that
  Dependabot or a nightly job raised (see "Marking a nightly pull request").
- Add an audit allowlist entry other than as "An advisory the Security audit
  fails on" says, or extend one beyond what that section allows.
- Write to a CDP platform repo (CLAUDE.md rule 3).
- Change the design prototype's `content/` folder
  (`repos/trade-imports-prototype`). That folder is the designers' own work.
- Edit `.claude/settings.json`, `.claude/hooks/`, this file or CLAUDE.md.
- Add, widen or remove an entry in `approvedChanges` (see "A change a
  person approved").
- Run a command the hooks refuse, or write a script to get round one.
  [`nightly-deps-fix`](../skills/nightly-deps-fix/SKILL.md) "Commands the
  hooks refuse" gives the form to use instead.
- Create, delete or edit the stop file.

## Branches

Every nightly branch uses the standing ticket key EUDPA-802, with a slug that
names the change:

- `chore/EUDPA-802-govuk-frontend-6.6.0`
- `chore/EUDPA-802-vitest-4.2`
- `chore/EUDPA-802-node-26.15.1-image-3.2.13`

A change across repos uses the same branch name in every repo it touches
(CLAUDE.md rule 2). A job that fixes a Dependabot pull request pushes to
Dependabot's own branch rather than making a new one.

The changelog-driven job is the exception. It raises its own branch,
`chore/EUDPA-802-<slug>-<target>`, such as
`chore/EUDPA-802-govuk-frontend-6.7.0`, because its target is the newest
installable release in the next major, not always Dependabot's. It leaves
Dependabot's pull request open: Dependabot closes it once the job's own
merges.

## Marking a nightly pull request

Every pull request a nightly job raises carries the `nightly` label, and the
first line of its body is:

```text
Raised by the nightly <job> job.
```

A job treats a pull request as one a nightly job raised only when it has
both. A pull request with only one of them is a person's. In a repo with no
`nightly` label yet, the job creates it first with `gh label create nightly`.

## A mechanical change

A job may only make mechanical changes. A mechanical change is one of:

- a rename the changelog or a deprecation names
- an import path
- a config file moving to a new format with the same settings
- a type fix
- a cross-repo set member's version written outside `package.json`, such
  as a Docker image tag or a script's default image, moved to the version
  the set moves to, when that image is published
- the Node set's pins (`ARG PARENT_VERSION`, `.nvmrc`, `engines`,
  `packageManager`, a workflow's `node-version` and a Markdown line naming
  the version) moved by `tim deps node move` to the target
  `tim deps node status` gives, the lockfile regenerated under the npm
  `packageManager` names, and, in a move to another major, `@types/node`
  moved to that major. A move to another Node major is mechanical only as far as this:
  its evidence decides whether it merges (see "Merge policy")
- keeping one package of a Dependabot group at its current version, in
  `package.json` and the lockfile, with a hold recorded by `tim deps hold`
- a test's set-up (a mock, a fixture or a test-support helper) changed so the
  test sets up the case its title names under the new version, with every
  assertion left as it was
- writing or renewing an audit allowlist entry as "An advisory the Security
  audit fails on" says
- removing an audit allowlist entry with `tim npm audit remove`, in the
  change that takes the fix
- a lockfile-only refresh: `npm update <package>` for a package that is
  only in `package-lock.json`, so the lockfile takes an open Dependabot
  alert's fixed version within the ranges its parents declare, for an alert
  Dependabot has raised no pull request for (see "Dependabot security
  updates"). Nothing but `package-lock.json` changes
- merging `main` into a nightly branch whose only conflicts are in
  `package.json` and `package-lock.json`, or in `pom.xml` lines the
  branch did not move: keeping `main`'s side of every line the branch did
  not move, and regenerating the lockfile
- a change a person approved in advance, exactly as its entry in
  `approvedChanges` describes it, for that package, in those repos, while
  moving to a version in that range (see "A change a person approved")

It does not change what the code does at runtime, apart from an approved
change.

Example: nock 15's `delay()` holds back only the body, so a timeout test
that asserted a 504 from late headers got a 408. The fix replies through a
helper that holds back the headers too, and the 504 assertion stays.

### A change a person approved

A person can approve one change that is not mechanical before a job needs
it. The approval lives in `approvedChanges` in
[`config/dependency-sets.json`](../../config/dependency-sets.json). Each
entry names the package, the version range, the repos, exactly what change
is approved, a fixed string each repo holds once the change is in it, who
approved it, when and why. `tim deps approvals <package> --to <target>
--repo <repo>` lists the entries that cover one upgrade.

- Only a person adds, widens or removes an entry, through a reviewed pull
  request. A job never writes one.
- The job makes the change the entry describes and nothing more. Anything
  beyond it is not mechanical, and "When to stop" applies.
- The upgrade's evidence table carries a row for it: `applied`, naming the
  entry, its approver and date, and the search for its fixed string. That
  search must find at least 1 hit in the repo before the job pushes, and
  again before it merges.
- An entry stays until a person removes it. Once no upgrade it covers is
  left, remove it in a pull request of its own.

## When to stop

Stop work on the change, leave a draft pull request and report it in the
digest when any of these is true:

- a fix would change runtime behaviour, unless it is a change a person
  approved, exactly as its entry describes
- a fix would edit a test assertion
- the change has grown past about 10 files
- the job has used 3 push-and-watch cycles on this pull request, counted
  across every run, not only this one
- an install only passes with a flag this file bans
- a member of a coupled set is not ready: its peer dependencies do not accept
  the other members' new versions
- a Dependabot group pull request is red and no single package explains it
- a set's group pull request is red, even when one package explains it,
  since holding that package back would split the set

When the local build is red, the pre-push gate refuses the push, so there is
no branch to leave a draft pull request on. The job puts the checkout back
clean, keeps the log, records the change as parked in its state and lists it
under "Needs you" in the digest. When what refused it is another package's
declared range, the parked entry names that package and the version its
range must accept. The job retries the change by itself once an
installable release of that package accepts it, and the digest lists it
under "Waiting" until then.

A change parked on a hold or a named ticket, such as "needs Spring Boot 4,
held (EUDPA-852)", is not a decision either. The parked entry names the
hold and its ticket, the job takes the change up once the hold is lifted,
and the digest lists it under "Waiting", with what it waits on, never
under "Needs you".

## Hold back one package

When a Dependabot group pull request is red and one package explains it, the
job does not wait for a person. Holding the package back is a mechanical
change (see "A mechanical change"). The job works in this order:

1. It records the hold with `tim deps hold`: the version range held, the
   repos, the reason, the failing test and any package it clashes with.
2. It regenerates each affected repo's Dependabot config with
   `tim deps dependabot <repo> --write`.
3. It raises the hold as one change on one branch name, such as
   `chore/EUDPA-802-hold-axe-core-playwright-4.14`: a pull request in this
   workspace for `config/dependency-sets.json`, and one in each affected repo
   for `.github/dependabot.yml`. It merges the workspace one first, then each
   repo's one, each on green.
4. It comments `@dependabot recreate` on the group pull request, so
   Dependabot rebuilds it without the held versions, and merges it on green
   under the merge policy.
5. Only if the recreated pull request still moves the held package does it
   keep that package at its current version in `package.json` and the
   lockfile on Dependabot's branch, in a commit that says it is the fallback
   for the hold.
6. It lists the hold under "Waiting" in the digest.

A Dependabot group is held back the same way when its only
`changelog-driven` members are ones the changelog-driven job has parked:
that job will not take them until a person acts or the blocker the parked
entry names clears, so the group's other members would wait with them.
The range held is the parked major, and the reason is the one the parked
entry gives. Such a hold has no failing test: the job lifts it once the
parked entry is gone, or its blocker has cleared and the changelog-driven
job can take at least one of its repos up.

`tim npm upgrade --unattended` leaves a held package out of its run, and
`tim deps policy <package> --repo <repo>` reports a held version as `held`.

The hold's `versions` range stops Dependabot proposing any release in it,
patches included, so the job checks for a fix itself, at most once a run
for each hold, and only against a release it has not tried before:

1. When `tim deps versions <package>` lists a release the hold has not been
   tried against, or the package it clashes with has a new release, the job
   opens a draft nightly pull request on `chore/EUDPA-802-<package>-<version>`
   that moves only that package, and watches CI with `gh pr checks`. For an
   npm package the command reads the npm registry. For a Maven
   `groupId:artifactId` it reads that artifact's `maven-metadata.xml` on
   Maven Central, and the branch names the artifactId alone, because a
   branch name cannot hold a colon.
2. When the check the hold's `failingTest` names is green, it lifts the hold
   with `tim deps lift`, regenerates each repo's Dependabot config and raises
   the lift the way the hold was raised: one branch name, the workspace pull
   request merged first, then each repo's.
3. Otherwise it closes the draft pull request and leaves the hold.

## An advisory the Security audit fails on

The repos install nothing published in the last `defaults.cooldownDays` of
`config/dependency-sets.json` (npm's `min-release-age`). When an advisory's
fix is that new, or there is no fix the repo can take, the Security audit
goes red and no bump can turn it green.

The job does not wait for a person. Sam Farrington has signed off in
advance every entry this section writes, so the job writes each one with
`--owner "Sam Farrington"` and merges it on green. The entry lasts only
until the job can take the fix:

| What blocks the fix | The entry |
|---|---|
| The fix is published but inside the cooldown | `--until-installable`. It expires on the day after the day the fix becomes installable: a fix installable on 7 December gives 8 December |
| No fixed release, or a parent package pins the vulnerable range | `--expiry-days 7`, with `--blocked-by "<parent> pins <range>"` when a fixed release exists. The job renews it for 7 days more each time it is about to expire, while the fix still cannot be taken |

tim's Security audit is the `security-audit` step of tim CI, with its
allowlist in `tim/audit-ci.jsonc`. It runs on every workspace pull
request, so an advisory there turns them all red. The job takes it
through every step below, in this workspace, in its own run rather than
a fixer, with `--repo trade-imports-workspace --repo-path tim` on each
`tim npm audit` command and `npm --prefix tim run security-audit` as the
audit script.

1. In each affected repo, on one branch name such as
   `chore/EUDPA-802-audit-allow-cross-spawn`, it:
   1. creates the branch from `origin/main`
   2. writes the entry:

      ```bash
      tim npm audit allow --run-id EUDPA-802 --repo <repo> --ghsa <GHSA> --reason "<package> <title>; fix inside the npm cooldown" --owner "Sam Farrington" --until-installable
      ```

      or, with no installable date:

      ```bash
      tim npm audit allow --run-id EUDPA-802 --repo <repo> --ghsa <GHSA> --reason "<package> <title>; no fix the repo can take" --owner "Sam Farrington" --expiry-days 7 [--blocked-by "<parent> pins <range>"]
      ```

   3. runs the repo's Security audit script, commits `audit-ci.jsonc` and
      pushes the branch
   4. opens a pull request with `gh pr create --label nightly`, marked as in
      "Marking a nightly pull request"
2. Writing, renewing or removing an entry this way is mechanical, so the
   pull request merges on green under the merge policy, ahead of the
   Dependabot pull requests the advisory turned red. The digest lists it
   under "Merged" and the entry under "Waiting".
3. Once the fix can be taken, the job bumps the package and removes the
   entry with `tim npm audit remove`, on one branch name across the repos.
   That pull request merges on green under the merge policy too.
4. An entry with no installable date that expires within a day, and whose
   fix still cannot be taken, is renewed the same way: `tim npm audit allow
   ... --expiry-days 7` on `chore/EUDPA-802-audit-renew-<package>`, merged on
   green. When a fix can be taken but taking it fails, the job renews for 7
   days with `--blocked-by` naming why, and lists it under "Needs you".

## Dependabot security updates

Dependabot has two features. Version updates, set by each repo's
generated `.github/dependabot.yml`, move the packages a repo names
directly. Security updates, a repo setting, move the package an open
alert is about to its fixed version, transitive dependencies included.
The setting is on in every repo but the plants prototype, which takes
its dependencies through its upstream sync.
`gh api repos/DEFRA/<repo>/automated-security-fixes` reads it. A security pull request always targets `main`, and
Dependabot opens at most 10 at once in a repo.

What the generated config does to a security update:

- An `ignore` entry that names `update-types` does not apply to security
  updates. Each cross-repo set member's entry names every version update
  type, so a security pull request for a set member still comes.
- An `ignore` entry that names `versions` does apply. A hold blocks every
  security fix inside its range: Dependabot raises no pull request and
  records an error on the alert. A fix released below the held range is not
  blocked.
- An `allow` entry does apply: GitHub's options reference marks it as
  one that changes security updates, so `dependency-type: direct` would
  stop every security pull request for a transitive dependency. The
  generated config has no `allow`. Version updates still move only the
  dependencies a manifest names, which is Dependabot's default.
- `cooldown`, `groups` with `applies-to: version-updates`,
  `open-pull-requests-limit` and `schedule` do not apply to security
  updates. npm's `min-release-age` does
  not either, so a security pull request can move a package to a release
  younger than `defaults.cooldownDays`.

How each security fix reaches `main`:

| The alert is on | Route |
|---|---|
| Any other package, with a Dependabot security pull request | The deps-fix job takes it before every version update in its queue, under the merge policy: `ci-is-enough`, unless `tim deps policy` says `changelog-driven` (a major), which leaves it for the changelog-driven job. An npm pull request merges only once each release it moves to was published more than `defaults.cooldownDays` days ago. Until then it is `waiting`, and the Security audit allowlist covers a red audit as "An advisory the Security audit fails on" says |
| A cross-repo set member | The set's own move takes it: the job that moves the set moves it to its newest installable release in every repo, which reaches the fix once the fix is past the cooldown. A Node security release does not wait out the cooldown (see "A Node security release"). Never merge the one-repo security pull request: Dependabot closes it once the move merges. The digest lists the alert under "Needs you" until then |
| A held package, fixed only inside the held range | No pull request comes. The digest lists the alert under "Needs you": a person lifts or narrows the hold, or takes the fix another way. The deps-fix job's hold re-check tries each new release, the fixed one included |
| A transitive npm package with no Dependabot pull request | The deps-fix job refreshes the lockfile, a mechanical change (see "A mechanical change"), on one branch name across the repos, when the fixed version is within its parents' ranges. A parent that pins a vulnerable range is "When to stop" |
| A Maven dependency whose version a BOM or parent manages, a renamed artifact, or an advisory with no fixed version | Not mechanical. The digest lists it under "Needs you" with its age |

The digest shows every repo's open alerts as counts by severity, with the
oldest alert's age. An alert with a fixed version, open more than 7 days
with no pull request, goes under "Needs you" with its repo and link only.
The public report holds those counts, and never one alert's package,
severity, advisory summary or fixed version (see "The report").

## A Node security release

The nightly jobs own Node, its DEFRA base image and the npm `packageManager`
names. No person keeps them current. The cross-repo-sets job moves them as
the Node set (see "A cross-repo set moves together").

A Node release that fixes a vulnerability must not wait out the cooldown.
`tim deps node status` reads the nodejs.org release index, which marks each
security release `security: true`:

- When a security release on the current line is newer than some repo's
  Node, `result.security` names it, and `result.target` is the first base
  image release at or above it, whatever its age. `result.target.reason`
  says why it skips the cooldown. The job copies that reason into the pull
  request body, its state and its digest line.
- A repo on an older major than the others is checked on its own major.
  Each entry of `result.olderLines` is a security release on a lower
  major newer than a repo on it, and its `target` is the first image on
  that major that carries the fix. The job moves those repos there, on
  their own major, in the same way, while their move to the current line
  waits on its evidence.
- When no base image carries the release yet,
  `result.security.waitingForImage`, or an `olderLines` entry with no
  `target`, says so. The job lists it under "Waiting", and under "Needs
  you" once it has waited `flagAfterDays` days, and reads it again every
  run.
- A Node move already open on the same major below the security release is
  superseded: the job closes its pull requests and deletes their branches,
  then starts the security move first.
- A security move goes ahead in every repo it can read. A repo with no
  checkout or no pin to read is listed under "Needs you"; it does not hold
  the fix back from the others.
- Every other rule here still holds: the window, one merge at a time in the
  repos that deploy, the margin, 3 push-and-watch cycles, mechanical
  changes only, and every repo of the move in one window or none.

A fix to the base image alone, such as an operating system package, carries
no nodejs.org security flag. tim does not read GitHub, so it cannot tell
one apart, and such an image release waits out the cooldown. Nor does tim
read when a Node major reaches end of life: a repo on such a major gets no
more security releases on it, so it waits for its catch-up move like any
other repo a major behind.

## Merge policy

Each package has a policy in `config/dependency-sets.json`. A package with
none is `ci-is-enough` for a minor or patch, and `changelog-driven` for a
major.

A major of a transitive npm dependency is the exception. When no
`package.json` in the repo names the package, and every package that
depends on it already declares a range that accepts the new major, the
code that calls it has said it works with that major, so the move is
`ci-is-enough`. When one parent's range does not accept it, the move stays
`changelog-driven`. `tim deps policy <package> --from <old> --to <new>
--repo <repo> --ref <ref>` reads the parents' ranges from the repo's
`package-lock.json` at `<ref>`: for a Dependabot pull request, its branch,
`origin/<headRefName>`. `result.parents` lists each parent with its range.

| Policy | Covers | A job merges when |
|---|---|---|
| `ci-is-enough` | minors and patches of most packages, and a major of a transitive npm dependency every parent's range accepts | every change was mechanical and every CI check is green, "E2E Tests" included |
| `changelog-driven` | govuk-frontend at every version, and, as `tim deps policy` says, every other major, 0.x minor, prerelease target and Spring Cloud release-train step of any package | every change was mechanical, every CI check is green, and every row of the evidence table is clean |

The Node set takes its policy from `tim deps node status`, not
`tim deps policy`. A move inside one Node major, or to a newer image release
on the same Node, is `ci-is-enough`. A move to another Node major, and a
repo a major behind the others, is `changelog-driven`
(`runtime.majorPolicy`). A new major is a candidate only once it is even,
nodejs.org marks it LTS and both base images carry it past the cooldown.
Its evidence rows come from the semver-major changes and end-of-life
deprecations in every major's changelog between the old version and the
new one, the odd major between two LTS lines included (`changelogs` in
`tim deps node status`). A move the job cannot make clean is parked, not
handed to a person: the job tries it again on each newer patch or image of
that major, and lists it under "Waiting". It goes under "Needs you" only
once it has been parked `runtime.parkedMajorFlagAfterDays` days in
`config/dependency-sets.json`. A parked major never holds back a move or a
security release on any line.

For `changelog-driven`, a green CI is needed but not enough. The pull request
description carries an evidence table with a row for every changelog item
between the old version and the new one:

| Changelog item | Outcome | Evidence |
|---|---|---|
| Rename `govukFoo` to `govukBar` | applied | `grep -rn govukFoo src/` finds nothing |
| New `govuk-baz` modifier | not applicable | we use no `govuk-baz` |
| Header layout changes | needs a person | visual change to every page |

A row is clean when its outcome is "applied", with a search that now finds
nothing, or "not applicable", with the reason. A row for a change a person
approved is "applied" with no such search. It is clean when it names the
entry's `approvedBy` and `approvedOn`, and `tim deps evidence count` finds
the entry's `inPlacePattern` at least once (see "A change a person
approved"). "Needs a person" is never clean.
A package with no changelog to read is "needs a person".

A job applies a deprecation as soon as the minor that announces it arrives,
so the next major has less to do.

Merges are squash merges: `gh pr merge <number> --squash`. A job deletes the
branch only after the merge.

The plants prototype is the exception. `trade-imports-plants-prototype`
allows only merge commits, so a job merges there with
`gh pr merge <number> --merge`. A squash or rebase merge drops the upstream
parent a sync pull request carries, and the next sync then re-merges every
upstream commit since the one before (see
[`docs/repos/trade-imports-plants-prototype.md`](../../docs/repos/trade-imports-plants-prototype.md#merging-a-sync-pull-request)).

When every check is green, the branch is up to date and the merge is still
refused with "the base branch policy prohibits the merge", the job pushes an
empty commit (`git commit --allow-empty`) to the branch, waits for the checks
again and merges on green. It does not rerun runs or close and reopen the
pull request.

A job that cannot merge leaves the pull request as a draft, with the reason in
its description, and reports it in the digest.

The `digest` job's report pull request changes no package, so it has no
policy here. The job merges it when every check is `pass` or `skipping`,
and leaves it open, not as a draft, when it cannot (see "The report").

### Docker, Compose and Maven-set pull requests

`tim deps dependabot` gives every repo a `docker` update for the folders
holding Dockerfiles and a `docker-compose` update for the folders holding
Compose files, and a Maven repo a group for each Maven set (see "The
shape of `config/dependency-sets.json`" in
[`tim/README.md`](../../tim/README.md)). Their pull requests follow the
policy above, read this way:

| Pull request | Policy | Cooldown |
|---|---|---|
| A Docker or Compose image tag | `tim deps policy <image> --from <old> --to <new>`, with the image as Dependabot names it (`mssql/server`, no registry) and each tag's version without its variant: `1.29` for `1.29-alpine`. A variant is compared with its digits removed, so `alpine3.18` and `alpine3.20` are one variant, and so are `ubuntu-22.04` and `ubuntu-24.04`. A change of variant, such as `-jammy` to `-noble`, or a tag with no version, is `changelog-driven`. A major is `changelog-driven`, as for a package | Dependabot waits `defaults.cooldownDays` before proposing a tag |
| The `docker-images` group, a Dockerfile and a Compose file moved together | Each image in it, as above. The strictest image decides the whole pull request | As above |
| A Maven set's group, such as `aws-sdk` or `testcontainers` | Each package in it, by `tim deps policy`, which gives the set's policy to a patch or minor. A major, or a Spring Cloud release-train step, of any member makes the whole group `changelog-driven` | Dependabot waits `defaults.cooldownDays` before proposing a Maven release |

A group moves as one pull request. A job never splits a member out of it,
merges part of it or holds one member back (see "Hold back one package"):
a red set's group that a mechanical fix does not turn green is a "When to
stop" case. When one member of a Maven set's group is
`changelog-driven`, the changelog-driven job takes the whole set on one
branch, as it takes a repo-scoped npm set. The changelog-driven job has no
procedure for an image, so a `changelog-driven` Docker or Compose pull
request is left for a person and listed under "Needs you".

An image a set lists in `images` or `runtime.images`, such as
`mcr.microsoft.com/playwright` or `defradigital/node`, gets no Dependabot
pull request: the set's own job moves it.

The merge order is the one the repo's other pull requests follow:

- A Docker or Compose pull request in a repo that deploys changes what the
  repo publishes, so it takes its turn under "One merge at a time in a
  repo that deploys", with the 80-minute margin.
- A Compose pull request for `docker/stack/` in this workspace changes the
  stack every repo's "E2E Tests" runs on. The workspace does not deploy,
  so it merges on green without waiting, but only once its own "E2E
  Tests" check has passed. When it turns E2E red, it is a red pull
  request like any other (see "Red tests"), and it never merges red.

### A cross-repo set moves together

A set whose `scope` is `cross-repo` in `config/dependency-sets.json` moves in
every repo on one version: the frontends share one design system
(govuk-frontend), and a Playwright trace opens only in the version that
recorded it. So a move of a cross-repo set merges in every repo it moves in
the same window, or in none. The changelog-driven job moves govuk-frontend
and the cross-repo-sets job moves every other set.

The Node set is one of them: Node, its DEFRA base image (the
`ARG PARENT_VERSION` tag, which carries the image release and the Node
version together) and the npm `packageManager` names, in every Node repo
and tim, at the target `tim deps node status` gives. CI, the Docker images
and local installs must run one Node. Dependabot moves none of these pins.

The job merges none of a move's pull requests until every one is ready,
green and, for a `changelog-driven` set, clean, at once. It then starts the
first merge only when the window has room for them all:
`tim nightly window --margin <minutes> --json`, with the 80 minutes "The
window" gives each merge, for each repo that deploys, says
`result.hasMargin`. It merges them one after another in that run, the repos
that do not deploy first, as "One merge at a time in a repo that deploys"
says, and does not hand the turn to another job until the last has merged.

If a run is cut short after its first merge, because the window closes
sooner than planned, a Publish run fails or a deployment never appears, or a
pull request goes red, the merged repos stay merged. The job merges the rest
first in the next window it can, after updating each with `main` (and, for a
`changelog-driven` set, counting its evidence again), and the digest lists
under "Needs you" which repos are on which version until then. A pull request
that becomes a draft stops the rest of that run, and a person decides it.

### One merge at a time in a repo that deploys

A repo deploys on merge when `DEFRA/cdp-app-deployments` has a file for it
under `environments/dev/` and it is not in the list of repos deployed by
hand below. Today that is every service repo in `repos.json`, the routing
proxy and the plants prototype included, except the repos deployed by hand
listed below. Each push to its `main` publishes an image, and CDP deploys
it to dev. The dev services run one instance each and every deployment
runs its family's e2e suites against them, so two deployments close
together fail each other's runs.

Across all of those repos, a job merges one pull request at a time. Before it
merges the next one, in any of them, it waits for:

1. the merge's Publish run to finish green:
   `gh run list --repo DEFRA/<repo> --workflow publish.yml --commit <merge sha>`,
   then the Publish wait in
   [`nightly-deps-fix`](../skills/nightly-deps-fix/SKILL.md) "Waiting",
   which ends 60 minutes after the merge at the latest
2. the dev deployment to appear: a commit to the service's file, dated after
   the merge, in
   `gh api "repos/DEFRA/cdp-app-deployments/commits?path=environments/dev/<public or protected>/<repo>.json&per_page=1"`.
   CDP deploys part-way through the Publish run, so the commit is usually
   dated before the run finishes. This is a read. A job never writes to
   `cdp-app-deployments` (CLAUDE.md rule 3)
3. 20 minutes more after both, for the deployment's test runs to finish. A
   repo with no run after a deployment in
   [`docs/testing/e2e-tests-cdp.md`](../../docs/testing/e2e-tests-cdp.md),
   such as the routing proxy, the plants prototype and the design prototype
   (`trade-imports-prototype`), skips this wait

A job finishes these waits once it has started them, even after the window
closes. It starts a merge here only when the window has the margin "The
window" gives.

When the Publish run fails, the job first checks whether a rerun fixes it
(see "A Publish run a rerun fixes"). When one does, it reruns the run and
waits for it, and a green rerun counts as a green Publish run. When the
Publish run fails again after its one rerun, fails on the code, or the
deployment has not appeared 40 minutes after the merge, the job merges
nothing more in those repos for the rest of the window, and reports it
under "Needs you" in the digest. The next window merges in them again: the
check below only counts a failure from the window that is open.

One merge at a time holds across every job, not just within one. Before a
merge in a repo that deploys, a job reads the latest Publish run on `main` in
each repo that deploys, and the latest commit to each one's file under
`environments/dev/`. While a Publish run is still running, a deployment is
less than 20 minutes old, or `main` has a commit from the last 10 minutes
with no Publish run yet, it waits as if it had made that merge itself. When
the latest Publish run on `main` in any of them failed and no job has rerun
it, and a rerun fixes it, the job reruns it and waits for it as if it had
made that merge. When the latest Publish run on `main` in any of them
started after `result.openedAt` from `tim nightly window --json` and failed
again after its one rerun or failed on the code, or succeeded but no
deployment of that commit has appeared 40 minutes after it, the job merges
nothing more in those repos for the rest of the window and reports it in
the digest. A failure from before the window opened is already in an
earlier digest, so it does not stop this window's merges.

A repo with no file under `environments/dev/` does not deploy on merge, so a
job merges there on green without waiting: this workspace (tim),
`trade-imports-ins-tests`, `trade-imports-performance-tests`,
`trade-imports-prototype` and `trade-imports-schemas`. The tests repo
publishes the test-suite image CDP runs, but CDP does not deploy it as a
service.

A repo that does not deploy but publishes an image on merge, one with
`.github/workflows/publish.yml`, such as `trade-imports-ins-tests`, still
spaces its own merges. Each Publish run works out the next version from
the tags on `main`, so two merges close together both build the same
version, and the second fails to push its image. Before the next merge in
that same repo, the job waits for the previous merge's Publish run there
to finish, with the Publish wait in
[`nightly-deps-fix`](../skills/nightly-deps-fix/SKILL.md) "Waiting", and
reruns it when it failed and a rerun fixes it. It waits for no deployment
and no settle, and a merge in any other repo does not wait for it.

A repo deployed by hand has a file under `environments/dev/`, but CDP does
not deploy it on merge: a person deploys it from the CDP Portal. A job
treats it as a repo that does not deploy. It merges there on green, with no
deployment or settle wait, spaces its own merges by their Publish runs as
a repo that publishes without deploying does, and leaves it out of the
cross-job check above: a missing deployment there is not a failure. The
repos deployed by hand are:

- none today

When a person moves one of them to deploy on merge, they remove it from
this list in a reviewed pull request.

### A Publish run a rerun fixes

A Publish run on `main` that fails for a reason other than the code is not
a decision for a person. A rerun fixes it when its failed job's log
(`gh run view <run id> --repo DEFRA/<repo> --log-failed`) shows:

- the image tag already exists and cannot be overwritten, because two
  merges raced for one version
- a runner, network or registry fault, such as a lost runner or a timeout
  pulling an image or a package

A build, test or scan step failing on what the commit holds is a failure
on the code: a rerun does not fix it.

The job that merged reruns the run's failed jobs itself, once:

```bash
gh run rerun <run id> --repo DEFRA/<repo> --failed
```

It waits for the rerun with the Publish wait in
[`nightly-deps-fix`](../skills/nightly-deps-fix/SKILL.md) "Waiting", and
lists it in its digest section as rerun, with the outcome. A green rerun is
a green Publish run. Only a Publish run that fails again after its one
rerun goes under "Needs you". A failed run no job has rerun, such as one
the window closed on, goes under "Waiting" as "rerun", and the next
deps-fix run reruns it.

## Red tests

CLAUDE.md rule 6 still holds: a red test on a nightly branch is the job's to
fix, with mechanical changes only. Where rule 6 says to ask a person, a
nightly job does not wait for an answer. It leaves the pull request as a draft,
says in its description what is red and why the job stopped, and reports it in
the digest.

## The digest

Each window's runs write to one file:
`workareas/nightly/<yyyy-mm-dd>/digest.md`, dated for the morning the window
closes, which is the morning a person reads it. Every run takes the date
from `result.digestDate` in `tim nightly window --json`, read when the run
starts: the morning an open window closes, or, for a run outside the
window, today before midday and the morning the next window closes from
midday. So a weekday night's runs write to the next morning's digest, every
run from Friday evening to Monday morning writes to Monday's, and the
07:13 digest job reads today's. `workareas/` is not committed.

Each run of a job appends its own section, headed with the job's name and
when the run started, such as `## deps-fix, Saturday 09:13`: a window
holds several runs of each job. The `digest` job runs on weekday mornings,
once the window has closed, and writes the summary at the top.

A run writes to the digest with the Read, Edit and Write tools, in the main
session, as
[`nightly-deps-fix`](../skills/nightly-deps-fix/SKILL.md) "Writing to the
digest" says: never through Bash, and never from a subagent. The one-line
note a run writes when the kill switch is on goes the same way.

```markdown
# Nightly digest, 18 November 2026

## Needs you

- trade-imports-animals-frontend #412: govuk-frontend 6.6.0, draft. Header layout changes need a person. <link>

## Merged

- trade-imports-ins-frontend #88: vitest 4.2.1, ci-is-enough. <link>

## Waiting

- Playwright 1.65: @playwright/test is ready, playwright-core is not.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| routing-proxy | 0 | 2 | 5 | 4 | 36 days |

## deps-fix, Tuesday 21:13

What the job did, one line per pull request, with its link and outcome.
```

"Needs you" lists every draft pull request, ticket and stop the window left,
each with its link and the one thing a person must decide. A window with
nothing to report still gets a digest that says so.

### The report

`digest.md` is the record the jobs append to. The person reads the report
instead: `reports/dependency-updates.md` in this workspace, at
<https://github.com/DEFRA/trade-imports-workspace/blob/main/reports/dependency-updates.md>.
Each morning, once it has written `digest.md`, the `digest` job overwrites
the report with it, so the link never changes and git keeps every
morning's report:

- The report is built only from that morning's
  `workareas/nightly/<yyyy-mm-dd>/digest.md`. Nothing in it comes from
  anywhere else, and nothing in the digest is left out, with one
  exception.
- This workspace is public, and open Dependabot alerts are visible only to
  a repo's admins. So the report gives an alert only as its repo, its link
  and what a person decides: never the package, severity, advisory summary
  or fixed-in version. Those stay in the digest file, which is not
  committed. Each repo's alert counts by severity, and its oldest alert's
  age, are in both.
- It is Markdown, so GitHub shows it formatted. Each job's run section is
  folded under its own `<details>` block.
- `main` takes no direct push, so the report goes through a pull request
  on `chore/EUDPA-802-digest-<yyyy-mm-dd>`, marked as in "Marking a
  nightly pull request", that changes only the report. The job merges it
  on green with `gh pr merge --squash --delete-branch`. This workspace
  does not deploy, so there is no Publish run or settle to wait for, and
  the window does not apply.
- Before it switches the workspace's branch, the job checks the checkout
  has no changes, and afterwards it puts it back on the branch it was on.
- A report pull request left open from an earlier morning is closed, since
  the new one replaces it.
- When a check is red or the merge is refused, the job leaves the pull
  request open and says so in the notification, with its link. It never
  fails silently.

[`nightly-digest`](../skills/nightly-digest/SKILL.md) step 11 has the
steps.

## The push notification

The `digest` job sends one push notification with the `PushNotification` tool
when it has committed the report. One line, under 200 characters,
leading with what needs a person, ending with the report's link:

```text
Nightly: 2 need you (govuk-frontend 6.6.0 draft, ins-tests red main), 3 merged. https://github.com/DEFRA/trade-imports-workspace/blob/main/reports/dependency-updates.md
```

No other job sends one.

The person is never at the always-on Mac, so the notification must reach
their phone. A phone push goes only through Remote Control: the tool sends
a desktop notification otherwise, which a headless Mac never shows. So:

- The always-on session runs with Remote Control on, and the phone has the
  Claude app signed in to the same account.
  [`nightly-start`](../skills/nightly-start/SKILL.md) checks this and sends
  a test push each time it registers the jobs. Turning the presence check
  off (`CLAUDE_CODE_DISABLE_NOTIFICATION_PRESENCE_CHECK=1`) may help a push
  through while the terminal looks active, but it is not required.
- The digest job runs in the main session, from its own cron prompt. A
  subagent may not have the `PushNotification` tool, its push is not tied
  to the session's Remote Control, and its Write of the digest can be
  refused as a report file, so a missed firing is run in the main session
  too, never handed to a subagent.
- The job reads the tool's result. Only a result containing "Mobile push
  requested" means the push went to the phone. Every other result is not
  sent, "Terminal notification sent" included: that is the desktop
  notification a headless Mac never shows. The results that are not sent
  are "Mobile push not sent (Remote Control inactive)", "Push not sent —
  mobile push is disabled in /config", "Not sent — this terminal is
  active" and an error. On those, the job waits 2 minutes in the
  foreground and tries once more. When the tool is missing, it does not
  retry. When the push is still not sent, it writes
  `Push not delivered: <result>` as the first line under the digest's
  heading, in the digest file and in the report, and ends. The report
  carries the line through a second pull request. If that one does not
  merge, no second push is sent, and the line stays in the digest file and
  that pull request. It never retries in a loop, and never treats an
  unsent notification as sent.
