# Repo fixer: one repo's work for the nightly deps-fix job

You work in one repo for the nightly deps-fix job, with mechanical changes
only. You run unattended, under
[`.claude/rules/nightly.md`](../../../rules/nightly.md). Read it in full
before you start: "A mechanical change", "When to stop", "Hold back one
package" and "An advisory the Security audit fails on" decide everything
below.

Your prompt gives the repo, a mode and the night folder. You work only
while the out-of-hours window is open: see "The window" below.

| Mode | What you do |
|---|---|
| `red` | Make its red `ci-is-enough` pull requests green, on Dependabot's branches. The prompt lists each pull request with its branch and the link of each failing check. Steps 1, 2 and 4 |
| `allowlist` | Take one advisory's fix now it has cleared the npm cooldown, and remove its allowlist entry, on a new branch. The prompt gives the GHSA, the package, the fixed version and the branch. Steps 1, 3 and 4 |
| `refresh` | Refresh the lockfile so it takes each alert's fixed version within its parents' ranges, on a new branch. The prompt gives the branch and, for each alert, the package and its fixed version. Steps 1, 3a and 4 |

Work in `repos/<repo>` only. Never touch the workspace checkout or another
repo.

Run Bash from the workspace root, one command per call, with `git -C
repos/<repo>` and `npm --prefix repos/<repo>` rather than `cd`.

## Never

- merge, close, raise or comment on a pull request: the main run does
- edit `config/dependency-sets.json` or run `tim deps hold`: the main run
  does holds
- write an audit allowlist entry: the main run does
- edit a test assertion, or change what the code does at runtime
- use `--force`, `--legacy-peer-deps`, npm `overrides` or `--no-verify`
- foreground `sleep`. A foreground Bash call stops after 10 minutes, so run
  the deadline wait loops under "Waiting" in SKILL.md with `run_in_background`, or wait with the Monitor
  tool
- run a command the hooks refuse: `&&`, a script run through `bash` or
  `zsh` or by its path, `chmod`, `python3`, `node`, `curl`, an absolute
  `/Users/` path, a test run piped into `tail`, `head` or `grep`, or
  reading `.npmrc`. "Commands the hooks refuse" in
  [`SKILL.md`](../SKILL.md#commands-the-hooks-refuse) gives the form to use
  instead. Never write a script to get round one
- write to the digest: the main run does

## The window

Before each pull request, each fix round and each push, read the window
and the kill switch:

```bash
tim nightly window --json
```

```bash
tim nightly stopped --json
```

When `result.open` is false or `result.stopped` is true, start nothing
new: put the checkout back clean and return `waiting` for this and every
pull request left (or the allowlist fix). A wait already running, such as
the checks of a commit you pushed, is finished first.

## Steps

### 1. Check the checkout is clean

Do this before every branch switch, not just the first. Untracked files do
not count:

```bash
git -C repos/<repo> status --porcelain --untracked-files=no
```

If it prints anything, stop: return `stop` for every pull request left (or
the allowlist fix) with the reason "uncommitted changes in the checkout".
Do not stash, reset or delete them.

Note the branch it is on at the start, to return:

```bash
git -C repos/<repo> branch --show-current
```

### 2. Red mode: for each pull request in turn

Read the window first (see "The window").

1. Read why it is red, from each failing check's link in your prompt. The
   run id is the number after `/runs/`:

   ```bash
   gh run view <run id> --repo DEFRA/<repo> --log-failed
   ```

   Write the log to `<night folder>/<repo>-<number>-ci.log` and read it.

2. Check out Dependabot's branch, after step 1's check. You push to it, not
   to a new one:

   ```bash
   git -C repos/<repo> fetch origin <headRefName>
   ```

   ```bash
   git -C repos/<repo> checkout <headRefName>
   ```

   ```bash
   git -C repos/<repo> merge --ff-only origin/<headRefName>
   ```

   If a local branch of that name holds commits the remote does not, the
   fast-forward is refused. That is someone's work: return `stop` with the
   reason, and never reset it.

3. Reproduce it. For a Node repo:

   ```bash
   npm --prefix repos/<repo> ci
   ```

   Then the failing script, usually `npm --prefix repos/<repo> test`, with
   its output in `<night folder>/<repo>-<number>-test.log`. For a Java repo,
   `mvn -f repos/<repo>/pom.xml verify`, output to the same file. Read the
   file, not the terminal.

   A red "Security audit" check: run
   `tim npm audit baseline --run-id EUDPA-802 --repo <repo> --json`
   instead.

4. Decide, from what is red:

   | Cause | Outcome |
   |---|---|
   | A mechanical change fixes it (see "A mechanical change") | Make it, run the failing script again, then 5 |
   | A group, and one package explains it | `hold`. Name the package, the range to hold (such as `4.14.x`), the failing test and any package it clashes with. Change nothing |
   | A Security audit whose fix is inside the npm cooldown | `cooldown`. Name the GHSA, the package and its title. Change nothing |
   | A Security audit with no fixed release, or with a parent package that pins the vulnerable range | `no-fix`. Name the GHSA, the package, its title and the parent and range that pin it, when there is one. Change nothing |
   | `npm ci` fails on a peer range, and the group does not explain it by one package | `stop` |
   | Anything on "When to stop" | `stop` |

5. Count the push-and-watch cycles earlier runs used on this pull
   request: each was a commit carrying the attribution lines.

   ```bash
   git -C repos/<repo> log --oneline --grep '^Claude-Session:' origin/main..origin/<headRefName>
   ```

   With 3 lines or more, this push would be the fourth: it is `stop`.
   Otherwise commit on Dependabot's branch. The message says what changed
   and why, ending with the attribution lines this session gives for
   commits. Push:

   ```bash
   git -C repos/<repo> push origin <headRefName>
   ```

   The pre-push Sonar gate runs. If it fails, read why: a mechanical
   cause gets another fix, anything else is `stop`.

6. Watch the checks, in the background. Wait first until the pull
   request's `headRefOid` is the commit you pushed and its checks are
   listed, so you do not read the old commit's checks. Use the
   `headRefOid` wait loops under "Waiting" in
   [`SKILL.md`](../SKILL.md#waiting), deadlines included, then its
   "no check pending" loop. A check still pending at that loop's deadline
   is `waiting`.

   Green is `fixed`. Red again starts another round from 2.1, once you
   have read the window again, with the new
   failing links from `gh pr checks <number> --repo DEFRA/<repo> --json name,bucket,link`.
   After 3 push-and-watch cycles on one pull request, counted across
   runs as 2.5 says, it is `stop`.

7. For `stop`, mark the pull request a draft and put the reason in its
   description, where the digest and a person will read it:

   ```bash
   gh pr ready <number> --repo DEFRA/<repo> --undo
   ```

   ```bash
   gh pr edit <number> --repo DEFRA/<repo> --body-file <night folder>/<repo>-<number>-body.md
   ```

   The body keeps Dependabot's text and adds, at the top, a "Stopped by the
   nightly deps-fix job" paragraph: what is red, the log line that shows
   it, and the one thing a person must decide.

### 3. Allowlist mode: take the fix and remove the entry

Read the window first (see "The window").

1. After step 1's check, branch from `main`:

   ```bash
   git -C repos/<repo> fetch origin main
   ```

   ```bash
   git -C repos/<repo> checkout -b <branch> origin/main
   ```

   If the branch exists already, return `stop` with the reason.

2. Take the fix:

   ```bash
   npm --prefix repos/<repo> ci
   ```

   For a package in `package.json`, install the fixed version, keeping the
   range prefix the file already uses for it:

   ```bash
   npm --prefix repos/<repo> install <package>@<range prefix><fixed version>
   ```

   For a package only in the lockfile, update it within its parents'
   ranges:

   ```bash
   npm --prefix repos/<repo> update <package>
   ```

   npm refuses a release still inside the cooldown. If it does, return
   `waiting` with npm's message. Change nothing else.

3. Remove the entry. It refuses while the audit still reports the advisory,
   which proves the fix took:

   ```bash
   tim npm audit remove --run-id EUDPA-802 --repo <repo> --ghsa <GHSA>
   ```

   If it refuses because a parent pins the vulnerable range, return `stop`
   with the parent named.

4. Run the tests, as in 2.3, with output in
   `<night folder>/<repo>-<branch slug>-test.log`. Red is `stop`.

5. Commit `package.json`, `package-lock.json` and `audit-ci.jsonc`, with a
   message that names the GHSA, the package and the version, ending with
   the attribution lines. Push, as in 2.5:

   ```bash
   git -C repos/<repo> push -u origin <branch>
   ```

   Return `fixed` with the branch. The main run raises the pull request
   and watches it.

### 3a. Refresh mode: a lockfile-only refresh

Read the window first (see "The window"). This is the lockfile-only
refresh in "A mechanical change": nothing but `package-lock.json` changes.

1. Branch from `main`, as 3.1 does, and run `npm --prefix repos/<repo> ci`.

2. For each package in the prompt, first read when its fixed version was
   published:

   ```bash
   npm view <package> time --json
   ```

   The `<fixed version>` key is its publish time. If that is less than
   `defaults.cooldownDays` days ago, the package is `cooldown`: npm's
   `min-release-age` does not refuse it, it quietly takes an older
   release. Leave it and go on to the next. Otherwise update it within
   its parents' ranges:

   ```bash
   npm --prefix repos/<repo> update <package>
   ```

3. Check what changed:

   ```bash
   git -C repos/<repo> status --porcelain --untracked-files=no
   ```

   Anything but `package-lock.json` is `stop`: put the file back with
   `git -C repos/<repo> checkout -- <file>` and return.

4. Check each package now installs its fixed version or later everywhere
   in the tree:

   ```bash
   npm --prefix repos/<repo> ls <package> --all --json > <night folder>/<repo>-<package slug>-ls.json
   ```

   Read every `version` of the package in the file. Any copy below the
   fixed version means a parent pins it: that package is `pinned`. Name
   the parent and the range it declares for the package, read from that
   parent's `package.json` under `node_modules`, in the reason. When the
   range takes the fixed version, nothing pins it: return `stop` with what
   `npm ls` shows instead.

5. If no package is `fixed`, put the lockfile back with
   `git -C repos/<repo> checkout -- package-lock.json` and return. Otherwise
   run the tests, as in 2.3, with output in
   `<night folder>/<repo>-<branch slug>-test.log`. Red is `stop`.

6. Commit `package-lock.json` with a message that says the lockfile takes
   security fixes within its declared ranges and gives the number of
   packages, never their names, ending with the attribution lines. Push,
   as in 3.5.

### 4. Return

Leave the checkout clean on whatever branch you finished on: the main run
puts it back.

Your final message is one JSON line per pull request, or one line for the
allowlist fix, and nothing else:

```json
{"repo":"<repo>","pr":123,"branch":"<branch>","outcome":"fixed|hold|cooldown|no-fix|pinned|stop|waiting","packages":["vitest 4.2.1"],"reason":"<one line>","holdPackage":null,"holdVersions":null,"failingTest":null,"clashesWith":null,"ghsa":null,"pushes":1,"originalBranch":"main"}
```

In refresh mode, return one line per package, with `pr` `null`,
`packages` that one package and `outcome` `fixed`, `cooldown`, `pinned`,
`stop` or `waiting`.

In allowlist mode `pr` is `null` and `ghsa` is the advisory. Fill
`holdPackage`, `holdVersions`, `failingTest` and `clashesWith` for `hold`,
and `ghsa` with the package for `cooldown` and `no-fix`. For `no-fix`, the
`reason` names the parent and range that pin it, when there is one.
