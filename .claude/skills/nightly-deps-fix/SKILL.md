---
name: nightly-deps-fix
description: 'The nightly deps-fix job: work the open ci-is-enough Dependabot and nightly pull requests in every repo in repos.json and DEFRA/trade-imports-workspace until none is left or its stop times come. It merges the green ones under the merge policy (one at a time across the repos that deploy, none after 04:50 there or 05:30 anywhere), fixes the red ones on Dependabot''s branch with mechanical changes only through one fixer subagent per repo, holds back the one package that breaks a group, writes and merges the allowlist entries a red Security audit needs (until the fix clears the npm cooldown, or 7 days at a time when no fix can be taken), takes allowlisted fixes once installable, re-checks each hold, and appends a "## deps-fix" section to the night''s digest. Triggers: "[nightly:deps-fix]", "run the nightly deps-fix", "run deps-fix". NOT for govuk-frontend or any major (the changelog-driven job), NOT for a set that moves across repos (the cross-repo-sets job), NOT for writing the digest (nightly-digest) and NOT for changing what a nightly job may do (edit .claude/rules/nightly.md).'
---

Dependabot raises a pull request for every minor and patch, and most of
them need nothing but a merge. This job does that work overnight, so a
person only sees the ones that need a decision. It takes the `ci-is-enough`
pull requests only. Majors and govuk-frontend are `changelog-driven`, and
another job owns them.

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
The wait loops under "Waiting" are the one exception.

The digest date is the date the run starts, in the local time zone: the
morning it is read. Below, `<date>` is that date as `yyyy-mm-dd`, and
`workareas/nightly/<date>/` is the night's folder. Write test output and
anything you need to keep between steps under
`workareas/nightly/<date>/deps-fix/`, never in a repo.

## When to use

| Trigger | What to do |
|---|---|
| A cron prompt starting `[nightly:deps-fix]` | Steps 1 to 12, unattended. Ask nothing |
| "run the nightly deps-fix" in an attended session | Steps 1 to 12, but stop before each merge and each hold and ask |

## One piece of work for this job

`nightly.md` says a job does one piece of work per run. For this job the
piece of work is the night's queue: every pull request step 4 finds, then
the allowlist entries in step 9, then the holds in step 10. Work it in that
order until it is empty or the stop times below come.

The crons run in local time on the always-on Mac, which keeps London time.
Read the time with:

```bash
date +%H:%M
```

| Time | What stops |
|---|---|
| 04:50 | No new merge in a repo that deploys. Its Publish run, deployment and 20-minute settle then end before the digest at 05:53 reads a settled dev |
| 05:30 | No new merge in a repo that does not deploy, and no new work of any kind: no fixer, branch, hold, re-check or allowlist fix. Go to step 11 |

Check the time before each merge, each fixer you start and each hold.

When a merge's waits run past those times, finish the waits anyway: the
Publish run, the deployment and the settle. Then merge nothing new in those
repos, and write every pull request still queued as `waiting` in the
digest.

Check the kill switch before each merge too:

```bash
tim nightly stopped --json
```

If `result.stopped` turns true mid-run, finish any wait in progress, start
nothing new and go to step 11.

### The other nightly jobs

The changelog-driven job runs first, at 23:17 the evening before, and
ends by 01:05. Its last merge in a repo that deploys is before 00:05, so
its Publish run and deployment deadlines end by 01:05. When one of its
merges' waits was still running at 01:05, or its Publish run failed or its
deployment never appeared, it writes the merge to
`workareas/nightly/<date>/deploy-pending.json` (see step 6). If it is
somehow still running at 01:13, this run's prompt queues behind it and
starts when it ends. The crons for
cross-repo-sets (03:23) and docs
(04:41) are off today. They share this session, so once they are on, a
prompt that fires while deps-fix runs queues behind it and starts when it
ends. "One merge at a time in a repo that deploys" holds across jobs, so
before each merge in a repo that deploys, do the cross-job check that
section gives, whichever job made the last merge.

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

A foreground `sleep` is blocked, and a foreground Bash call stops after 10
minutes. Every wait in this skill uses the Monitor tool, or a Bash call with
`run_in_background` that loops until its condition holds. You are told when
it ends. Do other work in the meantime: merge in a repo that does not
deploy, or act on a fixer that has returned.

`gh pr checks` and `gh run list` waits can each take longer than 10
minutes, so run them in the background too.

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
  for the next night. Otherwise wait in the background, at most 60 minutes,
  until no check is pending:

  ```bash
  end=$(( $(date +%s) + 3600 )); until [ "$(gh pr checks <number> --repo DEFRA/<repo> --json bucket --jq '[.[] | select(.bucket == "pending")] | length' 2>/dev/null || echo 1)" -eq 0 ] || [ "$(date +%s)" -ge "$end" ]; do sleep 30; done
  ```

  If it ends at its deadline with a check still pending, the pull request
  is `waiting`.

- **The Publish run has finished**: the deadline counts from the pull
  request's `mergedAt`, read with `gh pr view` as step 6 says. The loop
  ends when the run completes, when no run has appeared 10 minutes after
  the merge, or 60 minutes after the merge:

  ```bash
  merged=$(date -j -u -f %Y-%m-%dT%H:%M:%SZ "<mergedAt>" +%s); while :; do s=$(gh run list --repo DEFRA/<repo> --workflow publish.yml --commit <merge sha> --json status --jq '.[0].status // ""'); now=$(date +%s); if [ "$s" = completed ] || { [ -z "$s" ] && [ "$now" -ge $(( merged + 600 )) ]; } || [ "$now" -ge $(( merged + 3600 )) ]; then echo "status=$s"; break; fi; sleep 30; done
  ```

  Then read its `conclusion` with `gh run list`, as above. A run that never
  appeared, did not complete or did not conclude `success` is a failed
  Publish run: merge nothing more tonight in the repos that deploy.

- **The dev deployment has appeared**: a commit to the service's file dated
  after the pull request's `mergedAt`. The 40 minutes in "One merge at a
  time in a repo that deploys" count from `mergedAt`, not from when the loop
  starts. Both dates are UTC ISO 8601, so they compare as text:

  ```bash
  end=$(( $(date -j -u -f %Y-%m-%dT%H:%M:%SZ "<mergedAt>" +%s) + 2400 )); until [[ "$(gh api "repos/DEFRA/cdp-app-deployments/commits?path=environments/dev/<folder>/<repo>.json&per_page=1" --jq '.[0].commit.committer.date')" > "<mergedAt>" ]] || [ "$(date +%s)" -ge "$end" ]; do sleep 30; done
  ```

  If it ends at its deadline with no newer commit, the deployment has not
  appeared: merge nothing more tonight in the repos that deploy.

- **The 20-minute settle**: a background `sleep 1200`.

## Steps

### 1. First steps

Do "First, every run" in `nightly.md`: the kill switch, then read
`nightly.md` and this skill. If the kill switch is on, write the one digest
line under `## deps-fix` and end the run.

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

A repo with a `<repo>.json` in either folder deploys. Note which folder,
because step 6 reads its commits. Every other repo merges on green
straight away.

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

Next, this job's own pull requests from earlier nights, with no `Bumps` or
`Updates` lines in the body: a hold, a lift, an allowlist entry, a renewal
or an allowlist fix. A draft
among them is left for a person, as in the table below. A non-draft goes
straight to the checks table after it, with no package classification.

Read the packages a Dependabot pull request moves from its body: one
`Bumps <package> from <old> to <new>` line, or a line
`Updates <package> from <old> to <new>` for each package of a group. For
each package:

```bash
tim deps policy <package> --from <old> --to <new> --repo <repo> --json
```

A GitHub Actions pull request is classified the same way, by the action's
name.

Take the first row that matches:

| What you see | What to do |
|---|---|
| A diff that adds an `audit-ci.jsonc` entry, without both nightly marks | Leave it, draft or not. A person merges it, and the digest lists it |
| A draft | Leave it. A person decides it, and the digest lists it |
| Any package `held` | Comment `@dependabot recreate` once, so Dependabot rebuilds it without the held version. One digest line |
| A group whose every `changelog-driven` package is in `parked` in `workareas/nightly/changelog-driven/state.json` at the version the group moves it to | The changelog-driven job will not take it until a person acts, so the group's `ci-is-enough` members are stuck. Follow "Hold back one package" in `nightly.md` for each parked package, with the parked major as the range (`13.x` for npm, `'[13.0.0,14.0.0)'` for Maven), the reason the parked entry gives, `--clashes-with` when it names one, and no failing test. Comment `@dependabot recreate` once the hold's pull requests merge. One digest line |
| Any package `changelog-driven`, or govuk-frontend at any version | Leave it for the changelog-driven job, which takes that package on its own branch and recreates the group once it merges. One digest line |
| A security update for any other cross-repo set member | Leave it: the set moves in every repo on one branch name. The digest lists it |
| Every package `ci-is-enough` | Into the queue, sorted by its checks below |

Then read the state and checks of each queued pull request, and of each of
this job's own non-draft pull requests from earlier nights:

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
| `mergeable` is `CONFLICTING` | Comment `@dependabot rebase` once and leave it for the next night |

Write the queue to `workareas/nightly/<date>/deps-fix/queue.md`: one line
per pull request with its repo, number, link, packages and queue.

### 5. Start the fixers for the red ones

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
**Stop time:** 05:30 local
```

Each failing check's link comes from step 4's `gh pr checks` and holds the
Actions run id the fixer reads the log from.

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
   GitHub Actions pull request, the log is all there is.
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
green, "E2E Tests" included.

Before the first merge in a repo that deploys, read
`workareas/nightly/<date>/deploy-pending.json` with the Read tool, if it
exists. The changelog-driven job writes it as a list of
`{"repo", "folder", "mergeSha", "mergedAt", "status"}`:

| `status` | What to do |
|---|---|
| `failed` | Its Publish run failed or its deployment never appeared. Merge nothing tonight in the repos that deploy, and say so in the digest |
| `pending` | Its waits were still running when that job ended. Finish them first, as step 6 sub-step 3 says, from its `mergeSha` and `mergedAt`. A failure is the same as `failed` |

Before each merge, check the time and the kill switch (see "One piece of
work for this job"). Before each merge in a repo that deploys, do the
cross-job check in "One merge at a time in a repo that deploys" too. Then:

1. If it is behind its base, note its `headRefOid`, then update it:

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
   fixer, as in 1. Then merge:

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

   When that section says to merge nothing more in those repos tonight,
   stop merging in them, carry on with the repos that do not deploy, and
   say so in the digest.

A repo that does not deploy merges without the wait, so merge those first
and during the waits of the ones that do.

Each time a fixer returns a pull request as `fixed`, or a pending one goes
green, add it to the green queue. A pull request this run has just raised
(a hold, a lift, an allowlist entry, a renewal or an allowlist fix) goes into the waiting queue, never
straight into the green one: its checks have only just started. It moves to
the green queue once they have all concluded green.

### 7. Act on what the fixers return

| Fixer outcome | What to do |
|---|---|
| `fixed` | Into the green queue for step 6. In allowlist mode (step 9), raise its pull request first (see "Raising a pull request"), and it goes into the waiting queue instead |
| `hold` | Follow "Hold back one package" in `nightly.md`, with the package, version range, failing test and clash the fixer names. Gather every repo the same package breaks into one hold, and wait until each of those repos' fixers has returned. Run `tim deps hold`, then `tim deps dependabot <repo> --write` for each repo, on one branch name, in the workspace and each affected repo checkout. Raise the pull requests as "Raising a pull request" says. They join the waiting queue and go through step 6: the workspace one first, then each repo's, one at a time where the repo deploys |
| `cooldown` | Wait until every fixer working in a repo the advisory affects has returned. Then follow "An advisory the Security audit fails on" in `nightly.md` step 1, in every Node repo whose audit reports the advisory, not only the ones with a red pull request, on one branch name: from `origin/main`, `tim npm audit allow ... --until-installable`, the repo's Security audit script, the commit and the push. Raise each pull request as "Raising a pull request" says, not as a draft. They join the waiting queue and go through step 6 ahead of every other pull request in those repos. Once one merges, update the Dependabot pull requests it turned red in that repo (`gh pr update-branch`), and they go through step 6 |
| `no-fix` | The same, with `--expiry-days 7` in place of `--until-installable`, and `--blocked-by` naming the parent the fixer names, when there is one |
| `stop` | The fixer left the pull request as a draft with the reason in its description. One digest line |
| `waiting` | The fixer reached the stop time before it got to this pull request. Leave it as it is for the next night. One digest line |

Use `chore/EUDPA-802-hold-<package>-<version>` for a hold's branch and
`chore/EUDPA-802-audit-allow-<package>` for an allowlist entry. Do "Before
you switch a checkout's branch" before each.

### 8. Watch the hold's group pull requests

After a hold's repo pull requests merge, its `@dependabot recreate` comment
from "Hold back one package" makes Dependabot rebuild the group. When the
rebuilt pull request appears and goes green, it joins step 6's queue. If it
still moves the held package, do the fallback that section gives, on
Dependabot's branch.

### 9. Allowlist entries whose fix now installs, or that need renewing

This is step 3 and step 4 of "An advisory the Security audit fails on".

For each repo in `repos.json` whose `stack` is `node`, read the allowlist
on `main`, never the checkout:

```bash
git -C repos/<repo> fetch origin main --quiet
```

```bash
git -C repos/<repo> show origin/main:audit-ci.jsonc
```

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

### 10. Re-check each hold

For each hold from step 3, once tonight at most, do the re-check in "Hold
back one package": `tim deps versions <package>`, and the same for the
package it clashes with. Note the versions you tried in
`workareas/nightly/holds-tried.json`, so a later night tries only a release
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

### 11. Put the checkouts back

For each checkout this run or a fixer switched, switch it back to the
branch it was on before, once its tree is clean. Fixers record that branch
in their return line. Put the workspace checkout back on `main`.

### 12. Write the digest section

Append to `workareas/nightly/<date>/digest.md`, creating the folder and
file if they do not exist:

```markdown
## deps-fix

- trade-imports-ins-frontend #88: vitest 4.2.1, merged. <link>
- trade-imports-animals-frontend #492: group of 34, held @axe-core/playwright 4.14, recreated. <link>
- trade-imports-ins-tests #131: undici 7.18.1, draft: fix changes runtime behaviour. <link>
- trade-imports-ins-administration #102: govuk-frontend 6.6.0, left for changelog-driven. <link>
- trade-imports-ins-frontend #95: cross-spawn 7.0.6, red: fix inside the npm cooldown, allowlisted until 8 December in <links>, then merged. <link>
- Stopped at 04:50 for the repos that deploy, with 2 left: <links>
```

One line per pull request the run touched or left, with its repo, number,
packages, outcome and link. The outcome is one of: merged; draft, with the
reason; held, with the package; allowlisted, with the entries' pull
requests and expiry; left for changelog-driven; left for a person (a
draft, or a set member's security update); waiting (checks still running,
or left at a stop time). Add a line for each hold re-check, each allowlist
entry written or renewed and each one taken, and one if the run stopped early for
the time, the kill switch or a failed Publish run.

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
- merge in a repo that deploys at or after 04:50, or anywhere at or after
  05:30
- treat a pull request as its own by its author
- close a pull request that lacks either nightly mark
- send a push notification (the digest job sends the night's one)
