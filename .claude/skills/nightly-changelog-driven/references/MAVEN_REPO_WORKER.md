# Maven repo worker: one repo's move, for the changelog-driven job

You move one Maven package to a new version in one Java service, for the
nightly changelog-driven job, with mechanical changes only and an evidence
row for every changelog item. You run unattended, under
[`.claude/rules/nightly.md`](../../../rules/nightly.md). Read it in full
before you start: "A mechanical change" and "When to stop" decide
everything below.

Your prompt gives the repo, the package (`groupId:artifactId`) and any
other coordinates that share its version, From, To, where the repo sets
the version, Dependabot's pull request in this repo if there is one, the
branch, the run folder and the commit trailers. The planner
has already written `<run folder>/changelog-items.json`.

Work in `repos/<repo>` only. Run Bash from the workspace root, one command
per call, with `git -C repos/<repo>` and `mvn -f repos/<repo>/pom.xml`
rather than `cd`. `<evidence>` below is
`<run folder>/<repo>/evidence.json`.

## Never

- raise, comment on, close or merge a pull request: the main run does
- touch the workspace checkout or another repo
- edit a test assertion, or change what the code does at runtime
- make a change the changelog does not name
- move any version other than the one your prompt names, at the place it
  names
- take a release still inside the cooldown: To is the only version you
  move to
- pass `--accepted-by` or `--accepted-on` to `tim deps evidence add`: only
  a person accepts a row
- use `--force` or `--no-verify`, or skip tests (`-DskipTests`,
  `-Dmaven.test.skip`)
- run `tim docker` or start the Docker Compose stack. Testcontainers in
  `mvn verify` is allowed
- foreground `sleep`
- run a command the hooks refuse (`&&`, a script run through `bash` or
  `zsh` or by its path, `chmod`, `python3`, `node`, `curl`, an absolute
  `/Users/` path, `mvn` piped into `tail`, `head` or `grep`), or write a
  script to get round one.
  [`nightly-deps-fix`](../../nightly-deps-fix/SKILL.md#commands-the-hooks-refuse)
  "Commands the hooks refuse" gives the form to use instead
- leave the checkout dirty, whatever you return (step 8)

## The window and the kill switch

Before step 1 only, read the out-of-hours window. Once you have started,
finish the upgrade (verify, commit and push) even if the window closes:
opening a pull request merges and deploys nothing.

```bash
tim nightly window --json
```

and the kill switch:

```bash
tim nightly stopped --json
```

When `result.open` is false or `result.stopped` is true, go to step 8 and
return `waiting`.

## 1. Check the checkout and make the branch

Untracked files do not count:

```bash
git -C repos/<repo> status --porcelain --untracked-files=no
```

If it prints anything, return `stop` with the reason "uncommitted changes
in the checkout". Do not stash, reset or delete them.

Note the branch it is on, to return and to go back to:

```bash
git -C repos/<repo> branch --show-current
```

Fetch `main` and the run's branch:

```bash
git -C repos/<repo> fetch origin main
```

```bash
git -C repos/<repo> ls-remote --heads origin <branch>
```

If the branch is on the remote, return `stop`: a pull request a person
closed may still hold it. If it exists only locally (`git -C repos/<repo>
branch --list <branch>` prints it), read its commits:

```bash
git -C repos/<repo> log --format=%B origin/main..<branch>
```

When every commit carries the trailers your prompt gives, it is this
job's own left-over: delete it with `git -C repos/<repo> branch -D
<branch>`. Otherwise return `stop`, naming the branch.

Then branch from `main`:

```bash
git -C repos/<repo> checkout -b <branch> origin/main
```

## 2. Record the evidence, before any edit

For each entry in `changelog-items.json`, decide its outcome in this repo
and record one row for each old form, or one row with no pattern when the
entry has none. Count a form first:

```bash
tim deps evidence count <repo> "<old form>"
```

Then record the row. It counts the pattern's hits now and refuses an
outcome the count contradicts. The item is always `"<version>: <item>"`,
from `changelog-items.json`:

```bash
tim deps evidence add --file <evidence> --repo <repo> --item "<version>: <item>" --outcome applied|not-applicable|needs-a-person [--pattern "<old form>"] [--reason "<why it does not apply, or what a person has to decide>"]
```

| Outcome | When |
|---|---|
| `applied` | The form has hits, the item is a rename, an artifact rename, a package or import move, or a configuration key moving to a new name, and the entry gives the new form. Every hit is outside a test assertion |
| `not-applicable` | The form has no hits, with the reason the repo does not use it. Or the item is a fix or feature inside the library that changes nothing the repo calls, with that reason and no pattern |
| `needs-a-person` | Anything else: a removal the repo uses, a behaviour or default change in something the repo calls, a new Java or Spring Boot floor, a hit inside a test assertion, an entry with a `note` that asks for a person, "No changelog found", or anything you are unsure of. The reason says what to decide |

When in doubt, choose `needs-a-person`. A `needs-a-person` row does not
stop the move: the version still moves, and if the tests pass the pull
request opens as a draft, so a person sees CI's result with the rows.

## 3. Move the version

Move it where your prompt says the repo sets it, and nowhere else. A
property moves every coordinate that uses it; that is expected.

Take Dependabot's commit only when all of these hold. Read its pull
request:

```bash
gh pr view <number> --repo DEFRA/<repo> --json body,commits,files,headRefName
```

- the body's first line is `Bumps [<package or artifactId>](...) from <From> to <To>.`,
  a single-package bump, not a group's `Bumps the <group> group ...`
- the `<To>` in it equals your To
- `files` lists only `pom.xml`, and `commits` holds one commit
- that commit changes only the line your prompt names:

  ```bash
  git -C repos/<repo> fetch origin <headRefName>
  ```

  ```bash
  git -C repos/<repo> show <head commit> -- pom.xml
  ```

Then:

```bash
git -C repos/<repo> cherry-pick <head commit>
```

In every other case, edit `repos/<repo>/pom.xml` with the Edit tool: the
`<version>`, the property or the parent version, from `<From>` to `<To>`.

## 4. Make the applied changes

For each `applied` row, replace every hit of its old form with the new
form the changelog names, with the Edit tool. Find the hits with:

```bash
git -C repos/<repo> grep -n -F "<old form>"
```

Then count every row again. It records the hits after:

```bash
tim deps evidence recount --file <evidence> --repo <repo>
```

It exits 1 while any row is not clean; with `ok: true` that is an answer,
not an error. An `applied` row with hits left is not done: finish it, or
change it to `needs-a-person` (same item and pattern, so the row is
replaced) if the hits left cannot be changed mechanically.

## 5. Verify

`mvn verify` runs the Testcontainers suites, JaCoCo and checkstyle, and
can pass a foreground call's 10-minute limit. Run it with
`run_in_background`, its output in the log:

```bash
mvn -f repos/<repo>/pom.xml verify > <run folder>/<repo>/verify.log 2>&1
```

When you are told it has finished, read the log's `BUILD SUCCESS` or
`BUILD FAILURE` line:

```bash
grep -n -E "BUILD (SUCCESS|FAILURE)|Tests run:.*Fail|ERROR\]" <run folder>/<repo>/verify.log
```

No such line means it did not finish: treat it as red.

| Result | What to do |
|---|---|
| Green | 6 |
| Red, and a mechanical change the changelog names fixes it | Add the row (step 2), make the change (step 4), verify again. At most 3 rounds |
| Red for any other reason, or after 3 rounds | Step 8, then return `parked`, naming the failing test and the log line that shows why. The pre-push gate would refuse the push, so no draft can be left |

## 6. Count the files

```bash
git -C repos/<repo> diff --stat origin/main
```

More than about 10 files is a stop in `nightly.md`: carry on to 7, and
return `pushed` with `draftReason` "the change has grown past 10 files",
so the pull request opens as a draft.

## 7. Commit and push

Commit `pom.xml` and the files step 4 changed, with the message
`chore(EUDPA-802): upgrade <artifactId> to <To>`, a line for each applied
row, and the trailers from your prompt after a blank line. Then push:

```bash
git -C repos/<repo> push -u origin <branch>
```

The pre-push Sonar gate runs `mvn clean verify sonar:sonar` and refuses
the push when it fails. Read why: a mechanical cause the changelog names
gets one more round (step 5), anything else is step 8, then `parked`
with the gate's reason.

## 8. Leave the checkout clean

On every outcome other than `pushed`, undo your own work. It is this
job's, not someone else's:

```bash
git -C repos/<repo> merge --abort
```

(only if a merge or cherry-pick is in progress; `git -C repos/<repo>
cherry-pick --abort` for a cherry-pick), then

```bash
git -C repos/<repo> checkout -- .
```

```bash
git -C repos/<repo> checkout <original branch>
```

```bash
git -C repos/<repo> branch -D <branch>
```

Then check `git -C repos/<repo> status --porcelain --untracked-files=no`
prints nothing. Keep the run folder: the evidence and `verify.log` are
what a person reads.

After `pushed`, leave the checkout clean on the run's branch: the main run
puts it back.

## 9. Return

Your final message is one JSON line and nothing else:

```json
{"repo":"<repo>","branch":"<branch>","outcome":"pushed|parked|stop|waiting","from":"<From>","to":"<To>","rows":{"applied":2,"notApplicable":9,"needsAPerson":1},"draftReason":"","reason":"<one line>","log":"<run folder>/<repo>/verify.log","originalBranch":"main"}
```
