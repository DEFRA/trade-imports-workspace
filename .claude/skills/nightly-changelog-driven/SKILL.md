---
name: nightly-changelog-driven
description: 'The nightly changelog-driven job: move one changelog-driven upgrade a night (a major Dependabot has raised, or govuk-frontend up one version) in every repo it is behind in, on one branch name, with an evidence row for every changelog item, and merge earlier nights'' pull requests once every evidence row is clean and every CI check is green. It drives the unattended modes of npm-upgrade and govuk-upgrade, marks each pull request as a nightly one, merges one at a time across the repos that deploy, and appends a "## changelog-driven" section to the night''s digest. Triggers: "[nightly:changelog-driven]", "run the nightly changelog-driven job". NOT for minors and patches (nightly-deps-fix), NOT for a set that spans repos other than govuk-frontend, such as Playwright (the cross-repo-sets job), NOT for a held package (it waits on its hold), NOT for writing the digest (nightly-digest) and NOT for changing what a nightly job may do (edit .claude/rules/nightly.md).'
---

A major, and govuk-frontend at any version, is `changelog-driven`: green CI
is needed but not enough, and every changelog item between the old version
and the new one needs a clean evidence row. This job does that work
overnight, one package a night, so a person only sees the rows that need
them.

It runs under [`.claude/rules/nightly.md`](../../rules/nightly.md). That
file says what a job may and may never do, how a nightly pull request is
marked, what a mechanical change is, when to stop, and the merge policy,
including "One merge at a time in a repo that deploys" and the evidence
table. The upgrade itself is the unattended mode of an existing skill:

| Package | Skill section |
|---|---|
| govuk-frontend | [`govuk-upgrade`](../govuk-upgrade/SKILL.md) "Unattended mode" |
| any other npm package | [`npm-upgrade`](../npm-upgrade/SKILL.md) "Unattended mode" |

Where a step names a section, follow it as written, with the changes this
skill makes.

## Path conventions

Every path here is relative to the workspace root. Run Bash from there.

**Bash call hygiene**: one command per Bash call. Full rule table:
[`docs/agent-skills.md`](../../../docs/agent-skills.md) → "Bash call hygiene".
The waits are the one exception: they use the loops in
[`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Waiting".

The digest date is the date the run starts, in the local time zone: the
morning it is read. Below, `<date>` is that date as `yyyy-mm-dd`, and
`workareas/nightly/<date>/` is the night's folder. Write anything you need
to keep between steps under `workareas/nightly/<date>/changelog-driven/`,
never in a repo.

## When to use

| Trigger | What to do |
|---|---|
| A cron prompt starting `[nightly:changelog-driven]` | Steps 1 to 8, unattended. Ask nothing |
| "run the nightly changelog-driven job" in an attended session | Steps 1 to 8, but stop before each merge and ask |

## When it runs, and its stop times

The jobs share one session, so a cron that fires while another job runs
waits until that job ends. This job runs first each night, at 00:17, so it
neither waits behind deps-fix nor holds deps-fix up for long. Read the time
with:

```bash
date +%H:%M
```

| Time | What stops |
|---|---|
| 01:30 | No new merge in a repo that deploys, and no new upgrade (step 4). Finish the waits of a merge already made, push and open the pull requests of an upgrade already applied, then go to step 7 |
| 05:30 | Nothing new of any kind. Go to step 7 |

Check the time and the kill switch before each merge and before step 4:

```bash
tim nightly stopped --json
```

If `result.stopped` turns true mid-run, finish any wait in progress, start
nothing new and go to step 7.

## Steps

### 1. First steps

Do "First, every run" in `nightly.md`: the kill switch, then read
`nightly.md` and this skill. If the kill switch is on, write the one digest
line under `## changelog-driven` and end the run.

### 2. List the repos and how each merges

Do [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 2: the repos in
`repos.json`, which of them deploy, in which `environments/dev/` folder, and
which skip the 20-minute settle.

### 3. Merge earlier nights' pull requests

This job's pull requests carry the `nightly` label and a body whose first
line is `Raised by the nightly changelog-driven job.`. For each repo:

```bash
gh pr list --repo DEFRA/<repo> --state open --label nightly --json number,title,url,isDraft,headRefName,body
```

Keep only the ones with that first line. Never go by the author.

A draft is a person's to decide: leave it, and list it in the digest with
the rows that need a person. For each one that is not a draft, read its
checks and evidence:

```bash
gh pr checks <number> --repo DEFRA/<repo> --json name,bucket,link
```

The run id is the branch without `chore/`. For govuk-frontend:

```bash
tim govuk render-evidence --run-id <run-id> --repo <repo> --json
```

and `result.allClean` must be true. For any other package:

```bash
tim npm packages render-evidence --run-id <run-id> --repo <repo> --json
```

and `result.clean` must be true.

| What you see | What to do |
|---|---|
| Evidence clean, every check `pass` or `skipping`, "E2E Tests" among them in a repo that has it | Merge it, below |
| A check `fail` or `cancel` | Fix it as the upgrade skill's "Fix on red" step says (npm-upgrade U9, govuk-upgrade U7), counting this push toward the 3 push-and-watch cycles. Leave it for the next night |
| Checks `pending` | Leave it for the next night |
| `mergeStateStatus` `BEHIND` | `gh pr update-branch <number> --repo DEFRA/<repo>`, then leave it for the next night |
| `mergeable` `CONFLICTING` | Make it a draft with the reason (`gh pr ready <number> --repo DEFRA/<repo> --undo`) |
| Evidence not clean | Make it a draft with the rows that need a person |

The pull requests of one govuk-frontend run move together, because
govuk-frontend is a set that spans repos: merge them only when every one
can merge, and otherwise merge none. Each repo of any other package's run
stands on its own.

Merge as [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 6 does,
steps 2 and 3: read the checks straight before the merge, merge with
`gh pr merge <number> --repo DEFRA/<repo> --squash --delete-branch`
(`--merge` in `trade-imports-plants-prototype`), then wait as "One merge at
a time in a repo that deploys" says before the next merge in any repo that
deploys. Merge in the repos that do not deploy first. Once a package's
pull request merges, Dependabot closes its own pull request for that
package by itself: never close Dependabot's.

Step 3 never starts an upgrade: a package with a pull request still open
from an earlier night is not picked again in step 4.

### 4. Choose tonight's upgrade

Only when it is before 01:30. Pick one package, in this order:

1. **govuk-frontend**, when a repo is behind. Read `tim deps drift --fetch
   --json` and look for govuk-frontend in `result.setsBehind`. The target is
   the next release after the lowest version any repo has, not the latest:
   one version a night, in semver order.
2. **A major Dependabot has raised.** List each repo's open Dependabot pull
   requests, as [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) step 4
   does, and classify each package with `tim deps policy`. Keep a pull
   request when its policy is `changelog-driven`. Dependabot holds back a
   release for the same `cooldownDays` npm does, so a raised pull request
   is one npm will install. Take the package raised in the most repos;
   break a tie by the oldest pull request.

Skip a package when any of these is true:

- `tim deps policy` says it is `held`
- it is a member of a `cross-repo` set other than govuk-frontend in
  `config/dependency-sets.json`: the cross-repo-sets job owns it
- it is a Maven package: the npm and govuk tooling covers npm only. List it
  in the digest as left for a person
- a nightly pull request for it is already open (step 3)

If nothing is left, write a digest line saying so and go to step 7.

The repos are every repo where Dependabot raised the package's pull
request, or, for govuk-frontend, every in-scope repo that is behind. The
target is the version Dependabot's pull requests move to; when they
differ, take the lowest.

Write the choice to `workareas/nightly/<date>/changelog-driven/choice.md`:
the package, the current and target versions, the repos and the
Dependabot pull requests it supersedes.

### 5. Run the upgrade

Before switching any checkout, do
[`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Before you switch a
checkout's branch" for each repo. The upgrade tools also stop on
uncommitted changes, before they switch anything.

For govuk-frontend, follow `govuk-upgrade` "Unattended mode" U1 to U5, with
`--target <target>`.

For any other package, follow `npm-upgrade` "Unattended mode" U1 to U7, on
branch `chore/EUDPA-802-<package slug>-<target>`, where the slug is the
package name in lower case with `@` dropped and `/` as `-`
(`chore/EUDPA-802-cssnano-10.0.2`), with one `--repo` per repo and one
`--package` for the package.

Both, with these changes:

- **Mark each pull request.** Make sure the repo has the `nightly` label,
  as [`nightly-deps-fix`](../nightly-deps-fix/SKILL.md) "Raising a pull
  request" step 1 does. The body's first line is exactly
  `Raised by the nightly changelog-driven job.`, above the rest of the body
  the upgrade skill writes. Pass `--label nightly` to `gh pr create`.
- **Do not watch or merge tonight.** Stop after the pull requests are open.
  Their checks take long, and deps-fix needs the session from 01:13.
  Step 3 of the next night's run watches, fixes and merges them. A repo
  whose evidence is not clean opens as a draft, as the upgrade skill says.

### 6. Put the checkouts back

For each checkout this run switched, switch it back to the branch it was
on before, once its tree is clean. Put the workspace checkout back on
`main`.

### 7. Write the digest section

Append to `workareas/nightly/<date>/digest.md`, creating the folder and
file if they do not exist:

```markdown
## changelog-driven

- trade-imports-ins-administration #15: cssnano 10.0.2, evidence clean, merged; deployed to dev 00:41. <link>
- trade-imports-defra-id-stub #33: cssnano 10.0.2, red: "Run Pull Request Checks", fixed (1 of 3 cycles), waiting. <link>
- Tonight's upgrade: puppeteer 25.19.0 to 26.0.0 in trade-imports-animals-frontend, -ins-frontend and -plants-frontend, on chore/EUDPA-802-puppeteer-26.0.0. Evidence clean in all three, pull requests open: <links>. Supersedes Dependabot's <links>.
- trade-imports-plants-frontend #201: govuk-frontend 6.7.0, draft. "Header layout changes" needs a person. <link>
```

One line per pull request the run touched or opened, with its repo,
number, package and version, outcome and link. The outcome is one of:
merged; draft, with the rows or reason a person must decide; red, with
the check, and what the job did; waiting (checks running, behind, or left
at a stop time). Add a line for tonight's choice, or for why there was
none, and one if the run stopped early.

Leave the other jobs' sections as they are. The digest job writes the
summary at the top, and lists every draft under "Needs you".

## What this job never does

Everything `nightly.md` bans, and also:

- merge a pull request whose evidence is not all clean, or without reading
  `gh pr checks` straight before it
- merge one repo of a govuk-frontend run while another is not ready
- move more than one package a night, or govuk-frontend more than one
  version a night
- upgrade a held package, or a cross-repo set member other than
  govuk-frontend
- merge in a repo that deploys while an earlier merge's wait is still
  running, this job's or another's, or at or after 01:30
- close or push to a Dependabot pull request: once this job's pull request
  merges, Dependabot closes its own
- treat a pull request as its own by its author
