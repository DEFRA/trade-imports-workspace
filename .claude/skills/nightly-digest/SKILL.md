---
name: nightly-digest
description: 'The nightly digest job: read what needs a person across every repo in repos.json and DEFRA/trade-imports-workspace, write it to workareas/nightly/<yyyy-mm-dd>/digest.md, commit it to reports/dependency-updates.md in this workspace through its own nightly pull request, merged on green, then send one push notification to the phone carrying the GitHub link to the report, retried once and reported when it is not sent. It runs in the main session, never a subagent. It lists open Dependabot and nightly pull requests, red main builds (a red tests-repo main right after a paired service merge, or a Publish run a rerun fixes, is "rerun", not "broken"), the holds and cross-repo sets waiting, each repo''s open security alerts as counts by severity with the oldest alert''s age, an alert with a fix and no pull request after 7 days, open security alerts on a cross-repo set member or a held package (which must not be fixed in one repo alone), npm drift from tim deps drift, the Node set from tim deps node status (the Node and base image of each repo, the target, Node security releases and any waiting for a base image, and a newer LTS major) and the audit allowlist entries on main, and summarises what the other nightly jobs did in the out-of-hours window that has just closed (the whole weekend on a Monday). The report is the only change it makes: it changes no other file, in this workspace or any repo, and merges no other pull request. Triggers: "[nightly:digest]", "run the nightly digest", "write the nightly digest". NOT for fixing or merging a pull request (that is the deps-fix and changelog-driven jobs), NOT for registering the jobs (use nightly-start), and NOT for changing what a nightly job may do (edit .claude/rules/nightly.md).'
---

The digest is the one thing a person reads in the morning. It says what
needs them, what merged and what is waiting, with a link for each line.
`digest.md` is the record the jobs append to, but the person reads it as
`reports/dependency-updates.md` on GitHub, whose link reaches their phone
in the push notification:
<https://github.com/DEFRA/trade-imports-workspace/blob/main/reports/dependency-updates.md>.
Git keeps every morning's report in its history. This job reads, writes
the digest, commits the report and sends the notification only. The
report's own pull request in this workspace is the one change it makes:
it changes no repo and merges no other pull request.

It runs under [`.claude/rules/nightly.md`](../../rules/nightly.md), which
sets the window, the digest's format and the push notification. It runs on
weekday mornings, just after the window closes (see
[`config/nightly-jobs.json`](../../../config/nightly-jobs.json)), once the
other jobs have appended their sections. It only reads, apart from
committing the report to this workspace, which does not deploy, so it is
the one job that runs outside the window. It does not run at the weekend, when the
window is open and nobody reads it: Monday's digest covers everything from
Friday evening.

## Path conventions

Every path here is relative to the workspace root. Run Bash from there.

**Bash call hygiene** — one command per Bash call. Full rule table:
[`docs/agent-skills.md`](../../../docs/agent-skills.md) → "Bash call hygiene".

The digest date comes from `tim nightly window --json`, read in step 1.
When `result.open` is true, `<date>` is `result.digestDate`, the morning
the open window closes. When it is false, `<date>` is the date part of
`result.now`: today, the morning the last window closed, which is the date
every run in that window wrote to (see "The digest" in `nightly.md`).
`workareas/nightly/<date>/` is the window's folder.
Write anything you need to keep between steps there, never in a repo.

The report, `reports/dependency-updates.md`, is the one file this job
commits. It is overwritten each morning, so its GitHub link never changes.

## Run it in the main session

Run every step in the main session, from the cron prompt. Never hand the
job, or any step of it, to a subagent or a workflow, even when its 07:13
firing was missed and you start it late: a subagent may not have the
`PushNotification` tool, its push is not tied to the session's Remote
Control, and its Write of the digest can be refused as a report file. A late run says so at the top of the
digest and the report, with the time it ran.

The hooks refuse some commands outright. Use the forms in
[`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Commands the hooks
refuse", and write `digest.md`, the report and the pull request body with
the Read, Edit and Write tools, never through Bash.

## When to use

| Trigger | What to do |
|---|---|
| A cron prompt starting `[nightly:digest]` | Steps 1 to 12, unattended. Ask nothing |
| "run the nightly digest" in an attended session | Steps 1 to 10, reading the window in step 1 but not the kill switch. Skip the report in step 11 and the push notification in step 12 unless asked |

## Steps

### 1. Read the window and check the kill switch

Read the window first, for `<date>` (see "Path conventions") and so the
digest can say which window it covers:

```bash
tim nightly window --json
```

Then the kill switch:

```bash
tim nightly stopped --json
```

If `result.stopped` is true, write one line to the digest saying the
digest did not run and the reason from `result.reason`, as
[`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Writing to the digest"
says, then end the run. The stop file is a person's own act, so no report
or notification follows.

And the window's times, from `window` in the jobs config:

```bash
cat config/nightly-jobs.json
```

On a weekday morning `result.open` is false, and the window that has just
closed ran from `window.start` the evening before to `window.end` today. On
a Monday, with `window.weekends` true, it ran from `window.start` on
Friday. Note it as, for example, "Friday 21:00 to Monday 07:00". If
`result.open` is true, the digest was run by hand inside the window: say at
the top that the window is still open until `result.closesAt`, so the jobs
may not have finished.

### 2. List the repos to read

```bash
cat repos.json
```

Read every repo in its `repos` list, plus `trade-imports-workspace`. The
workspace is not in `repos.json`, but its own Dependabot opens pull requests
for tim and the GitHub Actions, so every read below includes it. Below,
`<repo>` is each of these in turn.

### 3. Open bot and nightly pull requests

For each repo, Dependabot's open pull requests:

```bash
gh pr list --repo DEFRA/<repo> --app dependabot --state open --json number,title,url,isDraft,updatedAt,body
```

The body's `Bumps <package> from <old> to <new>` line, or its
`Updates <package> from <old> to <new>` lines for a group, say which
packages it moves.

A Dependabot pull request is a security update when an alert in the
repo's alerts file (read it now, as step 6 says) has its number as
`dependabotUpdate.pullRequest.number`. Its alert is still open while it
is, so its line, wherever it goes in the digest, says `security update`
in place of its packages and versions, as the deps-fix job's lines do.
Never write its package or version anywhere in `digest.md`.

And the nightly jobs' own, which carry the `nightly` label:

```bash
gh pr list --repo DEFRA/<repo> --state open --label nightly --json number,title,url,isDraft,updatedAt,body
```

Keep one only when the first line of its body is `Raised by the nightly
<job> job.`, as "Marking a nightly pull request" in `nightly.md` says.
Leave out this job's own report pull requests, on
`chore/EUDPA-802-digest-*` in this workspace: step 11 replaces them. One
with the label and not that line, or that line and not the label, is a
person's. Never go by the author: the nightly session signs in to GitHub as
a person.

For each pull request, read its checks:

```bash
gh pr checks <number> --repo DEFRA/<repo> --json name,bucket,link
```

`bucket` is `pass`, `fail`, `pending`, `skipping` or `cancel`.

Sort each one into the digest. Take the first row that matches:

| What you see | Where it goes |
|---|---|
| A Dependabot pull request for a package an open changelog-driven pull request moves in the same repo | "Waiting", with the link of the changelog-driven pull request: Dependabot closes its own once that one merges |
| A Dependabot pull request for a package and major a parked upgrade that waits on something named covers (step 9): a blocker release, a hold or a ticket | "Waiting", with what the parked entry waits on: the changelog-driven job takes the package up by itself once that clears, and Dependabot closes its own then |
| A person's: a pull request with only one of the two nightly marks | "Needs you", as theirs to merge or close: no job merges a person's pull request |
| A draft | "Needs you", with the one thing its description says a person must decide |
| Ready, every check green | "Waiting", as ready to merge for the job that owns it: the changelog-driven job for its own pull requests, the deps-fix job for `ci-is-enough` Dependabot ones and its own. No job merges a Dependabot pull request with a `changelog-driven` package: the changelog-driven job raises its own for that package |
| Ready, a check red, and the job that owns it says in its latest section (step 9) that it is fixing it, with push cycles left | "Waiting", naming the red check, the job and the cycles used |
| Ready, a check red or failing, otherwise | "Needs you", naming the red check and its link: no job can fix it mechanically |
| Ready, checks still running | "Waiting" |
| Open more than 7 days with no update | "Needs you", as stale |

### 4. Red `main` builds

For each repo from step 2:

```bash
gh run list --repo DEFRA/<repo> --branch main --limit 10 --json workflowName,conclusion,status,createdAt,updatedAt,url,event,headSha,databaseId,attempt
```

Take the newest completed run of each workflow. A workflow whose newest
completed run concluded `failure`, `timed_out` or `startup_failure` is red.
A `cancelled` run alone is not: GitHub cancels a run when a newer one
supersedes it, so look at the next one back.

Leave out the `Publish Hot Fix` workflow (`publish-hotfix.yml`, event
`workflow_dispatch`). It is started by hand, and `cdp-build-action`'s
`build-hotfix` refuses to run on `main`, so a run started on `main` fails by
design and says nothing about `main`'s health. See
[`docs/best-practices/github-actions.md`](../../../docs/best-practices/github-actions.md)
§10.

Leave out every run whose `event` is `workflow_run` or `pull_request`.
GitHub records a `workflow_run` run with branch `main` and `main`'s sha
whichever pull request's build started it, so the E2E workflows' runs on
this list are pull requests' runs, not `main`'s. Only a `push` or
`schedule` run says anything about `main`, or a `workflow_dispatch` run
whose log reads exactly `Workspace ref: main`.

Label each red workflow before you list it. A red `E2E Tests` run on
`trade-imports-ins-tests` `main` is "rerun", not "broken", when it follows a
paired merge:

1. List the tests-repo pull requests that merged in the 2 hours before the
   red run started:

   ```bash
   gh pr list --repo DEFRA/trade-imports-ins-tests --state merged --search "merged:>=<run start less 2 hours>" --json number,headRefName,mergedAt,url
   ```

2. For each one, find a service pull request on the same branch name that
   merged too. Cross-repo branches share one name (CLAUDE.md rule 2):

   ```bash
   gh search prs --owner DEFRA --head <headRefName> --merged --json repository,number,url,closedAt
   ```

   Keep only the results whose repository is in step 2's list.

3. For each service it finds, read the service's `Publish` run for that
   merge:

   ```bash
   gh run list --repo DEFRA/<service> --branch main --workflow Publish --limit 5 --json conclusion,createdAt,updatedAt,url
   ```

4. If the service's `Publish` run finished after the red E2E run started,
   the E2E run pulled the old `:latest` image. Label it "rerun", with the
   two pull requests' links, and say to rerun it with
   `gh run rerun <run id> --repo DEFRA/trade-imports-ins-tests`. Do not rerun
   it yourself: this job changes nothing but its report.

A red `Publish` run on `main` is "rerun", not "broken", when a rerun fixes
it, as "A Publish run a rerun fixes" in `nightly.md` says: such as an image
tag that already exists because two merges raced for one version. Read its
failed log:

```bash
gh run view <run id> --repo DEFRA/<repo> --log-failed
```

| The red Publish run | Where it goes |
|---|---|
| A rerun fixes it, and `attempt` is 1: no job has rerun it | "Waiting", as "rerun", with the run's link: the next deps-fix run reruns it. Never "Needs you", and never ask a person to rerun it |
| A rerun fixes it, and `attempt` is 2 or more: it failed again after a rerun | "Broken", as below |
| It failed on the code | "Broken", as below |

Every other red workflow is "broken". List each in "Needs you", with the
run's link and the first failing job's name. Read the failing job's name
from:

```bash
gh run view <run id> --repo DEFRA/<repo> --json jobs --jq '.jobs[] | select(.conclusion == "failure") | .name'
```

A "rerun" goes in "Waiting", not "Needs you": the next paired merge or a
rerun clears it.

### 5. Holds and cross-repo sets waiting

```bash
tim deps holds --json
```

List each hold in "Waiting": the package, the versions held, the repos and
what it clashes with.

### 6. Security alerts

"Dependabot security updates" in `nightly.md` says how each alert's fix
reaches `main`. This step reports every repo's open alerts as counts, and
lists the ones no route has taken.

Each repo's generated Dependabot config ignores every version update of a
cross-repo set member, but lets its security updates through. A security
pull request for a set member lands in one repo only, and the set moves in
every repo at once, on one branch name. So it must not be merged alone, and
a person decides how the set moves. A hold blocks security updates inside
its range too, so no pull request comes for a held version at all.

For each repo from step 2, read its open alerts, with the pull request
Dependabot raised for each, into the window's folder. The file stays
there, and is never committed:

```bash
gh api graphql -f query='query { repository(owner: "DEFRA", name: "<repo>") { vulnerabilityAlerts(states: OPEN, first: 100) { totalCount nodes { number createdAt securityVulnerability { severity package { name } firstPatchedVersion { identifier } advisory { ghsaId summary } } dependabotUpdate { pullRequest { number state url } error { title } } } } } }' > workareas/nightly/<date>/alerts-<repo>.json
```

A repo with Dependabot alerts turned off answers with an error: list it
under "Waiting" as "alerts off", and go on. An alert's link is
`https://github.com/DEFRA/<repo>/security/dependabot/<number>`.

**Counts.** For each repo, count the alerts by `severity` (`CRITICAL`,
`HIGH`, `MODERATE`, `LOW`) and take the oldest `createdAt`. Write them as
one table under "Security alerts" in step 10, a row per repo with any open
alert, its age in days:

```markdown
## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| routing-proxy | 0 | 2 | 5 | 4 | 36 days |
```

Then one line naming the repos with none. The table holds counts only, so
it goes in the report as it is.

**Open more than a week with no pull request.** An alert whose
`firstPatchedVersion` is set, whose `createdAt` is more than 7 days ago,
and whose `dependabotUpdate.pullRequest` is empty or not `OPEN`, goes
under "Needs you": the repo and the alert's link, ending "Dependabot
raised no pull request: take the fix by hand, or say why not." In
`digest.md` only, add `dependabotUpdate.error.title` when it is set: it
can name the package, so the report leaves it out. Leave out an alert a
line below already lists, and one whose `ghsaId` an audit allowlist entry
in step 8 covers.

**Set members and held packages.**

The packages to look for are the `members` of every set whose `scope` is
`cross-repo`, from:

```bash
cat config/dependency-sets.json
```

and every `package` in step 5's `tim deps holds --json`. A member with `*`,
such as `@playwright/*`, matches any package name it fits.

From each repo's alerts file, put every alert on one of those packages
under "Needs you": the repo, the package, the severity, the version that
fixes it (`firstPatchedVersion.identifier`, called `fixedIn` below) and
the alert's link. End the line with what a person decides: move the whole
set to `fixedIn` or later across every repo on one branch name, or, for a
held package, lift or narrow the hold. If a Dependabot security pull
request for the package is open (`dependabotUpdate.pullRequest`), name it
on the same line and say not to merge it alone. Alerts on other packages
with an open pull request are not listed here: step 3 lists those pull
requests, and the deps-fix job takes them first.

### 7. npm drift

```bash
tim deps drift --fetch --json
```

It fetches origin in each repo, then reads each repo's `package.json` at
`origin/main` and asks npm which packages have a newer release. Without
`--fetch` it reads `origin/main` as of the last fetch, which can be a day
old. It changes nothing else.

- `result.setsBehind`: list each cross-repo set in "Waiting", with the repos
  behind and the version each would move to. A set member a hold covers is
  waiting on the hold, not on readiness: say so.
- Newer means newer than the version each repo's `package-lock.json` at
  `origin/main` installs, so a release a caret range already installs is
  in neither list.
- `result.notTakenYet`: each newer release the jobs are not taking yet, one
  entry per package, version and reason, with its `repos`. `reason` says
  why, in plain English: held (the range and what it clashes with), inside
  the npm cooldown (the date it becomes installable and the job that then
  takes it), parked by the changelog-driven or cross-repo-sets job (its
  reason), a new major of a cross-repo set other than Node (a person
  moves it; the cross-repo-sets job moves a Node major), the npm
  version `packageManager` names (the cross-repo-sets job moves it with
  the Node set), or installable for less than `defaults.flagAfterDays`
  days in `config/dependency-sets.json`, naming the job that takes it.
- `result.worthFlagging`: each newer release that has been installable for
  `flagAfterDays` days or more, is not held and is not parked, so a job
  should have taken it and has not. A release tim cannot read (`cause`
  `unread`) is here too.
- tim knows nothing about pull requests. Before you write either list,
  check each entry against step 3's pull requests: a Dependabot pull request
  whose `Bumps` or `Updates` line moves the package in that repo, or a
  nightly one whose title names it. When one is open, the release is not
  taken yet because of it: move a `worthFlagging` entry to "Available, not
  taken yet", give the reason as `Pull request open: #<number>` with its
  link, and split the entry when only some of its repos have one.
- `result.repos`: add the totals of every repo's `counts` as one line, such
  as `Behind in 10 repos: 15 major, 47 minor, 30 patch.` Name a repo with
  `read: false` or `fetched: false` on that line: it had nothing to read,
  or was read from its local ref.

Every release, a major or not, is flagged once it has been installable
for `flagAfterDays` days with no pull request. A major is flagged by the
same rule, so "Worth flagging" replaces listing a major with no
Dependabot pull request after 14 days under "Needs you". A new major of a
cross-repo set stays in "Available, not taken yet", since no job takes
it: the cross-repo-sets job parks it and lists it under "Needs you"
itself. When "Worth
flagging" has any entry, add one line to "Needs you": `<count> releases
worth flagging: see Drift.`

Then read the Node set, which `tim deps drift` does not list because it
has no npm members:

```bash
tim deps node status --json
```

Step 7's drift already fetched every repo, so this reads `origin/main` as
it stands. Write a "Node" block at the end of "Drift" (see step 10):

- One line per repo: its Node, its base image tag and its npm, and
  `behind` with its `jump`, or "up to date". Name a repo with `read: false`
  and put one line under "Needs you": the cross-repo-sets job makes only
  security moves while a repo has no checkout or no pin to read.
- The target from `result.target`: its tag, Node and npm, and its
  `reason` when it skips the cooldown.
- Each release in `result.security.releases`, with
  `result.security.reason`. With `waitingForImage` set, list it under
  "Waiting" as "Node <node> security release, no base image yet, since
  <since>", and under "Needs you" instead once `since` is
  `flagAfterDays` days old or more.
- Each entry of `result.olderLines`: a security release on a lower major
  a repo still runs, with its `security.reason` and the repos on that
  major. With a `target`, the cross-repo-sets job moves them on that
  major, skipping the cooldown. With no `target`, list it under "Waiting"
  as "Node <node> security release, no base image yet, since <since>",
  and under "Needs you" once `since` is `flagAfterDays` days old or more.
- `result.major`, when there is one, with whether it is installable. A
  parked Node move from the cross-repo-sets state
  (`workareas/nightly/cross-repo-sets/state.json`, a `parked` entry whose
  `set` is `node`) goes under "Waiting" with its `kind` and its age from
  `since`, and under "Needs you" once it is
  `result.policy.parkedMajorFlagAfterDays` days old.
- When some repo is `behind` and the target has been installable for
  `flagAfterDays` days or more, or skips the cooldown, with no open
  cross-repo-sets pull request moving Node (step 3), put one line under
  "Needs you": the job should have moved it and has not.

Then, for each repo in `repos.json`, read the pins no bot moves and the
generated Dependabot config, one command at a time:

```bash
tim deps check <repo> --ref origin/main --json
```

```bash
tim deps dependabot <repo> --check
```

`tim deps check` exits 1 when it finds anything: put one line under
"Needs you" for each entry of `result.findings`, with the repo, its
`check`, `file`, `line` and `message`. `tim deps dependabot --check`
exits 1 when the repo's `.github/dependabot.yml` differs from what the
generator gives: put one line under "Needs you" naming the repo, for a
person to run `tim deps dependabot <repo> --write` and raise it. Leave
out a repo with no checkout.

### 8. Audit allowlist entries

Each Node repo's `audit-ci.jsonc` on `main` lists the advisories its
Security audit lets through until a date. The Node repos are those in
`repos.json` whose `stack` is `node`. Fetch each, then read the file from
`origin/main`, never the checkout, which may be on another branch:

```bash
git -C repos/<repo> fetch origin main --quiet
```

```bash
git -C repos/<repo> show origin/main:audit-ci.jsonc
```

A repo with no such file has nothing to list.

Each `allowlist` item is `{"<GHSA>": {"active", "notes", "expiry"}}`. For
each active one, take the GHSA, the expiry, the owner (after `Owner:` in
`notes`) and what blocks the fix (after `Fix blocked upstream:`, when
there):

| Expiry | Where it goes |
|---|---|
| On or after `<date>` | "Waiting": the repo, the GHSA, the expiry, the owner and what blocks the fix. The deps-fix job takes the fix once it installs, or renews the entry for 7 days while it cannot |
| Before `<date>` | "Needs you": the same, and that deps-fix neither took the fix nor renewed it, so the Security audit is red. A person decides: take the fix and remove the entry with `tim npm audit remove`, or renew it |

One GHSA across several repos is one line, naming each repo.

### 9. What the other jobs did

Read the window's digest, if it exists, with the Read tool:
`workareas/nightly/<date>/digest.md`. Step 10 rewrites the file, and the
Write tool refuses a file this session has not read.

Each run of another job appended a section headed with the job's name and
when the run started (`## deps-fix, Tuesday 21:13` and so on). Every
window holds several runs of each job, so read every section. Take every
pull request those sections say merged into "Merged", and every draft,
stop or ticket into "Needs you". When one pull request
appears in several runs' sections, its latest outcome counts. A stop for
a failed Publish run goes in "Needs you" only when the section says the
run failed again after its rerun, or failed on the code. One a job reran
green goes nowhere, and one no job has rerun goes in "Waiting" as
"rerun", as step 4 says. The
changelog-driven job's parked upgrades have no pull request. Read each
from the `parked` list in `workareas/nightly/changelog-driven/state.json`
with the Read tool, and sort it. Take the first row that matches:

| The parked entry | Where it goes |
|---|---|
| The reason "closed by a person" | "Needs you", with the reason it gives: a person refused it, and no job will retry it |
| Has `blockedBy` | "Waiting": the package, the target, the repos, and what it waits for: an installable `blockedBy.package` release whose range accepts `blockedBy.dependency` `blockedBy.mustAccept`. The changelog-driven job retries it by itself |
| Has `waitsOn`, or its reason names a hold or a ticket, such as "needs Spring Boot 4, held (EUDPA-852)" | "Waiting": the package, the target, the repos, and what it waits on: the hold (`waitsOn.hold`, with its range from step 5) and the ticket (`waitsOn.ticket`), or the hold and ticket its reason names. The changelog-driven job takes it up once the hold is lifted. It is not a decision, so it never goes under "Needs you" |
| Anything else: no `blockedBy` or `waitsOn`, and a reason that names no hold or ticket | "Needs you", with the reason it gives: no job will retry it |

Add the Dependabot group it blocks when it names one. A govuk-frontend
run cut short goes in "Needs you", naming which frontends are on which
version. A job that wrote no section did not
run in the window: say so in one line, unless `config/nightly-jobs.json`
has it turned off. A run that found the window closed writes nothing, so
the weekday-morning runs of the work jobs leave no section.

### 10. Write the digest

Write `workareas/nightly/<date>/digest.md` with the Write tool, in the
main session, in the format
[`.claude/rules/nightly.md`](../../rules/nightly.md) gives: the heading
with the date written out, a line naming the window it covers from step 1
(such as "Window: Friday 21:00 to Monday 07:00"), then "Needs you",
"Merged" and "Waiting", then
"Security alerts" from step 6 (alerts with no pull request and on set and
held packages go in "Needs you" too), then "Drift", then every job's own section
as it stands. Keep the other jobs'
sections word for word below yours. The Write tool creates the folder if
it does not exist. When this run started later than the cron's time, say
so on the window line, such as "Ran at 07:27: the 07:13 firing was
missed".

"Drift" holds two lists from step 7, then its totals line:

```markdown
## Drift

### Available, not taken yet

| Package | Version | Repos | Why not yet |
|---|---|---|---|
| audit-ci | 8.0.0 | 9 repos | Inside the 7-day npm cooldown: 8.0.0 is installable from 23 December 2026. It is then for the changelog-driven job. |
| stylelint | 18.2.0 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Held at 18.x since 19 November 2026, as it clashes with stylelint-config-gds. |
| npm | 12.2.3 | 4 repos | It is the npm version packageManager names. The cross-repo-sets job moves it with the Node set, as tim deps node status gives it. |
| sass-embedded | 1.109.0 | ins-administration | Pull request open: #23 <link> |

### Worth flagging

| Package | Version | Repos | Why |
|---|---|---|---|
| dotenv | 17.4.0 | defra-id-stub | Installable since 4 December 2026, 12 days ago, and not taken yet. It is for the deps-fix job, from Dependabot's pull request. |

Behind in 10 repos: 15 major, 47 minor, 30 patch.

### Node

- Target: 3.2.13-node26.15.1 (Node 26.15.1, npm 11.21.3). nodejs.org marks 26.15.0 as a security release, so it skips the cooldown.
- Security release: 26.15.0.
- Behind: tim and 9 repos on 26.13.1 (minor); ins-administration on 24.22.3 (major, changelog-driven).
- Major: none.
```

Give a list of more than 5 repos as a count, such as "9 repos". When
"Worth flagging" has no entry, write `Nothing.` under its heading instead
of the table. "Available, not taken yet" does the same when it is empty.
Copy each reason as tim gives it, dates included: tim writes them in
GOV.UK style, such as 23 December 2026.
A reason in "Drift" never says that a release fixes a security alert:
that stays in step 6's lines, which the report trims.

Each line names the repo, the pull request or run number, what it is, and
its link. "Needs you" lines end with the one thing a person must decide.

"Needs you" holds only lines where a person has a real choice that the
jobs cannot make: a draft; a red check no job can fix mechanically; a
broken `main`; a parked upgrade that waits on nothing named, or one a
person closed; an alert with no fix the jobs can take; a person's own pull
request; and the other cases the steps above send there, each because no
job will clear it by itself. Anything whose outcome the jobs already know
goes under "Waiting" with what it waits for, never under "Needs you" and
never as "Decide: ...". That covers a parked upgrade waiting on anything
named: a blocker release, a hold or a ticket, with the Dependabot pull
requests for the same package (sass 2 waiting on a vite release whose
peer range accepts it, or a Spring Cloud major waiting on the Spring Boot
hold and EUDPA-852, say). It also covers a red check a job is still
fixing, a release inside the cooldown, a merge waiting for the next
window, and a Publish run a rerun fixes, which a job reruns. If the digest
can already say what will happen, it does not ask.
A window with nothing to report still gets a digest that says so under each
heading.

### 11. Commit the report

Write `digest.md` to `reports/dependency-updates.md` and merge it into this
workspace's `main`, as "The report" in `nightly.md` says. `main` takes no
direct push: its ruleset asks for a pull request whose required checks
(the E2E shards and the smoke run) are green, on a branch up to date with
`main`. So the report goes through its own nightly pull request, on
`chore/EUDPA-802-digest-<date>`, called `<branch>` below. The workspace
does not deploy, so there is no Publish run or settle to wait for.

1. **Check the checkout.** Note the branch the workspace is on, to put it
   back in 9:

   ```bash
   git branch --show-current
   ```

   Then check it has no changes, as
   [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Before you switch a
   checkout's branch" says. Untracked files under `workareas/` do not
   count:

   ```bash
   git status --porcelain --untracked-files=no
   ```

   If it prints anything, leave the checkout alone, note
   `Report not committed: the workspace checkout has changes`, and go on
   to step 12. Never stash, reset or delete the changes.

2. **Close an earlier morning's report pull request.** Today's report
   replaces it. List the open nightly pull requests:

   ```bash
   gh pr list --repo DEFRA/trade-imports-workspace --state open --label nightly --json number,headRefName,url,body
   ```

   Close each whose `headRefName` starts with `chore/EUDPA-802-digest-`
   and is not `<branch>`, and whose body's first line is
   `Raised by the nightly digest job.`:

   ```bash
   gh pr close <number> --repo DEFRA/trade-imports-workspace --delete-branch --comment "Replaced by the report for <date>."
   ```

   Job step 3 leaves these out of the digest, so nothing lists a closed
   pull request as open.

3. **Make the branch.** Fetch `main`:

   ```bash
   git fetch origin main --quiet
   ```

   Then check whether an earlier run this morning pushed `<branch>`:

   ```bash
   git ls-remote --heads origin <branch>
   ```

   When it prints nothing, start the branch from `main`:

   ```bash
   git checkout -B <branch> origin/main
   ```

   When it prints a line, fetch that branch and add this run's commit on
   top of it, so the push needs no force:

   ```bash
   git fetch origin <branch> --quiet
   ```

   ```bash
   git checkout -B <branch> origin/<branch>
   ```

4. **Write the report** from this morning's `digest.md` and nothing else.
   Read `reports/dependency-updates.md` with the Read tool, then overwrite
   it with the Write tool. In order, it holds:

   | Part | What it holds |
   |---|---|
   | Heading | `# Nightly digest, <date written out>`, the window it covers, and the late-run note from step 10 when there is one. A "Push not delivered" line from step 12 goes here too |
   | Needs you (count) | `## Needs you (<count>)`, then every line of the digest's "Needs you", with every link the digest gives it and, when the digest names one, the decision at the end |
   | Merged (count) | `## Merged (<count>)`, then each pull request with its link, merge policy, versions, merge time and whether it was deployed to dev |
   | Waiting | Every line of the digest's "Waiting", each with its links: sets, holds, allowlist entries, packages in the cooldown, and the closing line about alerts and red `main` builds |
   | Security alerts | The digest's "Security alerts" table and its line of repos with none, as they are: counts only |
   | Drift | The digest's "Drift" as step 10 lays it out: `### Available, not taken yet` and `### Worth flagging`, each a table of package, version, repos and reason, or `Nothing.`, then the one totals line |
   | Job runs (count) | `## Job runs (<count>)`, then each job's section folded under its own `<details>` block, in the digest's order. The section's heading becomes the block's `<summary>`, such as `changelog-driven, Wed 21:26`. Leave a blank line after `</summary>` and before `</details>`, or GitHub shows the Markdown inside as plain text |

   Leave nothing in the digest out of the report, and add nothing the
   digest does not say, with one exception. This workspace is public, and
   open Dependabot alerts are visible only to a repo's admins, so a step 6
   line keeps only the repo, the alert's link and the decision: never the
   package, severity, advisory summary, fixed-in version or Dependabot
   error. Those stay in `digest.md`, which is not committed. A security
   update's line, in "Merged", "Waiting" or "Needs you", says
   `security update` and never its packages or versions: check each one
   against the alerts files before you write it. The "Security
   alerts" table is counts only, so it goes in whole. Shorten a repo's name by dropping
   `trade-imports-` in the text, never in a link. Link a pull request the
   job runs repeat once, under "Needs you" or where it first appears, not
   in every run.

5. **Commit and push** the report, and nothing else:

   ```bash
   git add reports/dependency-updates.md
   ```

   ```bash
   git commit -m "chore(EUDPA-802): nightly digest for <date>"
   ```

   ```bash
   git push -u origin <branch>
   ```

   When `git commit` finds nothing to commit, the branch already holds
   this report: go on to 6 without pushing.

6. **Raise the pull request**, unless one is already open on `<branch>`:

   ```bash
   gh pr list --repo DEFRA/trade-imports-workspace --head <branch> --state open --json number,url
   ```

   Raise it as [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md)
   "Raising a pull request" says, with the body in
   `workareas/nightly/<date>/report-pr-body.md`, written with the Write
   tool. Its first line is exactly:

   ```text
   Raised by the nightly digest job.
   ```

   Then what, why and checks, as
   [`docs/best-practices/pull-requests.md`](../../../docs/best-practices/pull-requests.md)
   says: this morning's digest, written to the report. Open it ready, not
   as a draft, with the title `chore(EUDPA-802): nightly digest for <date>`.

7. **Wait for the checks** with the "New checks after a push" loops in
   [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Waiting": for a
   new pull request, start at the loop that waits for the checks to be
   listed. The required checks start the stack, so they take about 30
   minutes. This job has nothing else to do, so wait in the foreground, at
   most 9 minutes a call, as "Waiting" says, and never end the turn while
   a wait runs.

8. **Merge on green.** Read the checks:

   ```bash
   gh pr checks <number> --repo DEFRA/trade-imports-workspace --json name,bucket,link
   ```

   When every check's `bucket` is `pass` or `skipping`, merge it:

   ```bash
   gh pr merge <number> --repo DEFRA/trade-imports-workspace --squash --delete-branch
   ```

   When the merge is refused because the branch is behind `main`, bring
   it up to date once, wait again as 7 says, from the loop that waits for
   the head commit to change, and merge once more:

   ```bash
   gh pr update-branch <number> --repo DEFRA/trade-imports-workspace
   ```

   When every check is green, the branch is up to date and the merge is
   still refused with "the base branch policy prohibits the merge", do as
   "Merge policy" in `nightly.md` says, once: on `<branch>`, push an empty
   commit, wait again as 7 says and merge once more:

   ```bash
   git commit --allow-empty -m "chore(EUDPA-802): rerun the checks for the nightly digest"
   ```

   ```bash
   git push origin <branch>
   ```

   A red check, a check still pending at the wait's deadline, or a merge
   refused a second time leaves the pull request open. Note
   `Report not merged: <the reason, in a few words>. <pull request link>`
   for step 12.

9. **Put the checkout back** on the branch noted in 1, whatever happened
   in 3 to 8:

   ```bash
   git checkout <branch noted in 1>
   ```

   When 8 merged the pull request, delete the local branch too. A squash
   merge leaves its commits off `main`, so `-d` refuses it:

   ```bash
   git branch -D <branch>
   ```

Never end the run without saying the report did not merge. Until it does,
the report on GitHub still shows the last morning that merged.

### 12. Send the push notification

Send one push notification with the `PushNotification` tool, in the main
session. One line, under 200 characters, leading with what needs a
person, ending with the report's link:

```text
Nightly: 6 need you (puppeteer 26 x3, ins-tests ZAP), 5 merged. https://github.com/DEFRA/trade-imports-workspace/blob/main/reports/dependency-updates.md
```

When the report did not merge, put step 11's note in place of the link:
it carries the pull request's link, such as `Report not merged: E2E red.
https://github.com/DEFRA/trade-imports-workspace/pull/440`. When it was not
committed at all, end with the digest's path instead, such as
`Report not committed: the workspace checkout has changes.
workareas/nightly/2026-12-10/digest.md`.

Then read the tool's result. A phone push needs Remote Control on in this
session (see `nightly-start` step 3):

| The result | What it means | What to do |
|---|---|---|
| Contains "Mobile push requested" | Sent to the phone | Done |
| "Terminal notification sent. Mobile push not sent (Remote Control inactive)." or "Mobile push not sent (Remote Control inactive)." | Not sent: the desktop notification is all, and a headless Mac never shows it | Wait 2 minutes in the foreground, then send it once more |
| "Push not sent — mobile push is disabled in /config." | Not sent | Wait 2 minutes in the foreground, then send it once more. A person fixes it in `/config` (see `nightly-start` step 3) |
| "Not sent — this terminal is active, ..." | Not sent | Wait 2 minutes in the foreground, then send it once more |
| An error | Not sent | Wait 2 minutes in the foreground, then send it once more |
| The tool is missing | Not sent, and waiting cannot fix it | Do not retry. Go straight to the next row |
| Still not sent | Not sent | Add `Push not delivered: <the result>` as the first line under the heading of `digest.md` (the Edit tool), commit the report again through step 11, 1 to 9, as a second pull request, and end the run. Send no second push: if that commit does not merge either, the line stays in `digest.md` and the report's pull request |

Wait the 2 minutes with one foreground Bash call, never in the background,
because the job has nothing else to do and must not end its turn:

```bash
end=$(( $(date +%s) + 120 )); until [ "$(date +%s)" -ge "$end" ]; do sleep 10; done
```

Never retry more than once, and never treat a result without "Mobile push
requested" as sent. No other job sends a notification.

## What this job never does

Everything `.claude/rules/nightly.md` bans, and also, because this job only
reads apart from its report:

- switch a branch, commit, push, open, update, comment on, close or merge
  a pull request, other than the report's own in this workspace (step 11)
- rerun or cancel a workflow run: it lists a Publish run a rerun fixes
  under "Waiting", for the next deps-fix run to rerun
- write anywhere but `workareas/nightly/<date>/` and
  `reports/dependency-updates.md`
- put anything in the report that `digest.md` does not say, or a
  Dependabot alert's package, severity, summary or fixed-in version
- hand any step to a subagent or a workflow
- write the digest, the report or a pull request body through Bash
