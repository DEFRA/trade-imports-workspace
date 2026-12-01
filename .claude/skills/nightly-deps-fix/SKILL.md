---
name: nightly-deps-fix
description: 'The nightly deps-fix job: work the open ci-is-enough Dependabot and nightly pull requests in every repo in repos.json and DEFRA/trade-imports-workspace until none is left or it is 05:30. It merges the green ones under the merge policy (one at a time across the repos that deploy), fixes the red ones on Dependabot''s branch with mechanical changes only through one fixer subagent per repo, holds back the one package that breaks a group, drafts the allowlist entries a fix inside the npm cooldown needs, takes allowlisted fixes once installable, re-checks each hold, and appends a "## deps-fix" section to the night''s digest. Triggers: "[nightly:deps-fix]", "run the nightly deps-fix", "run deps-fix". NOT for govuk-frontend or any major (the changelog-driven job), NOT for a set that moves across repos (the cross-repo-sets job), NOT for writing the digest (nightly-digest) and NOT for changing what a nightly job may do (edit .claude/rules/nightly.md).'
---

Dependabot raises a pull request for every minor and patch, and most of
them need nothing but a merge. This job does that work overnight, so a
person only sees the ones that need a decision. It takes the `ci-is-enough`
pull requests only. Majors and govuk-frontend are `changelog-driven`, and
another job owns them.

It runs under [`.claude/rules/nightly.md`](../../rules/nightly.md). That
file says what a job may and may never do, what a mechanical change is,
when to stop, how to hold back a package, how to handle an advisory whose
fix is in the cooldown, and the merge policy, including "One merge at a time
in a repo that deploys". This skill applies those sections in order. Where
a step names a section, follow that section as written.

## Path conventions

Every path here is relative to the workspace root. Run Bash from there.

**Bash call hygiene**: one command per Bash call. Full rule table:
[`docs/agent-skills.md`](../../../docs/agent-skills.md) → "Bash call hygiene".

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
order until it is empty or it is 05:30, then stop. The digest job runs at
05:53 and must see a settled dev.

Read the time with:

```bash
date +%H:%M
```

The crons run in local time on the always-on Mac, which keeps London time.
Check it before each merge, each fixer you start and each hold. At 05:30 or
later, start nothing new: go to step 11. A merge already made still gets
its Publish run watched, but not the 20-minute settle.

Check the kill switch the same way before each merge:

```bash
tim nightly stopped --json
```

If `result.stopped` turns true mid-run, start nothing new and go to step 11.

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

And the nightly jobs' own, whose branches start `chore/EUDPA-802-`:

```bash
gh pr list --repo DEFRA/<repo> --state open --search "head:chore/EUDPA-802" --json number,title,url,isDraft,headRefName,author
```

Keep a nightly-branch pull request only when its author is this session's
GitHub user (`gh api user --jq .login`), and only when this job raised it:
a hold, a lift, a hold re-check or an allowlist fix. Leave the other jobs'
pull requests to them.

Read the packages a Dependabot pull request moves from its body: one
`Bumps <package> from <old> to <new>` line, or a line
`Updates <package> from <old> to <new>` for each package of a group. For
each package:

```bash
tim deps policy <package> --from <old> --to <new> --repo <repo> --json
```

A GitHub Actions pull request is classified the same way, by the action's
name.

| What you see | What to do |
|---|---|
| A draft | Leave it. A person decides it, and the digest lists it |
| Any package `changelog-driven` | Leave it for the changelog-driven job. One digest line |
| Any package `held` | Comment `@dependabot recreate` once, so Dependabot rebuilds it without the held version. One digest line |
| A security update for a cross-repo set member | Leave it: the set moves in every repo on one branch name. The digest lists it |
| Every package `ci-is-enough` | Into the queue, sorted by its checks below |

Then read each queued pull request's state and checks:

```bash
gh pr view <number> --repo DEFRA/<repo> --json mergeStateStatus,mergeable,headRefOid
```

```bash
gh pr checks <number> --repo DEFRA/<repo> --json name,bucket,link
```

| State | Queue |
|---|---|
| Every check `pass` or `skipping` | Green: step 6 |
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
its own `repos/<repo>` checkout. Start it as a `general-purpose` Task, with
a prompt that begins:

```text
Follow the instructions in .claude/skills/nightly-deps-fix/references/REPO_FIXER.md.

**Workspace root:** the folder this session runs in
**Repo:** <repo>
**Pull requests:** <number> <headRefName> <failing check names>, one per line
**Night folder:** workareas/nightly/<date>/deps-fix/
**Stop time:** 05:30 local
```

A fixer never merges, never comments on a pull request and never touches
the workspace checkout. It returns one JSON line per pull request, as its
reference says.

Fix the workspace's own red pull requests (tim) in this run, not in a
fixer, because the holds in step 7 need the workspace checkout. Follow the
same reference, with `.` as the checkout and `tim` as the folder to run
`npm ci` and `npm test` in.

### 6. Merge the green ones

Merge under "Merge policy" in `nightly.md`. Every change on a
`ci-is-enough` pull request was mechanical, so it merges when every check is
green, "E2E Tests" included.

Before each merge, check the time and the kill switch (see "One piece of
work for this job"). Then:

1. If it is behind its base, update it and wait for the new checks:

   ```bash
   gh pr update-branch <number> --repo DEFRA/<repo>
   ```

   The checks take about 6 minutes to start and finish their quick jobs.
   Then watch them to the end:

   ```bash
   gh pr checks <number> --repo DEFRA/<repo> --watch
   ```

   A check that goes red sends the pull request to step 5's fixers, or to
   this run for the workspace.

2. Merge:

   ```bash
   gh pr merge <number> --repo DEFRA/<repo> --squash --delete-branch
   ```

   When it is refused with "the base branch policy prohibits the merge",
   follow the empty-commit rule in "Merge policy".

3. If the repo deploys (step 2), wait as "One merge at a time in a repo
   that deploys" says before the next merge in any repo that deploys: the
   Publish run green, the dev deployment commit dated after the merge, then
   the 20-minute settle unless the repo has no CDP test runs. Read the merge
   commit with:

   ```bash
   gh pr view <number> --repo DEFRA/<repo> --json mergeCommit --jq .mergeCommit.oid
   ```

   When that section says to merge nothing more in those repos tonight,
   stop merging in them, carry on with the repos that do not deploy, and
   say so in the digest.

A repo that does not deploy merges without the wait, so merge those first
and between the waits of the ones that do.

Each time a fixer returns a pull request as `fixed`, or a pending one goes
green, add it to the green queue.

### 7. Act on what the fixers return

| Fixer outcome | What to do |
|---|---|
| `fixed` | Into the green queue for step 6 |
| `hold` | Follow "Hold back one package" in `nightly.md`, with the package, version range, failing test and clash the fixer names. Gather every repo the same package breaks into one hold, and wait until each of those repos' fixers has returned. Run `tim deps hold`, then `tim deps dependabot <repo> --write` for each repo, on one branch name, in the workspace and each affected repo checkout. The hold's pull requests go through step 6: the workspace one first, then each repo's, one at a time where the repo deploys |
| `cooldown` | Follow "An advisory whose fix is in the cooldown" in `nightly.md`: one draft pull request in each affected repo, on one branch name, with the `tim npm audit allow` command in its description. Never write the entry yourself |
| `stop` | The fixer left the pull request as a draft with the reason in its description. One digest line |

Use `chore/EUDPA-802-hold-<package>-<version>` for a hold's branch and
`chore/EUDPA-802-audit-allow-<package>` for an allowlist draft. Before you
switch the workspace or a repo checkout's branch, check it has no
uncommitted changes (`git -C <checkout> status --porcelain`). If it has,
leave it alone and say so in the digest.

### 8. Watch the hold's group pull requests

After a hold's repo pull requests merge, its `@dependabot recreate` comment
from "Hold back one package" makes Dependabot rebuild the group. When the
rebuilt pull request appears and goes green, it joins step 6's queue. If it
still moves the held package, do the fallback that section gives, on
Dependabot's branch.

### 9. Allowlist entries whose fix is now installable

For each repo in `repos.json` whose `stack` is `node`, read the allowlist
on `main`, never the checkout:

```bash
git -C repos/<repo> fetch origin main --quiet
```

```bash
git -C repos/<repo> show origin/main:audit-ci.jsonc
```

For an active entry whose expiry is within 2 days, or past, check whether
its fix can be installed now. "An advisory whose fix is in the cooldown"
step 3 says what to do once it can: bump the package and remove the entry
with `tim npm audit remove`, in one change on one branch name across the
repos with that entry, such as `chore/EUDPA-802-audit-<package>-<version>`.
`npm install` refuses a release still inside the cooldown, so an install
that succeeds is the proof. Hand each repo's change to a fixer as in step
5, then merge the pull requests through step 6.

An entry whose fix is still inside the cooldown is left as it is. The
digest lists it.

### 10. Re-check each hold

For each hold from step 3, once tonight at most, do the re-check in "Hold
back one package": `tim deps versions <package>`, and the same for the
package it clashes with. Note the versions you tried in
`workareas/nightly/holds-tried.json`, so a later night tries only a release
not yet tried. Raise the draft re-check pull request on
`chore/EUDPA-802-<package>-<version>` (the artifactId alone for a Maven
package), watch it, then lift the hold or close the draft, as that section
says. A lift goes through step 6 like a hold.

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
- trade-imports-animals-admin #102: govuk-frontend 6.6.0, left for changelog-driven. <link>
- Stopped at 05:30 with 2 left: <links>
```

One line per pull request the run touched or left, with its repo, number,
packages, outcome and link. The outcome is one of: merged; draft, with the
reason; held, with the package; left for changelog-driven; left for a
person (a draft, or a set member's security update); waiting (checks still
running, or left at 05:30). Add a line for each hold re-check, each
allowlist draft and each allowlist entry taken, and one if the run stopped
early for the time, the kill switch or a failed Publish run.

Leave the other jobs' sections as they are. The digest job writes the
summary at the top.

## What this job never does

Everything `nightly.md` bans, and also:

- merge a `changelog-driven` pull request or one a hold covers
- move a cross-repo set member in one repo alone
- merge in a repo that deploys while an earlier merge's wait is still
  running
- start new work at or after 05:30
- send a push notification (the digest job sends the night's one)
