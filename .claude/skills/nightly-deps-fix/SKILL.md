---
name: nightly-deps-fix
description: 'The nightly deps-fix job: work the open ci-is-enough Dependabot and nightly pull requests in every repo in repos.json and DEFRA/trade-imports-workspace until none is left or the out-of-hours window closes, as tim nightly window says. It takes Dependabot security pull requests first, and merges the green ones under the merge policy (one at a time across the repos that deploy, and there only while the window has 80 minutes left), fixes the red ones on Dependabot''s branch with mechanical changes only through one fixer subagent per repo, holds back the one package that breaks a group, writes and merges the allowlist entries a red Security audit needs (until the fix clears the npm cooldown, or 7 days at a time when no fix can be taken), takes allowlisted fixes once installable, refreshes a lockfile to take an alert''s fix Dependabot raised no pull request for, re-checks each hold, and appends a "## deps-fix" section to the window''s digest. Triggers: "[nightly:deps-fix]", "run the nightly deps-fix", "run deps-fix". NOT for govuk-frontend or a major (the changelog-driven job), except a major of a transitive npm dependency that every parent''s declared range already accepts, which is ci-is-enough, NOT for a set that moves across repos, such as Playwright, or Node with its DEFRA base image and the npm packageManager names (the cross-repo-sets job), NOT for writing the digest (nightly-digest) and NOT for changing what a nightly job may do (edit .claude/rules/nightly.md).'
---

Dependabot raises a pull request for every minor and patch, and most of
them need nothing but a merge. This job does that work out of hours, so a
person only sees the ones that need a decision. It takes the `ci-is-enough`
pull requests only. Majors and govuk-frontend are `changelog-driven`, and
another job owns them. A major of a transitive npm dependency, one no
`package.json` in the repo names, is the exception: when every parent's
declared range already accepts it, it is `ci-is-enough` and this job takes
it.

It runs under [`.claude/rules/nightly.md`](../../rules/nightly.md). That
file says what a job may and may never do, how a nightly pull request is
marked, what a mechanical change is, when to stop, how to hold back a
package, how to handle an advisory the Security audit fails on, and the
merge policy, including "One merge at a time in a repo that deploys". This
skill applies those sections in order. Where a step names a section, follow
that section as written.

## Path conventions

Every path here is relative to the workspace root. Run Bash from there.

**Bash call hygiene**: one command per Bash call. Full rule table:
[`docs/agent-skills.md`](../../../docs/agent-skills.md) → "Bash call hygiene".
The wait loops under "Waiting" are the one exception. The workspace hooks
refuse some commands outright, so use the forms in "Commands the hooks
refuse" below.

`<date>` is `result.digestDate` from `tim nightly window --json`, read when
the run starts (step 1), as "The digest" in `nightly.md` says.
`workareas/nightly/<date>/` is the window's folder. Write test output and
anything you need to keep between steps under
`workareas/nightly/<date>/deps-fix/`, never in a repo.

## Commands the hooks refuse

The workspace's hooks (`.claude/settings.json` and `.claude/hooks/`) refuse
these commands, and a nightly job never edits the hooks to get round them
(see "What a job never does" in `nightly.md`). Every nightly skill and
worker uses the allowed form instead. A refused command stalls nothing: it
fails, so change the command, never the hook.

| Refused | Why | Use instead |
|---|---|---|
| `&&` anywhere outside quotes, including `until A && B`, `[ .. ] && break` and `mkdir -p x && ...` | One command per Bash call | Separate Bash calls. In a wait loop, a nested `if` or `\|\|` only, as the loops under "Waiting" are written |
| Any script run through a shell: `bash x.sh`, `zsh x.zsh`, `sh`, `bash -c`, `eval`, `exec`, `nohup` | Arbitrary code | One background Bash call with the loop inline, or the Monitor tool |
| A script run by its path, when it is outside a repo, not committed or changed since the last commit, and `chmod` in any form | Write-then-execute guard | The same: inline loops only. Never write a wait, merge or evidence script |
| `python`, `python3`, `node`, `node -e`, `perl`, `ruby`, `deno`, `bun`, `tsx`, `osascript`, `php` | Interpreters are code | The Edit tool for text, `jq` for JSON, `tim ...` for tim (never `node tim/src/cli.js`) |
| `curl`, `wget` | Network | `tim deps versions <package or groupId:artifactId>` for releases, `gh api` for GitHub |
| A literal `/Users/<name>/` path | The permission matcher compares literal text | A path relative to the workspace root. For a file the harness names by an absolute path, use the Read tool |
| A test run piped into `tail`, `head` or `grep`: `npm test`, `npm run test*`, vitest, playwright, `mvn` | The pipe hides the exit code | Redirect to a log under the night folder (`> <log> 2>&1`), then read the log |
| Reading `.npmrc`, `.env*`, `credentials*` or `secrets*` | Secrets | `npm --prefix <dir> config get <key>`, or ask a person in the digest |
| `cd <dir>` and `git push` in one command | The push gate would check the wrong folder | `git -C <dir> push` |
| `git commit --no-verify`, `--amend` on a pushed commit | Commit safety | A new commit |
| `npx playwright test` | Use the project wrapper | The repo's own npm script |

Two more limits come from Claude Code itself, not this workspace:

- A foreground Bash call stops after 10 minutes. Run a longer wait in the
  background, or with the Monitor tool, as "Waiting" says.
- A subagent may not have the `PushNotification` tool, its push is not
  tied to the session's Remote Control, and its Write of a report-like
  file can be refused. So the digest job,
  and every append to the digest, runs in the main session (see "Writing
  to the digest").

Some text trips the hooks by accident: a `|`, `;` or `&` followed by the
path of a file that is new or changed, such as a markdown table row naming
a log, inside a `printf`, a heredoc or a grep alternation. Never write
digest or pull request text through Bash for this reason. Write it with the
Write or Edit tool. Search for one pattern per `grep` call.

## Writing to the digest

Every nightly skill writes its digest section this way, and so does the
one line a run writes when the kill switch is on:

1. Read `workareas/nightly/<date>/digest.md` with the Read tool.
2. If it exists, add your section after its last line with the Edit tool:
   `old_string` is the file's last few lines, enough to be unique, and
   `new_string` is the same lines followed by a blank line and your
   section. Leave every other line as it was.
3. If it does not exist, create it with the Write tool, holding only your
   section. The Write tool creates the folder.

Do it in the main session, never in a subagent. Never append with
`cat >>`, `printf`, `echo` or a heredoc: digest text holds tables, links
and `&`, which the hooks can refuse (see "Commands the hooks refuse").

## When to use

| Trigger | What to do |
|---|---|
| A cron prompt starting `[nightly:deps-fix]` | Steps 1 to 12, unattended. Ask nothing |
| "run the nightly deps-fix" in an attended session | Steps 1 to 12, but stop before each merge and each hold and ask. The window does not apply: a person is there |

## The queue

`nightly.md` says a job works its queue until the queue is empty or the
window closes. For this job the queue is every pull request step 4 finds,
Dependabot security pull requests first, then the allowlist entries and
lockfile refreshes in step 9, then the holds in step 10. There is
no limit on how many it merges, fixes or holds. The queue is empty when
every pull request has an outcome for this run: merged, a draft, held,
allowlisted, left for another job or a person, or `waiting` because its
checks were still running at the wait's deadline.

The jobs take turns, as "The window" in `nightly.md` says. When the only
work left is merges in the repos that deploy (no fixer running, nothing to
merge in a repo that does not deploy, steps 9 and 10 done), make one, finish
its waits and end the run: write every other green pull request in a repo
that deploys as `waiting`. The next firing takes them up.

## The window and the kill switch

Before each merge, each fixer you start, each push, each hold, each
allowlist entry and each hold re-check, read the window and the kill
switch:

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
| `result.hasMargin` is false, before a merge in a repo that deploys | Merge nothing more in the repos that deploy in this run. Carry on with the repos that do not deploy until the window closes |
| Otherwise | Carry on |

When a merge's waits run past the window, finish them anyway: the Publish
run, the deployment and the settle. Write every pull request still queued
as `waiting` in the digest. The next window takes it.

### The other nightly jobs

The jobs share this session, and a prompt that fires while another job
runs waits and starts when that job ends. This job fires every hour, and
the changelog-driven and cross-repo-sets jobs a few minutes after it, as
`config/nightly-jobs.json` sets. A firing outside the window finds it
closed and ends. Inside it, the three take turns, so the window and the
weekend are shared between them. The digest job fires on weekday mornings,
once the window has closed. Each run starts from what GitHub shows, so a
later run takes up whatever an earlier one left. The cron for docs is off
today.

"One merge at a time in a repo that deploys" holds across jobs, so before
each merge in a repo that deploys, do the cross-job check that section
gives, whichever job made the last merge. That check also finds a failed
Publish run or a missing deployment from an earlier run, and then this run
merges nothing in the repos that deploy.

## Before you switch a checkout's branch

This applies to every branch switch in this skill and in the fixers: the
workspace checkout and every `repos/<repo>`. Untracked files do not count:

```bash
git -C <checkout> status --porcelain --untracked-files=no
```

If it prints anything, leave that checkout alone and say so in the digest.
Never stash, reset or delete the changes.

## Raising a pull request

Every pull request this job raises (a hold, a lift, a hold re-check, an
allowlist entry, a renewal or an allowlist fix) carries both marks from "Marking a
nightly pull request" in `nightly.md`. The main run raises them all;
fixers never do.

1. Check the repo has the `nightly` label:

   ```bash
   gh label list --repo DEFRA/<repo> --search nightly --json name
   ```

   If it does not, create it:

   ```bash
   gh label create nightly --repo DEFRA/<repo> --description "Raised by a nightly job"
   ```

2. Write the body to `workareas/nightly/<date>/deps-fix/<repo>-<branch slug>-body.md`.
   Its first line is exactly:

   ```text
   Raised by the nightly deps-fix job.
   ```

   Then what, why and checks, as
   [`docs/best-practices/pull-requests.md`](../../../docs/best-practices/pull-requests.md)
   says.

3. Open it, adding `--draft` where the section you are following says
   draft:

   ```bash
   gh pr create --repo DEFRA/<repo> --base main --head <branch> --label nightly --title "<title>" --body-file <body file>
   ```

## Waiting

A foreground Bash call stops after 10 minutes. Every wait in this skill
uses the Monitor tool, or a Bash call with `run_in_background` that loops
until its condition holds. You are told when it ends. Do other work while
it runs: merge in a repo that does not deploy, or act on a fixer that has
returned. When there is none, wait in the foreground, as "The window" in
`nightly.md` says: the same loop with a deadline at most 9 minutes ahead,
run again until the wait's own deadline. Do not use the Monitor tool or a
background call for that wait: both leave the turn free to end. Never end
the run's turn while a wait or a fixer is running, or the next job's prompt
starts in the middle of this run.

`gh pr checks` and `gh run list` waits can each take longer than 10
minutes, so run them in the background too.

Write each loop as one Bash call, exactly in the form below: inline, with
no `&&` (use `||` or a nested `if`), and never in a script file. The hooks
refuse a loop with `&&` and any script run through `bash`, `zsh` or by its
path (see "Commands the hooks refuse"). Copy a loop and fill in its
placeholders. The one change allowed is for a foreground wait: set `end` to
the earlier of the loop's own deadline and now plus 540 seconds, so the
call ends before the 10-minute limit, and run it again until the loop's own
deadline. For the Publish run loop, which has no `end`, add
`if [ "$now" -ge <now plus 540> ]; then break; fi` before its `sleep`.
For a `timeout` command, give it at most 540 seconds.

Give each loop a way to end even when its condition never holds: a
deadline in epoch seconds, as every loop below has. When a loop ends at its
deadline, its condition did not hold, so act on that as each wait says.
These are the waits this skill needs:

- **New checks after a push or `gh pr update-branch`**: the head commit has
  changed and checks are listed. Note `headRefOid` before the update, or
  the commit you pushed. Until it changes, `gh pr checks` still shows the
  old commit's green checks. Wait at most 10 minutes for the new head:

  ```bash
  end=$(( $(date +%s) + 600 )); until [ "$(gh pr view <number> --repo DEFRA/<repo> --json headRefOid --jq .headRefOid)" != "<old headRefOid>" ] || [ "$(date +%s)" -ge "$end" ]; do sleep 20; done
  ```

  Then at most 10 minutes more until the new commit's checks are listed:

  ```bash
  end=$(( $(date +%s) + 600 )); until [ "$(gh pr checks <number> --repo DEFRA/<repo> --json name --jq length 2>/dev/null || echo 0)" -gt 0 ] || [ "$(date +%s)" -ge "$end" ]; do sleep 20; done
  ```

  If either ends at its deadline, the pull request is `waiting`: leave it
  for a later run. Otherwise wait in the background, at most 60 minutes,
  until no check is pending:

  ```bash
  end=$(( $(date +%s) + 3600 )); until [ "$(gh pr checks <number> --repo DEFRA/<repo> --json bucket --jq '[.[] | select(.bucket == "pending")] | length' 2>/dev/null || echo 1)" -eq 0 ] || [ "$(date +%s)" -ge "$end" ]; do sleep 30; done
  ```

  If it ends at its deadline with a check still pending, the pull request
  is `waiting`.

- **Checks to their end, with `gh pr checks --watch`**: the upgrade skills
  (`npm-upgrade` U8, `govuk-upgrade` U6) watch this way. Give it the same
  60-minute deadline with `timeout`, in the background:

  ```bash
  timeout 3600 gh pr checks <number> --repo DEFRA/<repo> --watch --interval 60
  ```

  Exit code 124 means the deadline passed with a check still pending: the
  pull request is `waiting`. Any other exit, read the checks with
  `gh pr checks <number> --repo DEFRA/<repo> --json name,bucket,link`. The
  nightly jobs use the "no check pending" loop above instead, after the
  head-commit loops.

- **The Publish run has finished**: the deadline counts from the pull
  request's `mergedAt`, read with `gh pr view` as step 6 says. The loop
  ends when the run completes, when no run has appeared 10 minutes after
  the merge, or 60 minutes after the merge. Run it in the background:

  ```bash
  merged=$(date -j -u -f %Y-%m-%dT%H:%M:%SZ "<mergedAt>" +%s); while :; do s=$(gh run list --repo DEFRA/<repo> --workflow publish.yml --commit <merge sha> --json status --jq '.[0].status // ""'); now=$(date +%s); if [ "$s" = completed ]; then break; fi; if [ -z "$s" ]; then if [ "$now" -ge $(( merged + 600 )) ]; then break; fi; fi; if [ "$now" -ge $(( merged + 3600 )) ]; then break; fi; sleep 30; done; echo "status=$s"
  ```

  Once `gh run list` shows the run's id, waiting on it directly also
  works, in the background, with the time left to the 60-minute deadline:

  ```bash
  timeout <seconds left> gh run watch <run id> --repo DEFRA/<repo> --exit-status
  ```

  Then read its `conclusion` and `databaseId` with `gh run list`, as above.
  A run that concluded `failure` may be one a rerun fixes, such as an
  image tag that already exists because two merges raced. Read its failed
  log:

  ```bash
  gh run view <run id> --repo DEFRA/<repo> --log-failed
  ```

  When "A Publish run a rerun fixes" in `nightly.md` says a rerun fixes
  it, and this is the run's first attempt, rerun it yourself, never asking
  a person, and wait with "A rerun Publish run has finished":

  ```bash
  gh run rerun <run id> --repo DEFRA/<repo> --failed
  ```

  A green rerun is a green Publish run: carry on. A run that never
  appeared or did not complete, one that failed on the code, or one that
  failed again after its rerun is a failed Publish run: merge nothing more
  in the repos that deploy for the rest of the window. In a repo that
  publishes without deploying, merge nothing more in that repo this run
  (step 6, sub-step 4).

- **A rerun Publish run has finished**: the same loop as "A rerun E2E run
  has finished" below, with the Publish run's id and the attempt it failed
  on, at most 60 minutes, in the background. Then read its `conclusion`
  with `gh run view <run id> --repo DEFRA/<repo> --json conclusion`. If it
  ends at its deadline, the rerun did not complete: a failed Publish run.

- **The dev deployment has appeared**: a commit to the service's file dated
  after the pull request's `mergedAt`. The 40 minutes in "One merge at a
  time in a repo that deploys" count from `mergedAt`, not from when the loop
  starts. Both dates are UTC ISO 8601, so they compare as text:

  ```bash
  end=$(( $(date -j -u -f %Y-%m-%dT%H:%M:%SZ "<mergedAt>" +%s) + 2400 )); until [[ "$(gh api "repos/DEFRA/cdp-app-deployments/commits?path=environments/dev/<folder>/<repo>.json&per_page=1" --jq '.[0].commit.committer.date')" > "<mergedAt>" ]] || [ "$(date +%s)" -ge "$end" ]; do sleep 30; done
  ```

  If it ends at its deadline with no newer commit, the deployment has not
  appeared: merge nothing more in the repos that deploy for the rest of the window.

- **A partner's branch image has published**: the "Publish Branch Image"
  run on the partner's new head has completed, at most 30 minutes, in the
  background:

  ```bash
  end=$(( $(date +%s) + 1800 )); until [ "$(gh run list --repo DEFRA/<repo> --workflow publish-branch.yml --commit <new headRefOid> --json status --jq '.[0].status // ""')" = completed ] || [ "$(date +%s)" -ge "$end" ]; do sleep 30; done
  ```

  Then read its `conclusion`:

  ```bash
  gh run list --repo DEFRA/<repo> --workflow publish-branch.yml --commit <new headRefOid> --json conclusion --jq '.[0].conclusion // ""'
  ```

  A run that never appeared, did not complete or did not conclude
  `success` means the image did not publish.

- **A rerun E2E run has finished**: the run's attempt is past the one you
  noted and its status is `completed`, at most 60 minutes, in the
  background:

  ```bash
  end=$(( $(date +%s) + 3600 )); until [ "$(gh run view <run id> --repo DEFRA/<repo> --json attempt,status --jq 'if .attempt > <old attempt> and .status == "completed" then "done" else "" end')" = done ] || [ "$(date +%s)" -ge "$end" ]; do sleep 30; done
  ```

  If it ends at its deadline, the pull request is `waiting`.

- **The 20-minute settle**: a background `sleep 1200`. In the foreground,
  note the settle's end in epoch seconds and run this, at most 9 minutes
  at a time, until that end:

  ```bash
  end=<the earlier of the settle's end and now plus 540>; until [ "$(date +%s)" -ge "$end" ]; do sleep 30; done
  ```

## Steps

### 1. First steps

Do "First, every run" in `nightly.md`: the window, then the kill switch,
then read `nightly.md` and this skill. In an unattended run, if the window
is closed, end the run and write nothing. An attended run skips the window
checks throughout. If the kill switch is on, write the one digest line
under this run's `## deps-fix` heading (step 12) and end the run.

### 2. List the repos and how each merges

```bash
cat repos.json
```

Work on every repo in its `repos` list, plus `trade-imports-workspace`,
whose own Dependabot opens pull requests for tim and the GitHub Actions.

Then find which repos deploy on merge. List the service files under
`environments/dev/` in `DEFRA/cdp-app-deployments`, once for each folder.
This is a read: never write to that repo (CLAUDE.md rule 3).

```bash
gh api repos/DEFRA/cdp-app-deployments/contents/environments/dev/public --jq '.[].name'
```

```bash
gh api repos/DEFRA/cdp-app-deployments/contents/environments/dev/protected --jq '.[].name'
```

A repo with a `<repo>.json` in either folder deploys, unless `nightly.md`
"One merge at a time in a repo that deploys" lists it as deployed by hand.
Note which folder, because step 6 reads its commits. Every other repo,
those deployed by hand included, merges on green without the deployment
and settle waits, and the cross-job check leaves it out.

Of those, note the ones that publish an image on merge, such as
`trade-imports-ins-tests`: the ones with `.github/workflows/publish.yml`
on `main`. Read it for each repo that does not deploy:

```bash
gh api repos/DEFRA/<repo>/contents/.github/workflows/publish.yml --jq .name
```

A 404 means the repo publishes nothing on merge.

For each repo that deploys, read
[`docs/testing/e2e-tests-cdp.md`](../../../docs/testing/e2e-tests-cdp.md)
"Runs by service". A repo with no run after a deployment skips the
20-minute settle.

### 3. Read the holds

```bash
tim deps holds --json
```

Keep the list. Step 4 needs it to classify, and step 10 re-checks each one.

### 4. List and classify the pull requests

For each repo, Dependabot's open pull requests:

```bash
gh pr list --repo DEFRA/<repo> --app dependabot --state open --json number,title,url,isDraft,headRefName,body
```

And the nightly jobs' own:

```bash
gh pr list --repo DEFRA/<repo> --state open --label nightly --json number,title,url,isDraft,headRefName,body
```

Keep one of these only when the first line of its body is `Raised by the
nightly deps-fix job.`. That and the label are the two marks "Marking a
nightly pull request" names. Never go by the author: this session signs in
to GitHub as a person. Leave the other jobs' pull requests to them, and a
person's to the person.

Before anything else, find every pull request that adds an audit
allowlist entry and lacks either nightly mark. List the files it changes:

```bash
gh pr diff <number> --repo DEFRA/<repo> --name-only
```

If `audit-ci.jsonc` is among them, read the diff and look for lines it
adds to that file:

```bash
gh pr diff <number> --repo DEFRA/<repo>
```

One that adds an entry to `audit-ci.jsonc` is a person's: never update,
fix or merge it. The digest lists it for a person.

Next, this job's own pull requests from earlier runs, with no `Bumps` or
`Updates` lines in the body: a hold, a lift, an allowlist entry, a renewal
or an allowlist fix. A draft
among them is left for a person, as in the table below. A non-draft goes
straight to the checks table after it, with no package classification.

Then read each repo's open Dependabot alerts, with the pull request
Dependabot raised for each, and keep them for this step and step 9:

```bash
gh api graphql -f query='query { repository(owner: "DEFRA", name: "<repo>") { vulnerabilityAlerts(states: OPEN, first: 100) { nodes { number createdAt vulnerableManifestPath securityVulnerability { package { name ecosystem } firstPatchedVersion { identifier } } dependabotUpdate { pullRequest { number state } error { errorType title } } } } } }' > workareas/nightly/<date>/deps-fix/<repo>-alerts.json
```

A Dependabot pull request is a security update when an alert's
`dependabotUpdate.pullRequest.number` is its number. The alerts file stays
in the night folder: never copy a package, severity or advisory from it
into a pull request, a commit or the report.

Read the packages a Dependabot pull request moves from its body: one
`Bumps <package> from <old> to <new>` line, or a line
`Updates <package> from <old> to <new>` for each package of a group. Fetch
the repo's checkout (`git -C repos/<repo> fetch origin`), read the pull
request's `headRefName` and, for each package:

```bash
tim deps policy <package> --from <old> --to <new> --repo <repo> --ref origin/<headRefName> --json
```

`--ref` makes tim read the parents' ranges from the pull request's own
lockfile. A major of a package no `package.json` in the repo names comes
back `ci-is-enough` when every parent in `result.parents` accepts it, and
this job takes it like any other `ci-is-enough` package (see "Merge
policy" in `nightly.md`). Note the parents and their ranges in its digest
line.

A GitHub Actions pull request is classified the same way, by the action's
name: `tim deps policy actions/upload-artifact --from v6 --to v7`. An
Actions major comes back `changelog-driven`, so this job leaves it to the
changelog-driven job, as it does an npm major. That job decides it from
the action's release notes.

A Docker or Compose pull request is one with `docker` or
`docker-compose` in its labels or branch (`dependabot/docker/...` or
`dependabot/docker_compose/...`), or `docker-images`, the
multi-ecosystem group's name, in its title or branch. Dependabot's
branch name for that group has not been seen on a real pull request
yet: when you meet the first one, put its branch name in the digest
under "Needs you", so a person writes its prefix here. It is classified
by each image it moves, as the image-tag row of
"Docker, Compose and Maven-set pull requests" in `nightly.md` says: read
`Bumps <image> from <old> to <new>`, or each `Updates <image> from <old>
to <new>` line of a group, and apply that row to each. The
`docker-images` multi-ecosystem group moves a Dockerfile and a Compose file
together: classify every image in it, and take the strictest. A
`changelog-driven` Docker or Compose pull request goes to the digest under
"Needs you", not to the changelog-driven job.

A Maven set's group pull request (its branch names the set, such as
`dependabot/maven/aws-sdk-...`) is classified package by package like any
group. When one member is `changelog-driven`, the whole group is: leave it
for the changelog-driven job, which takes the whole set on one branch.
Never split a member out of a set's group. "Hold back one package" does
not apply to it either: a hold on one member would split the set. A red
set's group that a mechanical fix does not turn green is left as a draft
for a person, as "When to stop" in `nightly.md` says.

Take the first row that matches:

| What you see | What to do |
|---|---|
| A diff that adds an `audit-ci.jsonc` entry, without both nightly marks | Leave it, draft or not. A person merges it, and the digest lists it |
| A draft | Leave it. A person decides it, and the digest lists it |
| Any package `held` | Comment `@dependabot recreate` once, so Dependabot rebuilds it without the held version. One digest line |
| A group whose every `changelog-driven` package is in `parked` in `workareas/nightly/changelog-driven/state.json` at the version the group moves it to | The changelog-driven job will not take it until a person acts or its blocker clears, so the group's `ci-is-enough` members are stuck. Follow "Hold back one package" in `nightly.md` for each parked package, with the parked major as the range (`13.x` for npm, `'[13.0.0,14.0.0)'` for Maven), the reason the parked entry gives, `--clashes-with` when it names one, and no failing test. Comment `@dependabot recreate` once the hold's pull requests merge. One digest line |
| Any package `changelog-driven`, a GitHub Actions major included, or govuk-frontend at any version | Leave it for the changelog-driven job, which takes that package on its own branch and recreates the group once it merges. One digest line |
| A security update for any other cross-repo set member | Leave it: the set's own move takes the fix in every repo on one branch name, as "Dependabot security updates" in `nightly.md` says. The digest lists it |
| A security update, every package `ci-is-enough` | Into the queue ahead of every version update, sorted by its checks below. For an npm pull request, first check each release it moves to is past the cooldown: `npm view <package> time --json`, whose `<new>` key is its publish time, more than `defaults.cooldownDays` days ago. One that is not is `waiting` until it is |
| Every package `ci-is-enough` | Into the queue, sorted by its checks below |

Then read the state and checks of each queued pull request, and of each of
this job's own non-draft pull requests from earlier runs:

```bash
gh pr view <number> --repo DEFRA/<repo> --json mergeStateStatus,mergeable,headRefOid
```

```bash
gh pr checks <number> --repo DEFRA/<repo> --json name,bucket,link
```

| State | Queue |
|---|---|
| At least one check listed, every check `pass` or `skipping`, and "E2E Tests" among them in a repo that has it | Green: step 6 |
| `mergeStateStatus` is `BEHIND`, checks green | Green, behind: step 6 updates it first |
| A check `fail` or `cancel` | Red: step 5 |
| Checks `pending` | Waiting: look again after each merge in step 6 |
| `mergeable` is `CONFLICTING` | Comment `@dependabot rebase` once in this run. Dependabot's rebase arrives as a new head: look again after each merge in step 6, and sort it again when it is no longer conflicting |

Write the queue to `workareas/nightly/<date>/deps-fix/queue.md`: one line
per pull request with its repo, number, link, packages and queue.

### 5. Start the fixers for the red ones

#### First, a red "E2E Tests" with a same-named partner

The E2E run tests each service on its branch image when that service's repo
has a branch of the same name and an image tagged with it, and on `:latest`
otherwise. Dependabot often gives a group the same branch name in several
repos, so a red "E2E Tests" may come from another repo's stale branch image,
not from this pull request. The run also checks out the workspace (tim)
and the performance tests at a branch of the same name when one exists.
Before a red "E2E Tests" on a Dependabot pull request goes to a fixer, do
this once per pull request in a run:

1. Find its partners: every other repo in step 2's list with an open
   Dependabot pull request on the same branch name.

   ```bash
   gh pr list --repo DEFRA/<other repo> --head <headRefName> --state open --app dependabot --json number,headRefOid,isDraft
   ```

   Sort each partner by how E2E reads its repo:

   | Partner | What E2E reads | What to wait for |
   |---|---|---|
   | A draft | Nothing changes: a person decides it | Leave it. One digest line naming it as a possible stale image |
   | A repo with `.github/workflows/publish-branch.yml` on `main`: the services and the tests repo | Its branch image | Its new head, then its "Publish Branch Image" run |
   | `trade-imports-workspace` or `trade-imports-performance-tests` | Its branch's source | Its new head only |
   | Any other repo, such as `trade-imports-schemas` or `trade-imports-plants-prototype` | Nothing by branch name | Leave it |

   Check for the workflow with:

   ```bash
   gh api repos/DEFRA/<other repo>/contents/.github/workflows/publish-branch.yml --jq .name
   ```

   With no partner left to act on, the failure is this pull request's own:
   on to the fixers.
2. For each partner left, read how far its head is behind `main`:

   ```bash
   gh api repos/DEFRA/<repo>/compare/main...<headRefName> --jq .behind_by
   ```

   If none is behind, the partners are current: on to the fixers. On each
   one more than 0 behind, read the window and the kill switch, note its
   `headRefOid`, then update it as "Updating a Dependabot branch" below
   says.
3. Wait for each updated partner's new head with the first loop of "New
   checks after a push" under "Waiting". For an image partner, then wait
   for its image with "A partner's branch image has published". A partner
   whose head never changes, or whose image did not publish green, leaves
   this pull request's failure unexplained: on to the fixers, with a digest
   line naming the partner.
4. Only now, with the partners current, act on this pull request. Read how
   far it is behind `main`, as in step 2. If it is behind, update it as
   "Updating a Dependabot branch" says: its new head starts its own
   "Publish Branch Image" and "E2E Tests", so watch its checks as "New
   checks after a push" says. Otherwise rerun its failed E2E run once. Find
   the run id in the check's summary, because the check's link is the
   Playwright report when the tests ran:

   ```bash
   gh api "repos/DEFRA/<repo>/commits/<headRefOid>/check-runs?check_name=E2E%20Tests&filter=latest" --jq '.check_runs[0].output.summary | capture("actions/runs/(?<id>[0-9]+)").id'
   ```

   Note its attempt:

   ```bash
   gh run view <run id> --repo DEFRA/<repo> --json attempt --jq .attempt
   ```

   Then rerun it:

   ```bash
   gh run rerun <run id> --repo DEFRA/<repo> --failed
   ```

   A rerun leaves the "E2E Tests" check red until the run finishes, so do
   not wait on `gh pr checks`. Wait with "A rerun E2E run has finished",
   then read the checks again with step 4's `gh pr checks`.
5. Green: the pull request joins step 6's queue. Still red: the failure is
   real, so it goes to a fixer with the new failing links.

The job commits nothing here, so this uses none of the pull request's 3
push-and-watch cycles. It runs once per pull request in a run: a second red
E2E goes straight to a fixer. Write one digest line for each partner
updated.

**Updating a Dependabot branch.** Dependabot does not rebase a branch
someone else has pushed to, so decide before asking. List the branch's
commit authors:

```bash
gh pr view <number> --repo DEFRA/<repo> --json commits --jq '[.commits[].authors[].login] | unique'
```

If every author is `dependabot[bot]`, comment once:

```bash
gh pr comment <number> --repo DEFRA/<repo> --body "@dependabot rebase"
```

Otherwise update it from `main`:

```bash
gh pr update-branch <number> --repo DEFRA/<repo>
```

#### Then start the fixers

Start one fixer subagent per service repo that has red pull requests, all
at once, so they work while step 6 merges. Each fixer follows
[`references/REPO_FIXER.md`](references/REPO_FIXER.md) and works only in
its own `repos/<repo>` checkout. Never run two fixers in one repo at once.
Start it as a `general-purpose` Task, with a prompt that begins:

```text
Follow the instructions in .claude/skills/nightly-deps-fix/references/REPO_FIXER.md.

**Workspace root:** the folder this session runs in
**Repo:** <repo>
**Mode:** red
**Pull requests:** <number> <headRefName> <link of each failing check>, one pull request per line
**Night folder:** workareas/nightly/<date>/deps-fix/
```

Each failing check's link comes from step 4's `gh pr checks` and holds the
Actions run id the fixer reads the log from. A red "E2E Tests" check links
to the Playwright report instead, so pass the run's link
(`https://github.com/DEFRA/<repo>/actions/runs/<run id>`), with the run id
read from the check's summary as the partner check above does before a
rerun.

A fixer never merges, never comments on or raises a pull request and never
touches the workspace checkout. It returns one JSON line per pull request,
as its reference says.

#### The workspace's own red pull requests

Fix these in this run, not in a fixer, because the holds in step 7 need the
workspace checkout. Do not follow `REPO_FIXER.md` here: it keeps fixers out
of the workspace checkout. For each pull request in turn:

1. Do "Before you switch a checkout's branch" for `.`, and note the branch
   it is on.
2. Read why it is red from each failing check's link: the run id is the
   number after `/runs/`.

   ```bash
   gh run view <run id> --repo DEFRA/trade-imports-workspace --log-failed
   ```

   Write the log to `workareas/nightly/<date>/deps-fix/workspace-<number>-ci.log`
   and read it.
3. Check out Dependabot's branch: `git fetch origin <headRefName>`, then
   `git checkout <headRefName>`, then `git merge --ff-only origin/<headRefName>`.
   A refused fast-forward is someone's work: leave it and write a draft line.
4. For a tim pull request, reproduce it. `npm ci` needs the shell inside
   `tim`, so run `cd tim`, then `npm ci`, then `cd ..`, each as its own
   call. Then run the failing script, such as
   `npm --prefix tim test`, with its output in
   `workareas/nightly/<date>/deps-fix/workspace-<number>-test.log`. For a
   GitHub Actions pull request, the log is all there is. A red
   `security-audit` step in tim CI is tim's Security audit, and it turns
   every workspace pull request red, this job's own included: read it with
   `tim npm audit baseline --run-id EUDPA-802 --repo trade-imports-workspace --repo-path tim --json`.
5. Decide with the table in `REPO_FIXER.md` step 2.4, then commit, push,
   watch the checks and draft a `stop` as its steps 2.5 to 2.7 say, with
   `git` and `npm --prefix tim` in place of `git -C repos/<repo>` and the
   3-cycle limit. A `hold` or `cooldown` goes to step 7. A green result joins
   step 6's queue.

Put the workspace back on the branch from 1 when you finish, unless step 7
needs it next.

### 6. Merge the green ones

Merge under "Merge policy" in `nightly.md`. Every change on a
`ci-is-enough` pull request was mechanical, so it merges when every check is
green, "E2E Tests" included. Merge the green security updates first, then
the rest. A Docker, Compose or Maven-set pull request merges the same way
and takes the same turn as any other in its repo: in a repo that deploys,
one merge at a time. A Compose pull request for the workspace's
`docker/stack/` changes the stack every repo's "E2E Tests" runs on, so
merge it only once its own "E2E Tests" check has passed.

For each pull request:

1. If it is behind its base, read the window and the kill switch (see "The
   window and the kill switch"), so no update starts once the window has
   closed. Then note its `headRefOid` and update it:

   ```bash
   gh pr update-branch <number> --repo DEFRA/<repo>
   ```

   Wait for the new head commit and its checks, then watch them to the end
   (see "Waiting").

   If a check goes red, the pull request needs a fixer again. If that
   repo's fixer is still running, wait for it to return. Then start a new
   fixer for the repo, as in step 5, with this pull request. For the
   workspace, fix it in this run, as step 5 says.

2. Read the checks again, straight before the merge:

   ```bash
   gh pr checks <number> --repo DEFRA/<repo> --json name,bucket,link
   ```

   Merge only when checks are listed and every one has concluded green: each one `pass` or
   `skipping`, "E2E Tests" included. A check still `pending` puts the pull
   request back in the waiting queue. A `fail` or `cancel` sends it to a
   fixer, as in 1.

   Then read the window and the kill switch, with `--margin 80` in a repo
   that deploys, and in a repo that deploys do the cross-job check in "One
   merge at a time in a repo that deploys". If the window has closed, or
   has too little margin for a repo that deploys, do not merge: the pull
   request is `waiting`. Then merge:

   ```bash
   gh pr merge <number> --repo DEFRA/<repo> --squash --delete-branch
   ```

   In `trade-imports-plants-prototype`, which allows only merge commits,
   use `--merge` in place of `--squash`.

   When it is refused with "the base branch policy prohibits the merge",
   follow the empty-commit rule in "Merge policy", and wait for the checks
   as in 1.

3. If the repo deploys (step 2), wait as "One merge at a time in a repo
   that deploys" says before the next merge in any repo that deploys: the
   Publish run green, the dev deployment commit dated after the merge, then
   the 20-minute settle unless the repo has no CDP test runs. Read the
   merge commit and time with:

   ```bash
   gh pr view <number> --repo DEFRA/<repo> --json mergeCommit,mergedAt
   ```

   When that section says to merge nothing more in those repos, stop
   merging in them, carry on with the repos that do not deploy, and say so
   in the digest.

4. If the repo does not deploy but publishes an image on merge (step 2),
   such as `trade-imports-ins-tests`, wait for this merge's Publish run to
   finish before the next merge in that same repo, with "The Publish run
   has finished", rerunning it when a rerun fixes it. There is no
   deployment or settle wait, and merges in other repos go ahead
   meanwhile. When it fails again after its rerun, or fails on the code,
   merge nothing more in that repo this run and list the run under
   "Needs you".

A repo that does not deploy merges without the deployment and settle
waits, so merge those first and during the waits of the ones that do.

Before the first merge in a repo that publishes, read its latest Publish
run on `main`:

```bash
gh run list --repo DEFRA/<repo> --branch main --workflow publish.yml --limit 1 --json databaseId,status,conclusion,attempt,createdAt
```

While it is still running, wait for it as 4 says. When it failed, no job
has rerun it (`attempt` is 1) and a rerun fixes it, rerun it and wait for
it before you merge there, and say so in the digest. This takes up a
rerun the digest listed under "Waiting".

Each time a fixer returns a pull request as `fixed`, or a pending one goes
green, add it to the green queue. A pull request this run has just raised
(a hold, a lift, an allowlist entry, a renewal or an allowlist fix) goes into the waiting queue, never
straight into the green one: its checks have only just started. It moves to
the green queue once they have all concluded green.

### 7. Act on what the fixers return

| Fixer outcome | What to do |
|---|---|
| `fixed` | Into the green queue for step 6. In allowlist or refresh mode (step 9), raise its pull request first (see "Raising a pull request"), and it goes into the waiting queue instead |
| `hold` | Follow "Hold back one package" in `nightly.md`, with the package, version range, failing test and clash the fixer names. Gather every repo the same package breaks into one hold, and wait until each of those repos' fixers has returned. Run `tim deps hold`, then `tim deps dependabot <repo> --write` for each repo, on one branch name, in the workspace and each affected repo checkout. Raise the pull requests as "Raising a pull request" says. They join the waiting queue and go through step 6: the workspace one first, then each repo's, one at a time where the repo deploys |
| `cooldown` | Wait until every fixer working in a repo the advisory affects has returned. Then follow "An advisory the Security audit fails on" in `nightly.md` step 1, in every Node repo whose audit reports the advisory, and in tim when its audit does (with `--repo trade-imports-workspace --repo-path tim`, in this run), not only the ones with a red pull request, on one branch name: from `origin/main`, `tim npm audit allow ... --until-installable`, the repo's Security audit script, the commit and the push. Raise each pull request as "Raising a pull request" says, not as a draft. They join the waiting queue and go through step 6 ahead of every other pull request in those repos. Once one merges, update the Dependabot pull requests it turned red in that repo (`gh pr update-branch`), and they go through step 6 |
| `no-fix` | The same, with `--expiry-days 7` in place of `--until-installable`, and `--blocked-by` naming the parent the fixer names, when there is one |
| `stop` | The fixer left the pull request as a draft with the reason in its description. One digest line |
| `waiting` | The window closed, or the kill switch came on, before the fixer got to this pull request. Leave it as it is for the next window. One digest line |

Use `chore/EUDPA-802-hold-<package>-<version>` for a hold's branch and
`chore/EUDPA-802-audit-allow-<package>` for an allowlist entry. Do "Before
you switch a checkout's branch" before each.

### 8. Watch the hold's group pull requests

After a hold's repo pull requests merge, its `@dependabot recreate` comment
from "Hold back one package" makes Dependabot rebuild the group. When the
rebuilt pull request appears and goes green, it joins step 6's queue. If it
still moves the held package, do the fallback that section gives, on
Dependabot's branch.

### 9. Allowlist entries, and alerts Dependabot cannot fix

#### Allowlist entries whose fix now installs, or that need renewing

This is step 3 and step 4 of "An advisory the Security audit fails on".

For each repo in `repos.json` whose `stack` is `node`, read the allowlist
on `main`, never the checkout:

```bash
git -C repos/<repo> fetch origin main --quiet
```

```bash
git -C repos/<repo> show origin/main:audit-ci.jsonc
```

Read tim's too, from this workspace's `main`:

```bash
git show origin/main:tim/audit-ci.jsonc
```

tim's entries follow every step below, worked in this run rather than by
a fixer, as "tim's Security audit" in `nightly.md` says.

An entry `tim npm audit allow --until-installable` wrote has notes that say
`Fix blocked upstream: npm min-release-age (<days> days): <package>
<version> cannot be installed until <yyyy-mm-dd hh:mm> UTC.` Its fix
installs now once that time has passed. For an entry without that line,
read the publish times:

```bash
npm view <package> time --json
```

The fix installs now once the first fixed version's publish time is more
than `defaults.cooldownDays` (in `config/dependency-sets.json`) days ago.
An entry whose fix does not install yet is left as it is. The digest
lists it.

An entry with no installable date (no fixed release, or a parent that pins
the vulnerable range) whose expiry is today or tomorrow, UTC, is renewed:
in each repo with that entry, on `chore/EUDPA-802-audit-renew-<package>`
from `origin/main`, run `tim npm audit allow ... --owner "Sam Farrington"
--expiry-days 7`, with the same `--blocked-by` as before when its notes
have one. Then the Security audit script, commit, push and raise it as
"Raising a pull request" says. It joins the waiting queue and merges
through step 6.

For each advisory whose fix installs now, across every repo with its entry:

1. Use one branch name, `chore/EUDPA-802-audit-<package>-<version>`.
2. Start a fixer for each repo, as in step 5, once that repo has no fixer
   running, with:

   ```text
   **Mode:** allowlist
   **Allowlist fix:** <GHSA> <package> <fixed version> <branch>
   ```

   The fixer branches from `origin/main`, takes the fix with `npm install`,
   runs `tim npm audit remove`, tests, commits and pushes, as its reference
   says.
3. For each fixer that returns `fixed`, raise the pull request (see
   "Raising a pull request"). It joins the waiting queue. Taking a fix and
   removing its entry are both mechanical, so it merges through step 6 once
   every check has concluded green.
4. When a fixer returns `stop` for a fix that installs, renew that repo's
   entry for 7 days, as above, with `--blocked-by` naming the fixer's
   reason, and list it under "Needs you" in the digest.

#### Alerts Dependabot raised no pull request for: a lockfile refresh

This is the lockfile-only refresh in "A mechanical change" and
"Dependabot security updates" in `nightly.md`. From each repo's alerts file
(step 4), and the workspace's, take each alert where all of these hold:

- the `ecosystem` is `NPM` and `firstPatchedVersion` is set
- `vulnerableManifestPath` is `package-lock.json` in a service repo, or
  `tim/package-lock.json` in the workspace: the folder the refresh runs
  in. Any other manifest has no committed lockfile to refresh, so the
  digest lists it
- `dependabotUpdate.pullRequest` is empty, or its `state` is not `OPEN`
- `createdAt` is more than a day ago, or `dependabotUpdate.error` is set,
  so Dependabot has had its turn
- the package is not in the `dependencies` or `devDependencies` of the
  `package.json` beside that lockfile on `main`: a direct package moves
  through its own pull request
- the package is not a cross-repo set member and no hold from step 3
  covers it in that repo
- no allowlist entry from the part above covers the advisory: that route
  takes it

A Maven alert with no pull request is not mechanical: the digest lists it.

For each repo with alerts left, across every repo, on one branch name,
`chore/EUDPA-802-security-refresh-<date>`:

1. Start a fixer for each service repo, as in step 5, once that repo has
   no fixer running, with:

   ```text
   **Mode:** refresh
   **Refresh:** <package> <fixed version> <branch>, one package per line
   ```

   For the workspace, do the same steps in this run, with `npm --prefix
   tim` and `git` in place of `npm --prefix repos/<repo>` and
   `git -C repos/<repo>`, after "Before you switch a checkout's branch".
2. For each fixer that returns `fixed`, raise the pull request (see
   "Raising a pull request") with the title `chore(EUDPA-802): refresh the
   lockfile to take security fixes`. Its body gives the number of alerts it
   fixes and their links, never a package or advisory. It joins the waiting
   queue and merges through step 6 once every check has concluded green.
3. In refresh mode, `pinned` (a parent's range keeps the package below the
   fix) and `cooldown` (the fixed release is not installable yet) are not
   step 7's rows: the fixer left the package out of the commit, and the
   next run tries it again. One digest line each, naming the repo and the
   alert's link, never the package.

### 10. Re-check each hold

For each hold from step 3, once in this run at most, do the re-check in
"Hold back one package": `tim deps versions <package>`, and the same for
the package it clashes with. Note the versions you tried in
`workareas/nightly/holds-tried.json`, so a later run tries only a release
not yet tried.

When there is a release to try, do it in the `repos/<repo>` checkout of each
repo the hold names. If that repo's fixer is still running, wait for it to
return first. Then:

1. Do "Before you switch a checkout's branch".
2. Create `chore/EUDPA-802-<package>-<version>` (the artifactId alone for a
   Maven package) from `origin/main`.
3. Move only that package: `npm --prefix repos/<repo> install
   <package>@<version>` for npm, or its version in `pom.xml` for Maven.
4. Commit, push, and raise a draft as "Raising a pull request" says.
5. Watch its checks (see "Waiting"), then lift the hold or close the draft,
   as that section says. A lift joins the waiting queue and goes through
   step 6 like a hold.

A hold raised for a parked upgrade (step 4's parked-group row: no failing
test, the parked entry's reason) is not re-checked that way. Look up its
entry in `workareas/nightly/changelog-driven/state.json`. Lift it, raised
the way a lift is, when no parked entry for that package at that major is
left, or when the entry has `blockedBy` and the changelog-driven job
could take at least one of its repos up once the hold is gone. Read it
from [`nightly-changelog-driven`](../nightly-changelog-driven/SKILL.md) "A
parked upgrade whose blocker clears", "Checking it", read only, with no
change to the state file:

- steps 1 to 3 find a clearing release, and
- in step 4's table, at least one repo of the entry has the blocker not in
  its `package.json`, already at a release that clears it, or in its
  `package.json` with a move that is `ci-is-enough`. Leave out the
  parked package's own `held` policy: that is this hold.

When every repo's blocker move is `changelog-driven` or `held`, the
changelog-driven job would keep them all parked, so leave the hold:
lifting it would only bring the parked major back into the group and
raise the hold again. The changelog-driven job takes the upgrade up in
its next run after the lift merges.

### 11. Put the checkouts back

For each checkout this run or a fixer switched, switch it back to the
branch it was on before, once its tree is clean. Fixers record that branch
in their return line. Put the workspace checkout back on `main`.

### 12. Write the digest section

Add the section to `workareas/nightly/<date>/digest.md` as "Writing to the
digest" says: the Read tool, then the Edit tool, or the Write tool when the
file does not exist. Head the section with the job's name and the weekday
and time the run started, as "The digest" in `nightly.md` says:

```markdown
## deps-fix, Tuesday 21:13

- trade-imports-ins-frontend #88: vitest 4.2.1, merged. <link>
- trade-imports-defra-id-stub #64: security update, merged. <link>
- trade-imports-animals-frontend #492: group of 34, held @axe-core/playwright 4.14, recreated. <link>
- trade-imports-ins-tests #131: undici 7.18.1, draft: fix changes runtime behaviour. <link>
- trade-imports-ins-administration #102: govuk-frontend 6.6.0, left for changelog-driven. <link>
- trade-imports-ins-frontend #95: cross-spawn 7.0.6, red: fix inside the npm cooldown, allowlisted until 8 December in <links>, then merged. <link>
- Too little of the window left for another merge in the repos that deploy, 2 left: <links>
```

One line per pull request the run touched or left, with its repo, number,
packages, outcome and link. A Dependabot security update or a lockfile
refresh says `security update` in place of its packages, and names no
package, version or advisory: the report is public. The outcome is one of: merged; draft, with the
reason; held, with the package; allowlisted, with the entries' pull
requests and expiry; left for changelog-driven; left for a person (a
draft, or a set member's security update); waiting (checks still running,
or left when the window closed). Add a line for each hold re-check, each
allowlist entry written or renewed and each one taken, one for each
Publish run this run reran, with its link and how the rerun ended, and one
if the run stopped early because the window closed or had too little
margin, the kill switch or a Publish run that failed again after its
rerun.

Leave the other jobs' sections as they are. The digest job writes the
summary at the top.

## What this job never does

Everything `nightly.md` bans, and also:

- merge a `changelog-driven` pull request or one a hold covers
- merge a pull request that adds an audit allowlist entry and lacks either
  nightly mark
- write an allowlist entry that expires later than "An advisory the
  Security audit fails on" allows
- merge without reading `gh pr checks` straight before it
- move a cross-repo set member in one repo alone
- merge in a repo that deploys while an earlier merge's wait is still
  running, this job's or another's
- merge in a repo that publishes on merge while the previous merge's
  Publish run there is still running
- leave a Publish run a rerun fixes for a person, or rerun one more than
  once
- merge in a repo that deploys when `tim nightly window --margin 80` says
  `result.hasMargin` is false, or start anything new once the window has
  closed
- treat a pull request as its own by its author
- close a pull request that lacks either nightly mark
- send a push notification (the digest job sends the only one)
- run a command "Commands the hooks refuse" lists, or write a script to
  get round one
