---
name: nightly-digest
description: 'The nightly digest job: read what needs a person across every repo in repos.json and DEFRA/trade-imports-workspace, and write it to workareas/nightly/<yyyy-mm-dd>/digest.md, then send one push notification. It lists open Dependabot and nightly pull requests, red main builds (a red tests-repo main right after a paired service merge is "rerun", not "broken"), the holds and cross-repo sets waiting, open security alerts on a cross-repo set member or a held package (which must not be fixed in one repo alone), npm drift from tim deps drift and the audit allowlist entries on main, and summarises what the other nightly jobs did in the out-of-hours window that has just closed (the whole weekend on a Monday). It changes no repo, merges nothing and pushes nothing. Triggers: "[nightly:digest]", "run the nightly digest", "write the nightly digest". NOT for fixing or merging a pull request (that is the deps-fix and changelog-driven jobs), NOT for registering the jobs (use nightly-start), and NOT for changing what a nightly job may do (edit .claude/rules/nightly.md).'
---

The digest is the one thing a person reads in the morning. It says what
needs them, what merged and what is waiting, with a link for each line.
This job reads and writes the digest only. It changes no repo, opens and
merges no pull request, and pushes nothing, so it is the job that proves
the session and its crons work before any job that merges is turned on.

It runs under [`.claude/rules/nightly.md`](../../rules/nightly.md), which
sets the window, the digest's format and the push notification. It runs on
weekday mornings, just after the window closes (see
[`config/nightly-jobs.json`](../../../config/nightly-jobs.json)), once the
other jobs have appended their sections. It only reads, so it is the one
job that runs outside the window. It does not run at the weekend, when the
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

## When to use

| Trigger | What to do |
|---|---|
| A cron prompt starting `[nightly:digest]` | Steps 1 to 11, unattended. Ask nothing |
| "run the nightly digest" in an attended session | Steps 1 to 10, reading the window in step 1 but not the kill switch. Skip the push notification in step 11 unless asked |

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
digest did not run and the reason from `result.reason`, then end the run.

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

And the nightly jobs' own, which carry the `nightly` label:

```bash
gh pr list --repo DEFRA/<repo> --state open --label nightly --json number,title,url,isDraft,updatedAt,body
```

Keep one only when the first line of its body is `Raised by the nightly
<job> job.`, as "Marking a nightly pull request" in `nightly.md` says. One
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
| A draft | "Needs you", with the one thing its description says a person must decide |
| Ready, every check green | "Waiting", as ready to merge for the job that owns it: the changelog-driven job for its own pull requests, the deps-fix job for `ci-is-enough` Dependabot ones and its own. No job merges a Dependabot pull request with a `changelog-driven` package: the changelog-driven job raises its own for that package |
| Ready, a check red or failing | "Needs you", naming the red check and its link |
| Ready, checks still running | "Waiting" |
| Open more than 7 days with no update | "Needs you", as stale |

### 4. Red `main` builds

For each repo from step 2:

```bash
gh run list --repo DEFRA/<repo> --branch main --limit 10 --json workflowName,conclusion,status,createdAt,updatedAt,url,event,headSha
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
   it yourself: this job changes nothing.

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

### 6. Security alerts on set and held packages

Each repo's generated Dependabot config ignores every version update of a
cross-repo set member, but lets its security updates through. A security
pull request for a set member lands in one repo only, and the set moves in
every repo at once, on one branch name. So it must not be merged alone, and
a person decides how the set moves. A hold blocks security updates inside
its range too, so no pull request comes for a held version at all.

The packages to look for are the `members` of every set whose `scope` is
`cross-repo`, from:

```bash
cat config/dependency-sets.json
```

and every `package` in step 5's `tim deps holds --json`. A member with `*`,
such as `@playwright/*`, matches any package name it fits.

For each repo from step 2, read its open Dependabot alerts:

```bash
gh api "repos/DEFRA/<repo>/dependabot/alerts?state=open&per_page=100" --jq '.[] | {package: .dependency.package.name, fixedIn: .security_vulnerability.first_patched_version.identifier, severity: .security_advisory.severity, summary: .security_advisory.summary, url: .html_url}'
```

A repo with Dependabot alerts turned off answers with an error: list it
under "Waiting" as "alerts off", and go on.

Put every alert on one of those packages under "Needs you": the repo, the
package, the severity, the version that fixes it (`fixedIn`) and the
alert's link. End the line with what a person decides: move the whole set
to `fixedIn` or later across every repo on one branch name, or, for a held
package, lift or narrow the hold. If a Dependabot security pull request for
the package is open (step 3), name it on the same line and say not to merge
it alone. Leave alerts on other packages out: Dependabot raises their
security pull requests, and step 3 lists those.

### 7. npm drift

```bash
tim deps drift --fetch --json
```

It fetches origin in each repo, then reads each repo's `package.json` at
`origin/main` and asks npm which packages have a newer release. Without
`--fetch` it reads `origin/main` as of the last fetch, which can be a day
old. It changes nothing else. A repo with `fetched: false` was read from its
local ref: say so on its "Drift" line.

- `result.setsBehind`: list each cross-repo set in "Waiting", with the repos
  behind and the version each would move to. A set member a hold covers is
  waiting on the hold, not on readiness: say so.
- `result.repos`: add a short "Drift" section with one line per repo: its
  `counts` of major, minor and patch moves. Name the majors. A repo with
  `read: false` gets a line saying it had nothing to read.
- npm refuses a release under 7 days old in every repo, and Dependabot waits
  the same, so a move proposed here is not yet late. A major that has no
  Dependabot pull request open after 14 days goes in "Needs you".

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

Read the window's digest if it exists:

```bash
cat workareas/nightly/<date>/digest.md
```

Each run of another job appended a section headed with the job's name and
when the run started (`## deps-fix, Tuesday 21:13` and so on). Every
window holds several runs of each job, so read every section. Take every
pull request those sections say merged into "Merged", and every draft,
stop, ticket or parked upgrade into "Needs you". When one pull request
appears in several runs' sections, its latest outcome counts. The
changelog-driven job's parked upgrades have no pull request: list each
with the reason it gives, and the Dependabot group it blocks when it
names one. A govuk-frontend run cut short goes in "Needs you", naming
which frontends are on which version. A job that wrote no section did not
run in the window: say so in one line, unless `config/nightly-jobs.json`
has it turned off. A run that found the window closed writes nothing, so
the weekday-morning runs of the work jobs leave no section.

### 10. Write the digest

Write `workareas/nightly/<date>/digest.md` in the format
[`.claude/rules/nightly.md`](../../rules/nightly.md) gives: the heading
with the date written out, a line naming the window it covers from step 1
(such as "Window: Friday 21:00 to Monday 07:00"), then "Needs you",
"Merged" and "Waiting", then
"Drift", then every job's own section as it stands. Keep the other jobs'
sections word for word below yours. Create the folder if it does not exist.

Each line names the repo, the pull request or run number, what it is, and
its link. "Needs you" lines end with the one thing a person must decide.
A window with nothing to report still gets a digest that says so under each
heading.

### 11. Send the push notification

Send one push notification with the `PushNotification` tool. One line,
under 200 characters, leading with what needs a person, for example:

```text
Nightly: 2 need you (ins-tests main broken, govuk-frontend 6.6.0 draft), 1 rerun, 0 merged. workareas/nightly/2026-11-26/digest.md
```

No other job sends one.

## What this job never does

Everything `.claude/rules/nightly.md` bans, and also, because this job only
reads:

- switch a branch, commit, push, open, update, comment on or merge a pull
  request
- rerun or cancel a workflow run
- write anywhere but `workareas/nightly/<date>/`
