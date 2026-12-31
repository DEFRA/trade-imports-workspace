# BUILD phase

The second phase of the `requirements-pipeline` skill. Runs
[`../workflow/increment-build-loop.js`](../workflow/increment-build-loop.js) over
a backlog the DISTIL phase ([`DISTIL.md`](DISTIL.md)) wrote, from **the session
you are in**. There is no orchestrator tier below you and no subagent between
you and the loop.

## Why there is only one tier

An earlier design put two orchestrators above the loop, so that a subagent could
absorb the diffs and test logs and then die with them. **It does not work: a
subagent cannot invoke the `Workflow` tool**, so the middle tier could never
start the thing it existed to drive.

It was also solving a problem that had already been solved. The loop's own
`agent()` calls are the death boundary — every one of them lives and dies inside
the workflow, and the session that invoked it absorbs only the return value.
Your context grows by one short result per run, however many increments the run
built.

**The loop derives its own next increment.** It asks `tim backlog next` after
each one lands and keeps going until `stopAfter` increments have landed or
something stops it, so a run outlives the session's attention rather than
needing a turn per increment. You build the args once, launch once, and read the
result.

## PARAMETERS

The user gives the workarea and the epic. Everything else is worked out or
defaulted. Never ask for a value the list below says how to derive.

```
workspace     the root of the workspace clone this session runs in, as a tilde
              path: the folder `git rev-parse --show-toplevel` prints, with
              your home folder written as ~. The run builds in that clone.
              null makes the run resolve it from the session folder
workarea      path under workareas/ holding backlog.json, e.g. shared/my-programme
lifecycle     full (default) | branch. branch builds onto one existing
              long-lived branch, raising no ticket and merging nothing: see "Branch
              lifecycle" below. Use it only when the user names such a branch
branch        full: the BASE branch every increment cuts its own off and
              merges back into. Default main.
              branch: the WORKING branch itself, the one the user named.
              Never main or master
scope         conventional-commit scope for landing commits. Default the
              backlog envelope's `programme`
executor      claude (default) | codex
stopAfter     how many increments may LAND before the run stops. A positive
              number, or "all". Default 1, or the count the user names ("the
              next 3"). It counts landings, not attempts
increments    null to drain the backlog, which is the normal run. A list of ids
              only where the user named exactly what to build
jiraProject   default EUDPA
epic          parent epic every raised ticket hangs off. The one thing
              a run must be told
inDev         the board's working status. Read it from the board's
              transitions (below) rather than asking
doneStatus    the board's finished status, the same way
board         numeric id of the board tickets are moved onto. 13780 is
              EUDPA. Default 13780
requireApproval      whether EVERY PR of an increment needs an approving review
              on GitHub before the loop merges ANY of them, on top of the
              multi-agent review, adversarial verification and judge every
              increment already goes through.
              Default false
approvalWaitMinutes  how long the merge stage waits for those approvals before
              stopping with every PR open. Default 20
repos         the backlog envelope's `repos` map, whatever its keys, copied
              in full: a workspace-relative path and a GitHub owner/name slug
              per key. DISTIL wrote it:
                jq '.repos' workareas/<workarea>/backlog.json
              Its keys are the programme's own: frontend, backend and tests in
              one backlog; perftests, stub, idstub, insfrontend and gateway in
              another. Ask only when that prints null (a backlog older than the
              field). Never type it from memory and never default to the
              animals repos: the same key names different repos in different
              programmes, and a path typed from memory is how a plants
              increment ends up built in the animals frontend. The loop's
              preflight stops the run when the args and the envelope differ.
              Under the full lifecycle the key workspace is the workspace
              repo itself, at path "." — see "The workspace repo" below.
              No entry carries requireApproval, the workspace's included
models        {} for the recommended split, pass that unless the user asks
              for something else. Three tiers, each optional. think (default
              opus) plans and judges: plan (a fast row's plan goes to the
              code tier instead), plan review, judge, the consistency
              reviewer, the one reviewer a fast row's whole change gets,
              and a theme's engineering reviewers and judge.
              code (default sonnet) writes and repairs code: implement, the
              per-group style and code reviewers the row's rigour runs, the
              finding verifiers, fix,
              the style re-review of the fix, the ladder, CI fix, the style
              review of a CI fix and its style fix, and a theme's fixer and
              ladder. light (default haiku) runs a command and
              reports what it said: everything else, the start stage
              included. A tier left out takes
              its default; 'inherit' uses the session model instead. heavy is
              a deprecated alias for setting think and code together
e2e           where a row's end-to-end proof comes from: targeted (the
              recommended default: the baseline reads every check on each
              repo's open pull request instead of running rungs, and the
              ladder's e2e rung runs only the specs the change reaches),
              local (the whole suite in the gate's e2e phase against the
              workspace stack, and a baseline that runs every rung locally)
              or ci (no local e2e at all, no stack lease, no images built;
              the baseline runs unit and FIT locally and reads each repo's
              open pull request for its e2e evidence). Pass targeted unless
              the user asks otherwise — see "Choosing e2e" below
resumeFrom    the earliest stage the FIRST row may enter at: null (default) to
              take it from the row's own attempt record, or build to ignore
              that record and rebuild the row from the top. Set build when a
              row has stopped twice at the same stage and the preserved work
              is suspect; leave it null otherwise — see "Resuming a row" below
rigour        how much of the pipeline every row of this run gets: full (the
              whole pipeline), standard (one plan review, and style
              reviewed across the theme rather than per row) or fast (a code-tier plan, no plan review and one
              code reviewer across the whole change). Default standard; pass
              that unless the user asks otherwise. One value governs the
              whole run, and a row may carry its own, which wins for that
              row. Nothing has to be set per row — see "Choosing rigour"
              below
```

### Resuming a row

A row that stopped before it landed carries an `attempt` record, and the next
launch restores its work, proves it with the gate's unit and FIT phases, reads
its reviewed plan back, and enters the pipeline at the stage the attempt
reached. A relaunch therefore costs the ladder rather than the whole pipeline.
Nothing to set up: it happens from what the backlog already records.

Where the work is not on this machine, or will not go green, the row drops back
on its own — to the top, or to the implementor. `resumeFrom: 'build'` is for the
case where you want the record ignored anyway.

A large row lands across attempts this way. The implementor never stops on the
judgement that a row looks too big for one run: it builds in the plan's order
(sections 1 to 3, each step with its tests from section 4), step by step,
keeping the tree loading, until its own context or turn budget is near its end,
then stops `ok:false` with the work staged and the steps done and the next step
named. The preserve stage saves it, copying that sentence word for word into the
row's `ATTEMPT FAILED` note and the wip commit's body. The next attempt's
implement prompt says it resumes and where the saved work is (wip commits to
read with `git show`, or patches back in the tree), and the implementor carries
on from that next step without assessing the whole row again.
Stopping with nothing written is not allowed. A split is a person's or the
orchestrator's call, which the implementor may suggest in its notes after
building as far as it got.

**A resume stage with no attempt record behind it builds from the top.** The
stage that reads the row reports the record and the stage to resume at
together, and the two have to agree: the resume stage is read *from* the
record. When one comes back without the other, the loop logs
`resuming at <stage> needs an attempt record, and none came back — building it
from the top` and builds the row from the plan stage, rather than entering the
restore stage with nothing to restore. Expect that line to be rare: the
reporting stage's schema requires both. It cost Design Release 2.1's
manage-notifications theme a run on 27 November, when the record was optional
and a light agent returned `resumeAt: ladder` without the attempt it had read
that from — the restore stage then died on it and took the whole run with it,
with no stop reason, so none of the recovery below applied.

Record `resumeFrom` in `build-args.json` with the rest, but **default it back to
null on a relaunch** rather than carrying last time's value over, which is the
opposite of what `e2e` does. `e2e` is a property of the machine; a forced
`resumeFrom` is an answer to one specific stop, and carrying it into the next
launch would silently rebuild rows that had nothing wrong with them.

### Choosing e2e

**Pass `targeted` unless the user asks otherwise.** It is what a developer does:
run the tests that cover the change, push, and let CI run everything. The two
other values are there for the cases below, and `local` in particular is a
deliberate choice to pay for a full local proof.

**What `targeted` does depends on the lifecycle, and only one half of it is
lifecycle-bound.** The narrowed ladder rung applies to both. The pull-request
baseline applies to the **branch lifecycle only**: a full-lifecycle run cuts a
fresh branch per increment and raises its pull requests after the build, so at
baseline time there is nothing to read, and that run keeps its local baseline
gate — narrowed by the same `--e2e`. The loop derives this itself
(`BASELINE_FROM_PULL_REQUESTS`), so `targeted` is safe to pass either way; this
is what it means in each.

**Why `targeted`'s baseline reads the pull requests instead of running rungs.**
Under the branch lifecycle every repo a row still to build works in already has
an open pull request — the run refuses to start without one — and at baseline time the branch holds only what
that pull request has already run every check against, on CI's own machines. So
the baseline's question is already answered, for free. It costs nothing extra in
time either: the run is going to block on the pull request's slowest check
anyway, and every other check on the same pull request arrives inside that same
wait. Running them again locally adds tens of minutes and adds failures CI does
not have — a suite racing a 22-service stack for one laptop's memory times out
in ways an unloaded CI runner never does.

Two real stops on Design Release 2.1's manage-notifications theme, both before
the theme had built anything, were of exactly that kind: five `@visual`
screenshots whose macOS baselines were stale while CI's Linux ones were current,
and a 5-second socket timeout in a metrics test under a full stack. Neither was
the row's doing and neither reproduced on CI.

Reach for the others when:

- **`local`** — there is no CI to lean on (no pull request yet, a GitHub
  outage), or you are debugging the stack itself and want every rung run here.
  Work out whether this machine can take it, one call per command:

  ```
  docker info --format '{{.NCPU}} CPUs, {{.MemTotal}} bytes'
  ls config/machine.json
  tim docker lease status --json
  ```

  Docker holding under half the machine's memory, or no `config/machine.json`
  because `tim build tune --write` has never run here, both say this machine
  cannot take a full local run. Say which of the two decided it.
- **`ci`** — this machine has no stack at all, or no capacity to run one.
  Nothing runs here.

A `ci` run leaves the end-to-end proof to the pull requests, which run each
repo's own domain plus the specs elsewhere carrying its service tag
(`config/e2e-tests-pr-scope.json`), and CDP runs each service's whole family
after deployment. The loop still stops at `ci-red`. A `local` run's gate takes the
same scope and runs it the same way: the suites whole in its `e2e` rung, then the
tagged specs from every domain in an `e2e-tagged` rung.

Under `targeted` the gate runs its E2E rung narrowed to the row's own change:
**the spec files the row has changed, and nothing else**. The loop passes
`--base HEAD`, so that is the row's uncommitted work — the ladder runs before
the land stage — rather than every row the theme has landed so far. A theme-end
gate passes the base branch instead, because the whole branch is what it
reviews. Imports are never followed. `tim/src/build/changed-scope.js`
is the contract, and says why: Playwright's `--only-changed` cannot narrow this
suite, because every spec imports the `@fixtures` barrel and that imports the
`@page-objects` barrel, so one changed page object selects 871 tests in 173 files.
**So a change to a page object, a fixture or a journey flow selects no spec of
its own here, and the pull request's whole-suite run is its only proof.** A repo
the row never touched plans no E2E rung at all.

**A performance rung is left to its own pull request under `targeted`**, and
listed in the result's `e2e.leftToCi` with the check that covers it. No spec
scopes a performance rung, so nothing narrows it: it measures whole journeys
through every service, and running it here starts the whole stack for a change
its own pull request already proves against one. The perftests repo's `Smoke
run against the workspace stack` check starts the stack on its own runner and
runs the suite against it. Keeping it out of a targeted gate is what lets the
stack stay as narrow as the row's own specs need, which is also the stack least
likely to fail: the services only the performance suite reaches — the Service
Bus emulator, the dynamics gateway, toxiproxy and mssql — stay down.

Under `local` the performance rung still runs, and the gate starts the stack
again for every domain when the lease covers fewer, because the rung asks for
all of them.

`--covered-spec` runs a spec whether or not the row changed it, named repo-first
(`tests:tests/animals/e2e/features/amend.spec.ts`). **The loop passes none** —
it is for a gate you run by hand. Filling it from the scenarios' coverage links
in `openspec/coverage/` would let a row re-prove behaviour it changed without
touching the spec that covers it; until then, that case is the pull request's
alone.

The loop passes its `e2e` to every gate it runs as `tim build gate --e2e
<local, targeted or ci>`. Under `ci` the gate runs no E2E rung, takes no stack lease and
starts no stack; it lists the rungs it left out in its result's
`e2e.leftToCi`, and the loop's wait for the pull requests' checks gates the
merge. A clone with no stack at all can also set `"e2e": "ci"` in its own
`config/machine.json`, so a gate run by hand there leaves E2E to CI too (see
[`machine-tuning.md`](machine-tuning.md)). It is opt-in per machine: the
pull request's E2E run follows `config/e2e-tests-pr-scope.json` and may run
less than the local gate would, so say so in the row's evidence when a row
lands with only CI E2E.

Record the answer in the theme's `build-args.json` so a relaunch after a stop
defaults to it and needs a confirm rather than the question again. A relaunch is
the moment to change it: a stack failure, or a unit rung timing out in files
that pass alone, both say `ci`.

Every `build-args.json` written before this parameter existed lacks it, and the
loop stops before its first agent naming the missing key. That is deliberate
rather than a migration left undone: the right value depends on the machine the
launch runs on, and a theme can move between machines, so no value was guessed
on anyone's behalf. Work it out from the three commands above and add it.

A `lifecycle: 'full'` run goes ticket → branch → build → PR → CI → merge → ticket
done. A `lifecycle: 'branch'` run goes branch check → build → push → find the
open PR → CI → done, and passes every Jira key, `requireApproval` and
`approvalWaitMinutes` as `null` ([Branch lifecycle](#branch-lifecycle)).

**This skill passes `requireApproval: false` unless the user asks otherwise,
and that is the point.** The workflow itself has no default for this key —
a run without it stops before any agent — so this default is something the
skill supplies, not something the loop falls back to. By the time an
increment reaches the merge stage its plan has been reviewed before any code
existed, and its code has been through a style reviewer and a code reviewer per (repo, language) group, a
consistency reviewer across the whole change, a verifier that tries to refute
every functional finding and keeps every code-quality finding that code does
not prove wrong, a judge that rules every survivor fix-now, defer or reject,
a style re-review of the fixer's own hunks, and a style review of every commit a CI fixer
pushes, without a human in the loop.

What a given increment got depends on its `rigour` — see "Choosing rigour"
below. On a branch run, `standard` moves style review from each row to one
review of the theme's whole change once its last row lands. `fast` reads the whole change with
one reviewer, and the judge does the verifier's work on each of its findings
before it rules. The plan lint, the gate, the ladder — which at `fast` also
judges the spec sync and the `Probes:` and `Docs updated:` lines — the style
re-review of the fixer's hunks and the style review of every commit a CI fixer
pushes run whatever it is.

**That multi-agent review, verification and judgement IS the review.** A GitHub
approving review on top of it is a second, *human* gate, and a run that has to stop
and wait for one cannot run 24/7 — which is the whole point of this loop.

Set `requireApproval: true` only when the user asks, in as many words, for a
human approval gate in front of every merge. Never set it because a programme
or a repo seems to need one, and never write "waits for approval" into a row,
a note or a handover. With it on, every PR of an increment needs an approving review on GitHub
before the merge stage may merge any of them, and the loop's whole-increment
approval sweep, `awaiting-approval` and `changes-requested` stops (below)
apply exactly as they always have. Because GitHub refuses to let an author
approve their own PR, the approver is always **somebody other than whoever
the run is credentialed as**, so a run under `requireApproval: true` is not
unattended: it will stop and wait for a colleague, and a large `stopAfter`
will likely hit that wait at the very first increment — say so when a user
asks for one. **To get the old (human-gated) behaviour back, pass
`requireApproval: true` explicitly.**

**The gate, when it is on, covers the whole increment, not one PR at a
time.** The merge stage collects an approval for every PR before it merges
any of them, so a reviewer who approves the frontend and leaves the tests
repo waiting no longer gets half an increment on `main`. Tell a reviewer
they owe the increment *all* of its PRs — approving one of two is the same
as approving neither.

### Choosing rigour

`rigour` says how much a change is planned and read. It never says whether its
tests pass: the plan lint, the gate at whatever phases the row owes, the ladder,
the style re-review of the fixer's hunks, the style review of every CI fixer
commit and, on a branch run, the theme's engineering review all run at every
preset. Style review always runs too. On a branch run at `standard` or `fast`,
it runs once over the theme's whole change rather than on each row. A run that
builds no theme keeps the row's style reviewers at every preset.

| preset | what runs |
|---|---|
| `full` | A `think`-tier plan, reviewed in full once, and revised whenever that review sends it back, with a second pass that re-checks only that review's findings; a style reviewer for every (repo, language) group but a documentation one, and a code reviewer for every group; a consistency reviewer across the change; a verifier per group of findings; then judge, fix, ladder |
| `standard` | The same, with that second pass run only when a finding is structural, or when the review sends the plan back naming nothing — and the style review moved from each row to the theme's whole change on a branch run |
| `fast` | A `code`-tier plan with no review; one `think`-tier code reviewer across the whole change, which also takes the consistency reviewer's cross-file lens, the plan's own decisions and the implementor's notes; no consistency reviewer; no verifier — the judge does the verifier's work on each finding before it rules; and style review as at `standard` |

**One value governs the whole run, and that is the only answer a launch owes.**
Pass `standard` unless the user asks otherwise. Every row takes it, and a theme
can be built start to finish without a single row setting anything.

**A row may carry its own, which wins for that row.** It lives in
`backlog.json`, not in the args, so it persists across launches and machines:

```
tim backlog set <workarea> <id> --rigour full
```

So the question at a launch is "what does this theme get?", and the per-row
override is there for the row that argues for something else.

To see where a row might:

```
tim build rigour <workarea>
```

It writes nothing, and it reads no code. It keys on each todo row alone — its
repos and its kind: no backlog repo, or a docs or test row, proposes `fast`;
more than one service repo proposes `full`; anything else proposes `standard`. A
row that already sets its own keeps it, reported as set on the row. Show the
output with the other answers, say in as many words that the proposal cannot see
the code, and treat "press on" as a complete answer to the whole table:

```
e2e: ci   (Docker 8.2/19.3GB, no machine.json — local e2e not viable)
rigour: standard

inc-031  standard  Address list page
                   one service repo, frontend
inc-033  full      Submit a notification
                   backend and frontend: a contract between repos
inc-039  fast      Record the journey in the behaviour spec
                   a docs row changes no production behaviour
```

Raise a row to `full` when the change extends something other rows build on, or
when it is the one a reviewer would want to read twice. Drop one to `fast` when
the behaviour is already on `main` and the row is a test and a spec sentence.

Record `rigour` in the theme's `build-args.json` with the rest, so a relaunch
defaults to it. A relaunch is the moment to raise a row that has stopped twice:
`tim backlog set <workarea> <id> --rigour full`.

### The workspace repo

A programme that changes the factory — tim, `gates.json`, the stack scripts,
docs — builds the workspace repo like any other, under the full lifecycle. Its
entry in the envelope's `repos`, and so in the args, is

```js
workspace: { path: '.', github: 'DEFRA/trade-imports-workspace' }
```

- **No approval gate, here or on any repo.** The workspace PR merges on green
  like every other. Its changes steer every later run, and the reviewers,
  the adversarial verifier and the judge are what guard them. Never add
  `requireApproval` to a repo's entry. The loop still honours one it finds:
  that repo's PR then needs an approving review before **any** PR of the
  increment merges, and the run stops at `awaiting-approval`. A backlog
  written with one on its workspace entry predates this rule: take it out of
  the envelope, run `tim backlog check`, and leave it out of the args.
- **What never rides in a workspace commit.** The files the workspace carried
  in when the increment started and anything under `workareas/` the row does
  not name — the loop's own `backlog.json` writes, plans and logs above all.
  `tim build start` writes every carried file to
  `workareas/<workarea>/logs/<id>-carried.txt`, names those outside
  `workareas/` (at most 50) as `preexistingDirty`, and counts the rest in
  `preexistingDirtySummary`, so its JSON line stays small however dirty the
  workspace is. The land stage commits there by explicit path; the loop then
  reads what the branch commits straight from git (`git log --name-only`),
  looks up in the carried-files list any committed path the result could not
  name, and stops at `land-leaked`, pushing nothing, if the commit holds either
  or a list cannot be read.
- **Merge order.** The workspace PR merges last, after every other PR,
  wherever the row lists it: the next increment runs on it, so it changes only
  once everything built alongside it has merged.
- **Back to main.** Once the increment has merged, the loop switches the
  workspace back to the base branch and fast-forwards it, carrying its
  uncommitted files, so the next increment runs on the merged factory. It
  stops at `workspace-not-on-base` if it cannot. An increment that stops
  before it merges leaves the workspace on the increment branch, and
  `stopped.detail` says so: put it back once the increment is settled.
- **Changing the factory mid-run.** On the increment branch, a change to tim,
  `gates.json` or the stack scripts takes effect at once for the rest of that
  increment, and the gate re-ups the stack when `docker/stack` or
  `tim/src/stack` changed. A change to the loop script takes effect from the
  **next launch** only: a running loop never re-reads it.
- **An increment that leaves the workspace out** does not touch it. A plan
  that would write there, `openspec/` included, needs `workspace` among the
  row's repos.

See [`../workflow/README.md`](../workflow/README.md#the-workspace-repo-as-one-of-the-repos).

**Confirm the two status names against the board before the first increment.**
They are board configuration, not constants, and a wrong one stops every
increment at the start stage:

```bash
tim jira transition <ANY-EXISTING-KEY> --list
```

On EUDPA the working status is `In Dev` and the finished status is `Done`; the
args use those names. The done stage closes each ticket with
`tim jira transition <KEY> "<jiraDoneStatus>" --json`,
which `Bash(tim:*)` allows.

Do not take a status name from a command's `--help` text — that is example
wording, not this board's workflow.

**A raised ticket lands in the board's backlog, and no status gets it out.**
Board membership is not a field on the issue and is not implied by status — two
tickets identical in every field sit one on the board and one in the backlog.
So the start stage (`tim build start`) moves it onto the board after it sets the
working status, and reports `movedToBoard`. The loop treats anything but true
there as `ticket-failed`, because a ticket the team cannot see on a run that
otherwise looks clean is the failure worth catching loudly. The call is
idempotent, so it runs on reused tickets too.

**Each increment starts with one deterministic call.** Under the full lifecycle
a light agent runs `tim build start` and copies its JSON line, which the script
reads: it derives the increment, reuses or raises its ticket (templating the
description in Jira wiki markup from the row, and recording the key before
anything else so a retry never raises a second), sets the working status by
exact name, moves it onto the board, and puts the increment's repos on its
branch. A branch an earlier attempt left behind is reused; if it has no
commits of its own and the base has moved on, it is fast-forwarded to
`origin/<base>` first, so the baseline never runs on a stale base. A branch
with commits of its own is left as it is, except the workspace repo's: that one
gets `origin/<base>` merged into it, so the tim every later stage runs is the
base's. A merge that conflicts stops the row, naming the files. A failure names its step and its exact reason, and the loop maps it to
`derive-failed`, `no-buildable`, `ticket-failed` or `branch-failed`. See
[`../workflow/README.md`](../workflow/README.md#the-start-stage).

## Before the first increment

1. **Check the workflow size limit, and only ask if it is not already raised.** One
   increment is up to 60 agents on Claude and 68 on Codex with `ciFixAttempts: 3`, and 4 more for each attempt
   beyond three, against a default guideline of 15. The run is throttled without it.

   **Read it before you ask for it.** You cannot set it, but you can see it:

   ```bash
   grep -n 'workflowSizeGuideline' ~/.claude.json
   ```

   `"unrestricted"` means this step is already done — say so in a clause and move on.
   Anything else, or no such key, is when you ask the user for `/config` →
   *Dynamic workflow size*. Asking without reading it first spends the user's
   attention on a setting they had already dealt with, which is how a pre-flight
   loses their trust.

   The tool's own hard
   cap of 1000 agents per run is what `agent-budget` below stops at, around 16
   increments on Claude and 14 on Codex. Under the branch lifecycle the run also
   keeps room for one theme's engineering review: twice the number of repos, plus 9.
2. **Pull the workspace repo.** `backlog.json` is the state.
3. **Check the backlog's shape:** `tim backlog check <workarea> --json`. It checks the
   one shape defined in [`backlog.schema.json`](backlog.schema.json), with the rules
   in [`SHAPE.md`](SHAPE.md): each row a requirement (what,
   why, acceptance), never a recipe. The loop plans the how itself, just in time,
   into `<workarea>/plans/<id>.md`, and reviews that plan before any code exists
   ([The plan and its review](#the-plan-and-its-review)). A backlog written before that shape existed may
   fail on recipe fields; the loop still reads it, treating those fields as hints,
   so report the failures and carry on. Do not rewrite another programme's backlog.

   **The loop runs this check itself, in its preflight, and refuses to start when it reports a problem** — naming
   each one and, for a split theme, pointing at [`PREFLIGHT_WALKER.md`](PREFLIGHT_WALKER.md). So skipping this step
   does not get a run past a backlog out of shape, or past a split theme holding requirements a re-distil handed it.
   Running it here is still worth it: you find out before the launch rather than after it, and you can walk the
   problems with the user instead of reading them out of a failed run.
4. **Check the gate covers every repo the programme builds.** Branching needs
   nothing from you — the loop's start stage cuts each increment's branch off a
   freshly fetched base, in the increment's repos only.

   The loop's gate is `tim build gate <workarea> [--phase unit|fit|e2e|all]`: the
   rungs in [`gates.json`](gates.json), per repo, in order — unit, then FIT on the
   first free port from its planned one, then E2E against the workspace stack built from local
   source, under the run's stack lease. It refuses a stack anybody else holds.
   Every rung writes to its own log, a rung that cannot run fails with its
   reason, and the command exits 1 unless every rung passed. The baseline and the
   ladder each run it once with `--phase all`, which runs the phases side by side,
   into `<workarea>/logs/<id>-baseline/` and `<workarea>/logs/<id>-ladder/`. A
   branch-lifecycle row that owes only some phases runs those one per call. The
   implementor and fixer run its unit and FIT phases to check themselves, with
   `--repo` for each of the row's own repos, so proving their own work does not
   re-run the suites of repos the row changes nothing in. The baseline and the
   ladder pass no `--repo`, so they still prove the whole tree, and so does a
   theme's engineering review. No agent picks a repo's test scripts. On a Mac the
   gate holds the machine awake while it runs, and the ladder holds it awake for
   the whole stage with `tim build awake <logs>/awake.json`, released as its last
   step, so the plan's own checks after the gate are held too. A ladder that
   dies before that step leaves the hold running for its 240 minutes. Every
   `git push` the loop makes is held awake by the pre-push check itself. A Mac
   that sleeps mid-ladder freezes the stack and its tests and turns the ladder red. How hard the gate drives this machine
   (FIT and E2E worker counts, `parallelRepos`, `stackAfterLocal`) comes from
   the machine's own gitignored `config/machine.json`, never from `gates.json`;
   `tim build tune` writes it once per machine: see
   [`machine-tuning.md`](machine-tuning.md). The loop reads the same counts
   once at launch (`tim build workers`) and gives them to every stage, so a probe,
   plan check or reviewer's FIT or E2E run outside the gate passes the same
   `--workers`. A change to the file reaches the gate at its next run and the
   stages at the next launch.

   Every repo's unit phase has a `duplication` rung, `tim build duplication`. It
   fails when a changed test file holds a block of 10 lines or more that also
   appears elsewhere in the repo's tests, where `origin/main` has no such copy. A stage repairs it by
   moving the set-up into the shared test helper. A copy at the same path under two different
   `sets/<set>/` folders does not fail it: the set rule keeps a full copy of every page and its
   tests in each set, so the rung only counts those. A branch-lifecycle branch whose
   earlier rows copied set-up goes `baseline-red` on that rung: a person moves
   the set-up into the helper on the branch, then launches again.

   **Ask which stack a local-E2E run should start, before it launches.** Only
   when this machine's gate runs E2E locally — `config/machine.json` has no
   `e2e` key, or it is `"local"`. An `e2e: "ci"` run starts no stack at all, so
   there is nothing to ask.

   ```bash
   tim build stack-plan <workarea> --e2e <the run's e2e>
   ```

   It reads every row the run has left to build and says which services they
   need between them, and why, row by row. A row's domain comes from its own
   service repos: the workspace repo and the tests repo appear in nearly every
   row and say nothing about which domain it is for, so they are left out. A
   row that changes no service repo needs no stack — an `openspec/` edit proves
   nothing against a running stack, and its pull request is checked by CI like
   any other. A row that builds the performance suite, or a repo with no entry
   in `config/e2e-tests-pr-scope.json`, needs the whole stack.

   **Pass the run's `--e2e`, because it changes the answer.** A repo's `tags`
   in the scope file name specs in *other* domains that its pull request also
   runs. Under `local` the gate runs those too, so their services are needed.
   Under `targeted` the gate runs only the specs the row changed, so those
   tagged specs are the pull request's alone and their domains are left out.
   A tag on a couple of specs in another domain is enough to bring that
   domain's every service into a `local` stack.

   **You choose nothing here, and pass no `--domain`.** The loop works the
   domains out itself from the same plan, under the run's own `e2e`
   ([step 2](#2-launch-it)), and sizes the stack per row rather than for the
   whole backlog — add `--next-row` to see what it starts with. Read the plan
   so you can tell the user what the run will start and what it leaves to the
   pull request, and say which rows drove it rather than only the number. See
   [`machine-tuning.md`](machine-tuning.md) and
   [`../../../../docs/analysis/local-stack-domain-subsets.md`](../../../../docs/analysis/local-stack-domain-subsets.md),
   which carries each domain's services and the runs that proved them.

   **The run holds the workspace stack, sized row by row.** Before its first
   increment the loop takes one lease,
   `tim docker lease acquire --holder "<run id>" --mode dev --for-workarea <workarea> --e2e <e2e> --next-row`,
   which starts the stack from local source for **the next buildable row
   alone** — not the whole backlog. A backlog that needs every domain, or no
   stack at all, starts the whole stack as before. The acquire runs with
   `--result <file> --detach` and the lease taker waits on it with
   `tim build gate-wait <file>`, so a cold start that builds every service
   takes as long as it needs rather than stopping at the Bash tool's
   10-minute limit. The stack stays up across
   every increment, and every gate call passes `--holder "<run id>"`, so the
   gate reuses it and rebuilds only what changed.

   **Each row's gate asks for the domains its own specs run in**, taken from
   the spec files its planned E2E rungs will actually run, so a stack missing
   one of them is taken down and started again for that row, under the same
   lease. That costs one stack restart, which the log names, and it is what
   keeps a run from holding services no row needs: a row whose specs are all
   in `tests/animals/` and `tests/plants/` never starts the dynamics gateway,
   toxiproxy, the Service Bus emulator or mssql, whatever a later row needs.
   A whole-suite run asks for no domain in particular, so it reuses whatever
   is up. A spec in a folder that names no known domain asks for every
   domain, because narrowing on a reach tim cannot place would run it against
   services that are not there.

   **The ladder's gate also narrows a stack wider than its specs need**, with
   `--narrow-stack`, which only that gate passes. The launch-time estimate
   comes from the rows' repos rather than their specs, which nothing can know
   before a row is built, so it over-reaches: one row that owns a wide suite
   leaves its services up for every row after it. The ladder knows exactly
   what it is about to run, so it starts the stack again for those domains
   alone. It costs one restart, and only at the one gate that proves a row,
   so a row restarts the stack at most once. A gate whose specs name no
   domain narrows nothing, and neither does a gate running a performance
   rung: a performance test drives whole journeys through every service, so
   the specs beside it say nothing about what it needs. Narrowing on them
   takes away services it measures, and the run reads as a threshold failure
   rather than a missing service — a k6 Service Bus forwarding threshold
   fails with nothing forwarded because the emulator was never started.

   **Narrowing only pays off where the domains are honest, so fix the folders
   too.** A `tests/<domain>/` folder is the unit of service requirements, so a
   folder holding specs that reach a service the rest do not makes every
   estimate here crude, and no amount of narrowing recovers it: the narrowed
   set still names that domain, and the domain still starts the service. The
   DLQ page calls the dynamics gateway, so its specs live in
   `tests/admin-animals-dlq/`, apart from the other admin specs:
   run beside the animals services, the gateway would need the Service Bus
   emulator, mssql and toxiproxy to forward their events, and on its own it
   needs none of them.

   **A stack the gate re-ups keeps the lease's domains.** When
   `docker/stack` or `tim/src/stack` has changed since the stack started, no
   single service's refresh can apply that, so the gate starts the stack again
   under the same lease — in the mode *and for the domains* that lease
   started it with. Expect one such re-up on any run where `main` has moved
   those files, because the loop takes its lease before the main sync merges
   `main` in: the fingerprint the lease recorded is then the pre-merge one.
   It costs one stack restart, which the gate's result names under
   `stack.refresh.restacked` with its own log. Design Release 2.1's
   manage-notifications theme hit exactly that on 27 November, when an nginx
   sidecar change landed on `main` at 10:23 and the run's lease was taken at
   12:08 — and before this was fixed the re-up started every service, widening
   a 16-container stack back to 22 under a lease still recording two domains.
   A service that caches another
   service's answers names it under `x-refresh-with` in
   `docker/stack/dev.compose.yml`, and the gate restarts it whenever that
   service is rebuilt or restarted. Reference-data names the stub, because it
   keeps the stub's MDM countries and ports for an hour, and without the restart
   a stub fixture change would not reach the E2E rung. Add the key to any
   service that caches another one's answers. No stage takes or gives back a
   lease, or starts or stops the stack. A plan may name a check that needs the
   stack, marked "needs the workspace stack"; the stage that runs it uses the
   stack as it is. The integration proof is still the gate's E2E rung. After the
   run stops, whatever the reason, the loop gives the lease back, which takes the
   stack down. A refused acquire stops the run at `stack-held` before any
   increment; a stack that will not start stops it at `stack-failed`. A stage
   that finds the stack in somebody else's hands returns `stackHeld`, and the
   run stops at `stack-held` for you to rule on. A stage that finds the run's
   lease gone, with nobody else holding it, gets the lease taken again under
   the run's holder and runs once more instead. A gate under the run's holder
   that finds the stack down while the run still holds the lease starts it
   again and leaves it up, still leased to the run. When Docker Desktop has quit,
   tim starts it again (`open -a Docker`, up to five minutes) wherever it reads
   or starts the stack, and a stage that finds the stack gone from under the
   run's own lease returns `stackDown`: the loop takes the lease again, which
   brings the stack back, and runs that stage once more. A stack somebody brought up by
   hand, with no lease, counts as somebody else's: it is never reused and never
   taken down, and so does a stack restarted by hand under a lease (it runs a
   container id the lease never started). A stack that has merely **lost** a
   container, which is what an OOM kill looks like, is still the run's own: the
   acquire starts it again under the same lease rather than refusing, so one
   dead service no longer stops every end-to-end rung. The lease file is per machine
   (`tim docker lease status` shows it), and while it is held `tim docker up`,
   `dev`, `down`, `restart` and `bounce-backend` refuse unless given `--force`,
   which the loop never passes.

   **A run that dies leaves its lease behind.** A killed `Workflow` run, an ended
   session or a restarted machine never reaches the give-back, so the stack
   stays up, leased to the dead run's id. Check with `tim docker lease status`,
   then give it back with `tim docker lease release --holder "<run id>"` before
   you launch again.

   **Running the gate by hand.** `tim build gate --phase e2e` refuses a stack you
   brought up yourself with `tim docker dev`, because it has no lease. Either take
   it down first (`tim docker down`) and let the gate start and stop its own, or
   run the gate under a lease of your own:
   `tim docker lease acquire --holder "<you> manual"`, then
   `tim build gate <workarea> --phase e2e --holder "<you> manual"`, then
   `tim docker lease release --holder "<you> manual"`. While a build run holds
   the stack, a gate run under any other holder is refused. A check that
   starts any other compose project (`docker compose run` starts its
   `depends_on`) is followed by that repo's down script.
   The gate reads the
   repos from the backlog envelope's `repos` map, so a backlog without one goes
   baseline-red until it has one. Add a repo's rungs to `gates.json`
   before the first increment that builds it; the gate fails a repo it has no
   rungs for.
5. **Read `<workarea>/PROGRAMME-NOTES.md` if it exists.** It carries standing
   rulings, a do-not-build list and any ordering the programme imposes. Re-read
   it if the run is long; do not carry a stale copy in your head. Read
   `<workarea>/deferred.md` too, if it exists: the register of work the
   programme has pushed out of its backlog ([step 3b](#3b-catch-anything-the-increments-deferred)).
6. **Check the backlog was distilled against the code as it is now, and stop for the user if it was not.** A row's
   status is a judgement about what `main` already does, and that judgement is only as fresh as the repo extract it
   was made from.

   `tim distil status` reports a repo source `stale` when its checkout is no longer on the commit it was extracted
   from, so ask it first:

   ```bash
   tim distil status <workarea> --json | jq -r '.result.sources[] | select(.kind=="repo") | "\(.id): \(.state)"'
   ```

   **A `verified` here is not proof on its own.** That check compares a commit the extract records, and an extract
   written before the commit was recorded has none to compare — so it reads `verified` however far the repo has
   moved. The scope hash cannot cover for it either: it hashes the source's `kind`, `locator` and `scope`
   (`scopeHashOf`, `tim/src/distil/files.js`), none of which change when code lands. For any repo source whose
   extract predates
   [the commit check](DISTIL.md#a-repo-source-goes-stale-when-its-checkout-moves), compare the dates by hand:

   ```bash
   jq -r '.repoHead // "no commit recorded"' workareas/<workarea>/distil/extract/<slug>.json
   date -r workareas/<workarea>/distil/extract/<slug>.json '+%Y-%m-%d'
   git -C repos/<repo> log origin/main -1 --format=%ad --date=short
   ```

   Where a repo has moved since its extract, by either route, **and the theme also has a pick-up list waiting, walk
   both together rather than asking twice**: [`PREFLIGHT_WALKER.md`](PREFLIGHT_WALKER.md) presents every item in one
   block and takes one keystroke string. Otherwise say so and give the user the choice before launching:

   - **Reset those sources and re-distil** —
     `tim distil reset <workarea> --source repo:<id> [--source repo:<id>…] --json`, then relaunch
     [`distil.js`](../workflow/distil.js). Correct, and costs a full DISTIL run.
   - **Or verify this theme's rows against current `main` by hand** and record what changed on each row. Cheaper,
     and enough when only one theme is being played.

   **Check the blocked rows first either way.** The two directions of staleness are not equally safe. A stale "not
   built yet" is largely self-correcting: the loop plans each row against the real code, so a row asking for what
   already exists is caught at plan time. A stale **`blocked`** is not — `tim backlog next` never offers a blocked
   row, so a blocker that has since been lifted silently withholds work and the run just builds less. Read every
   blocked row's `openQuestions` against what has landed.

7. **If the theme was split off early, apply its pick-up list first.** A re-distil never rewrites a split theme's
   own backlog, so its rows can be older than the parent's. The report's "For the split branches" section names,
   per branch, every requirement new since the split, changed since the split, or no longer to build. A closed theme
   (its branch has merged, and `tim backlog split --close` dated its pointer) has no pick-up list and builds nothing
   more.

   **Do not work through the list silently. Walk it:**
   [`PREFLIGHT_WALKER.md`](PREFLIGHT_WALKER.md) presents every pending requirement in one block with what it now
   says, takes one batch keystroke string (apply / leave / discuss), and slow-tracks what the user flags. It covers
   step 6's moved repos in the same pass. On a theme with twenty-odd entries that is the difference between a
   decision the user made and a diff they are handed.

   **Step 3's `tim backlog check` refuses the theme while the parent still holds requirements it has never placed in
   a row**, naming them, so a never-placed requirement cannot be missed:

   ```
   shared/design-release-2-1 hands this theme 5 requirements it has not placed in a row yet:
   req-905, req-906, req-908, req-931, req-2138. Read the "For the split branches" section of
   shared/design-release-2-1/report.md, add or rewrite this backlog's rows for them, then move
   each id from the parent pointer's "pickUp" to its "requirements".
   ```

   **It does not refuse a requirement whose text merely changed**, because someone may have decided deliberately not
   to apply a change. Those are not detected for you: read them from
   `tim distil coverage <workarea> --json` (`result.backlog.splitOff[].changed`) or the report, and judge each one.

   Then move each id from the parent pointer's `pickUp` to its `requirements` and copy the fingerprint from
   `fingerprintsNow` in `tim distil coverage <workarea> --json`, as
   [`DISTIL.md`](DISTIL.md#8-splitting-a-theme-off-early) sets out. Leave a requirement's fingerprint alone where you
   decided not to apply its change: the report then re-raises it at the next re-distil instead of the disagreement
   being buried, and the check stays quiet about it.

## THE RUN

Build the args, launch once, read the result. The loop does the repeating.

### 1. What the loop derives for itself

You do not pick the increments. With `increments: null` the loop's start stage
runs `tim build start <workarea>` with no `--id`, which derives the next one the
same way as

```bash
tim backlog next <workarea>
```

after each increment lands, and builds whatever id comes back. That is
what lets one launch build many: a list chosen in advance throws away everything
the first increment teaches, and a run that needed a turn from you per increment
died whenever the session did.

**Buildability is status and dependencies. Nothing else.** A dependency is a
`dependsOn` id in the same backlog, or an `externalDependsOn` row in another
workarea's backlog ([Building one theme](#building-one-theme)). It is met by
`done`, and by **`merged-into`** — a row whose work was combined into another
in its own backlog and built there. Waiting for such a row to turn `done`
waits for a row that no longer exists as a unit of work, which withholds its
dependants for ever: `inc-120` and `inc-124` of Design Release 2.1's
manage-notifications theme sat unbuildable behind `inc-112` of
overview-and-review, which had merged into `inc-111` and shipped inside it on
13 November. No other withheld status meets a dependency, because the work is
not on the branch.
The six withheld
statuses (`done`, `deferred`, `dropped`, `blocked`, `rejected`, `merged-into`)
are named explicitly and everything else counts as buildable, so an
unknown status fails **loudly** — it gets picked up and you see it — rather than
silently vanishing from the count. That direction matters: a query that reports
zero buildable work reads exactly like a finished backlog, which is the
expensive way to be wrong.

`dropped` is a settled human rejection and `blocked` is a deferred decision.
Neither becomes buildable because a dependency landed. "Never build this" lives
in the status, not in prose — if a programme's do-not-build list in
`PROGRAMME-NOTES.md` is long, that is a smell worth raising, because those
increments should carry a withheld status instead.

**Nothing gates on how planned an increment looks.** A backlog says what is
wrong, what it cites as evidence and whether anyone has ruled on it. Working out
what to change is the loop's plan stage. So:

- Do not add a planning field for the query to read.
- Do not withhold an increment because it reads thin.
- Do not write a plan into the backlog to make one look ready.

A thin increment is buildable and gets built. **Thin is fine; wrong is not** —
what a thin increment still owes you is a claim that holds up.

Read `PROGRAMME-NOTES.md` before you launch, for a do-not-build list and any
imposed order. The loop cannot see it: anything it must not build needs a
withheld status on the row, and anything that must come first needs a
`dependsOn`. Array order is the right default, not a rule.

### 2. Launch it

**Never edit `.claude/skills/requirements-pipeline/workflow/increment-build-loop.js`
during a run.** It is tracked and
shared by every programme.

Configuration goes only in `args`, as a JSON object. The loop parses a JSON
string too, but it has no defaults of its own: a missing key stops the run
before any agent starts, naming every key that is missing. Every value below
— including the ones PARAMETERS calls a default — is something **this skill**
writes into `args` for you; the workflow itself carries none of them.

Build the args object with every key below:

```js
{
  workspace: '<workspace>', // this clone's root as a tilde path, so the run builds here and not in another clone
  workarea: '<workarea>',
  branch: '<branch>',
  lifecycle: 'full', // 'branch' only for a run onto an existing branch: see "Branch lifecycle"
  scope: '<scope>',
  executor: '<executor>',
  planOnly: false, // true writes <workarea>/plans/<id>.md and stops: a dry run to see how it would be built
  jiraProject: '<jiraProject>',
  epic: '<epic>',
  jiraInDevStatus: '<inDev>',
  jiraDoneStatus: '<doneStatus>',
  jiraBoard: 13780, // the EUDPA board. Another programme's board is another id
  ciFixAttempts: 3,
  ciWatchMinutes: 30,
  requireApproval: false,
  approvalWaitMinutes: 20,
  repos: {
    // the envelope's repos, every key exactly as `jq '.repos'` prints it. For the INS performance-testing backlog:
    perftests: { path: 'repos/trade-imports-performance-tests', github: 'DEFRA/trade-imports-performance-tests' },
    stub: { path: 'repos/trade-imports-stub', github: 'DEFRA/trade-imports-stub' },
    idstub: { path: 'repos/trade-imports-defra-id-stub', github: 'DEFRA/trade-imports-defra-id-stub' },
    insfrontend: { path: 'repos/trade-imports-ins-frontend', github: 'DEFRA/trade-imports-ins-frontend' },
    animalsfrontend: { path: 'repos/trade-imports-animals-frontend', github: 'DEFRA/trade-imports-animals-frontend' },
    plantsfrontend: { path: 'repos/trade-imports-plants-frontend', github: 'DEFRA/trade-imports-plants-frontend' },
    referencedata: { path: 'repos/trade-imports-reference-data', github: 'DEFRA/trade-imports-reference-data' },
    gateway: { path: 'repos/trade-imports-dynamics-gateway', github: 'DEFRA/trade-imports-dynamics-gateway' }
  },
  models: {}, // {} for the recommended split (think opus, code sonnet, light haiku); pass that unless the user asks for something else
  increments: null, // null drains the backlog. A list only where the user named the ids
  stopAfter: '<a positive number, or "all">',
  e2e: 'targeted', // targeted, local or ci — pass targeted unless the user asks otherwise; see "Choosing e2e"
  resumeFrom: null, // null takes each row's own attempt record; 'build' rebuilds the first row from the top
  rigour: 'standard' // full, standard or fast — see "Choosing rigour". A row's own wins for that row
}
```

Then wrap that object as `args`, launching by `scriptPath`:

```
Workflow({ scriptPath: ".claude/skills/requirements-pipeline/workflow/increment-build-loop.js", args: <the object above> })
```

**One launch. Never one per increment.** Change nothing else in `args`. Write
`repos` out in full every time, copied from the backlog envelope's `repos`: the
loop has no repos table of its own any more, so a missing `repos` stops the run
before any agent starts, and the preflight stops it before the first increment
when a key, a path or a GitHub slug differs from the envelope's.

**Merge order.** An increment across several repos merges one PR at a time, and
the order is the script's, not an agent's:

- **The keys are exactly `frontend`, `backend` and `tests`:** backend first, then
  tests, then frontend, whatever order the row lists them in. The backend is the
  provider and the frontend the consumer, and CDP runs the tests repo's suite
  against the deployed frontend, so a frontend merged ahead of its test fixes
  goes red.
- **Any other keys:** the order of the row's own `repos` list. Write it provider
  before consumer — a service before the frontend that calls it, a stub before
  the service that calls it, and a tests or performance-tests repo after every
  service it exercises. The start stage copies it as written and the planner
  returns its `repos` in the same order, saying under `risks` where the row's
  order puts a consumer first. A PR in a repo the row does not name, such as one
  a CI fixer raised, merges last.
- **The workspace repo** merges after all of them, wherever the row lists it.

`stopAfter` is what ends an ordinary run, so write it in explicitly too. Pass
`"all"` only when the user asked for the whole backlog; the loop still stops at
`agent-budget` before it runs out of agents, and relaunching with the same args
carries on.

Write `requireApproval` in explicitly. The loop has no default for it: a run
without it stops before any agent. The args are what a person reads to see
what governs a run, so the merge gate is always written out. Set it to
`true` only where the user has asked for a human approval gate
in as many words — the default is `false`, because the review, adversarial
verification and judge stages already are the review.

### 3. Check what it landed

The run returns `{increments, specChecks, reviewChecks, signedOffChecks, refutedFindings, notOurs, ticketClaim, stopped}`:
one entry per increment it attempted, each with its `outcome`, one entry per theme whose spec it
checked, the checks left for whoever reviews a finished theme, one entry per theme checked for
signed-off changes (branch lifecycle), every review finding verification refuted, every row that
landed with a check the base branch fails the same way ([Red on the base branch
too](#red-on-the-base-branch-too)), what claiming the run's ticket did, and one `stopped` saying
which condition ended the run. Do not trust that report on its own.

**The run's ticket.** Before any row the loop assigns the run's ticket to you and moves it onto
the board: `epic` under the full lifecycle, or the Jira key in the branch name under the branch
lifecycle. Both are no-ops when already so. A `ticketClaim` with `problems` did not stop the
run: report each problem, and fix it by hand with `tim jira assign <key> me --confirm` and
`tim jira move-to-board <key> --confirm`. The mechanics are in
[`../workflow/README.md`](../workflow/README.md#claiming-the-runs-ticket).

**The Behaviour Spec.** Every row keeps `openspec/` current, whatever its repos: its plan's
section 8 names the edits, the implementor makes and validates them (through `frontend-change`'s
Step 5 where the row is routed there), and the land stage commits them with the rest. A row that
changes nothing the spec records reports `Spec sync: none — <reason>`, which the consistency
reviewer checks. A row owns every capability it writes, whole: a validate or lint failure
already there before the row is the row's to fix, not to report as pre-existing. Once a theme's last row lands, the run lints the spec and lists unproven
scenarios under every prefix the theme touched. Report each `specChecks` entry in one line:
its theme, outcome and any problems, and its `preexisting` gaps, which predate the theme and
did not stop it.

<a id="red-on-the-base-branch-too"></a>**Red on the base branch too.** A check can be red because the row broke it, because the base
branch is red for everyone, or because this run has taken `main` into some of the branch's repos and not others. The
watcher decides which, for every red thing, before a fixer spends an attempt — and it checks the half-taken base
first, because that one is the run's own doing and the likeliest cause of a failure nobody recognises.

**Branch lifecycle only.** A full-lifecycle row merges when it goes green, so a check the base branch fails the same
way still has to block that merge — its watcher sets `blocked` instead, and the run stops at once rather than
spending every fix attempt on a fixer told to change nothing. The loop keys this on the lifecycle
(`CARRY_ON_PAST_BASE_RED`), not on `e2e`.

A row whose **every** remaining red thing fails the same way on the base branch **does not stop the run**. No commit
on the branch can clear it, so spending fix attempts on it would burn up to `ciWatchMinutes` each to reach the same
place. Instead the row lands — built, reviewed, pushed, its PRs recorded — with its `ci` reading `red on the base
branch too, so not this row's`, a comment on each pull request saying exactly that, and an entry in the run's
`notOurs`. The loop carries on to the next row.

That is deliberate for an unattended run: overnight you get the theme built and pushed rather than one row built and
the rest untouched, and the person merging the theme rules on the base's own failure. It is also why the branch
lifecycle merges nothing — the unproven specs cannot reach `main` behind anyone's back.

A single failure of the row's own makes `onlyNotOurs` false, however many of the base's sit beside it: the fixer gets
the row's, and only once those are green can the rest be read as the base's.

**Only a run main itself started is evidence about main.** The E2E workflows start from a `workflow_run` event, and
GitHub records every such run with `headBranch` main and main's sha, whichever pull request's image build started it.
So `gh run list --branch main` hands back other pull requests' runs, often the row's own: on 30 December a row's own
failing runs were cited as main's and a stale visual baseline was waved through. The watcher and the CI fixer look for
main's run on main's head in this order:

- a `push` or `schedule` run
- a `workflow_dispatch` run whose log reads exactly `Workspace ref: main`. A dispatch run's ref is main whatever
  branch it was asked to test, so only that line says it tested main
- with neither, a run they dispatch for main themselves (`gh workflow run <file> --ref main`, no `branch` input) and
  wait on. The E2E workflows have no push or schedule trigger, so this is how a red main is still found for E2E

A `workflow_run` or `pull_request` run never counts, and no run id linked from a failing check of any of the row's
pull requests, in any repo, is ever cited as main's. Each `notOurs` entry carries `baseRunId`, `baseRunEvent`,
`baseRunResolvedBranch` and `prRunIds`. The loop counts an entry only when its event is `push` or `schedule`, or
`workflow_dispatch` with `baseRunResolvedBranch` main, and its `baseRunId` is not in `prRunIds`. An entry that fails
this goes to the fixer as the row's failure, in both lifecycles: a full-lifecycle watcher's `blocked` on such a claim
does not stop the run. At the baseline it makes the baseline red. With no run main itself started finishing for that
workflow, there is no evidence main is red, and the failure is the row's.

**This is not a failure being closed.** "Pre-existing" closes nothing. Report every `notOurs` entry with its spec and
the base run that fails the same way, and land the fix on the base branch — its own branch and PR, as the macOS
visual baselines were on 26 November. The theme's pull requests go green on their own once it merges.

<a id="the-signed-off-check"></a>**The signed-off check.** It stops a change to a signed-off scenario,
or to a test linked to one, from reaching `main` before a person approves it. It never stops a
run. The rule is in [`.claude/rules/signed-off-pages.md`](../../../rules/signed-off-pages.md).

*Full lifecycle: a merge gate on each row.* Once CI is green, just before the merge, a light agent
fetches `origin/<branch>` in each of the row's repos, checks each is on the row's branch, and runs:

```bash
tim spec diff --signed-off --repo <each of the row's repos> --base origin/<branch> --json
```

A row that builds the workspace also passes `--range origin/<branch>...HEAD`.

| What it finds | What the loop does |
|---|---|
| Nothing | Merges as before. |
| A change | Holds the row. |
| An error | Holds the row, with the error word for word in its open question. |

Holding a row:

- **The ticket.** The loop raises `result.ticketDraft` as a Task under the epic, related to the
  row's own ticket. It reuses a ticket an earlier attempt raised, from the `ticket.created.json`
  receipt in `<workarea>/logs/<id>-signed-off-ticket/`. If Jira refuses, the draft stays in that
  folder and the open question says so. An error raises no ticket.
- **The pull requests.** Each becomes a draft (`gh pr ready --undo`), with a comment saying why.
- **The row.** It is set to `blocked` with an open question, and each of its `prs` entries gets
  `"signedOffHold": true`. That marker is how a later launch knows the row was held.
- **The run.** Nothing merges and the row's ticket stays open. The loop carries on with the next
  row. Rows that depend on a held row wait, because its code is not on `main`.

A step that fails (a draft, a comment, the backlog write) is listed in the result's
`holdProblems`. It never stops the run.

The result entry has `outcome: "awaiting-signed-off-ruling"`, with `signedOffTicket`,
`ticketProblem` or `checkError`, `drafted` and `detail`. A held row does not count towards
`stopAfter`. Report each one with its ticket.

When a person rules:

- **Approved.** They take every pull request out of draft and set the row back to `todo`. The
  next launch resumes it at CI from its `prs`. The gate sees the hold marker, finds no draft,
  skips the check and merges. If any pull request is still a draft, the row is blocked again and
  nothing is rebuilt.
- **Refused.** They close the pull requests. The spec change comes out, and the code behind it.

*Branch lifecycle: one check at theme end.* No row is checked. Once a theme's last row lands,
after its engineering review (even one that stopped the run), a light agent fetches `origin/main`
in the workspace and every repo, checks each is on `<branch>`, and runs:

```bash
tim spec diff --signed-off --range origin/main...HEAD --repo <each repo> --base origin/main --json
```

| What it finds | What the loop does |
|---|---|
| Nothing | Records it and moves on. |
| A change | Makes every open pull request on `<branch>` a draft, the workspace one included, comments on each, and writes the ticket draft to `<workarea>/logs/theme-<theme>-signed-off-ticket/`. No Jira call. |
| An error | Records it. |

This is the one stage of a branch run allowed to change a pull request's draft state, and only
to make it a draft. Each theme's entry in `signedOffChecks` has its `outcome`
(`signed-off-clean`, `signed-off-changes` or `signed-off-check-failed`), and for a change its
`drafted` pull requests and `ticketDraft`. Report it with the theme's other checks.

**The spec diff comment.** Under the full lifecycle, each landed row's ticket gets a Jira
comment saying what the spec now says because of it, written to
`<workarea>/tickets/<id>-spec-diff.txt`. Each landed entry carries `specDiffComment`. Report
any with `posted: false` and its `detail`: post that file by hand with `tim jira comment`. A `theme-unread` entry stops the run too: read the theme
by hand and, if its last row has landed, run "catch-up and cover" for its prefixes. See
[`../workflow/README.md`](../workflow/README.md#the-behaviour-spec).

<a id="the-plan-and-its-review"></a>**The plan and its review.** A plan records decisions, homes and owners, and never writes code
text: no names for new things, no comment or doc comment text, no test titles or bodies, no log wording and no code
bodies. Comments are the implementor's: a plan says nothing about the comments or doc comments the code will carry,
not even that one exists or that new code has one as an exemplar does, and names only existing comments by file:line,
to delete, or as made untrue with the fact it must state now (never its wording). Beside its decisions, moves, edits, tests, checks, out of scope and spec sync, it names a home for each new
constant, entry, argument or helper (the existing mechanism it goes through, by file:line), one owner per rule in
each twin, the shared test helper to extend, the docs the change makes untrue (or "None" with the grep run), a log
for every branch that changes an outcome, its departures from written rules, what is reachable once the row lands,
and the standards to read. Each test is stated as the behaviour it proves and the production line whose removal
turns it red. Ids in the row become the behaviour they name. The tidy-up is bounded: a plan fixes house-rule
breaches in the files it edits for the row and in the lines and functions it touches, never widens the row's
footprint for clean-up alone, and lists wider clean-up in section 7 as follow-ups. A light agent greps the plan for
code text, and a flagged plan goes back once through the same replan as a denied check. Then a plan reviewer on the
think tier checks the plan against the repo's docs and recipes, the layer rules, the house rules and the sibling
code, and marks each finding structural (layer, owner, a second mechanism, an unstated departure, scope, test
strategy) or detail (a line-level gap the implementor can close without changing a decision). It can send the plan
back once. A structural finding still open on the revised plan stops the run at `plan-refused`, before any code
exists, with those findings in the detail: read the plan and the detail, then rule on the row, rewriting it if the
requirement is wrong, or launch again. Detail findings still open do not stop the run: a light agent writes them
into the plan under "Plan review: must address", the implementor gets them as required work, and the consistency
reviewer reports any left open as code-quality findings, fixed by default. The review narrows nothing later. The
implementor follows the plan's decisions, homes and owners, owns the names and code shape, and may extend a shared
test helper. The consistency reviewer treats a plan decision as a finding when its code cannot be explained from
the code alone or departs from a written repo rule. Each increment's result carries `followUps`, from the plan and
its reviewer: sweep them in step 3b like `DEFERRED:` lines. See
[`../workflow/README.md`](../workflow/README.md#the-plan-contract).

**The house rules and the probes and docs lines.** Every stage that plans, writes or judges code
gets the house rules from `.claude/rules/code-quality.md` inline and is told to read the file in
full. Each row also reports a `Probes:` line and a `Docs updated:` line beside its `Spec sync:`
line, and the ladder is red when neither the implementor nor the fixer reported one. A row that
stopped at the ladder for want of one of these lines is fixed by building it again, not by
editing the backlog. See
[`../workflow/README.md`](../workflow/README.md#the-house-rules).

**Findings by kind, and what was refuted.** Each review finding carries a category. A functional
finding (correctness, security, error handling, a coverage gap) is refuted by default; a
code-quality finding (naming, comments, structure, duplication, logging, test readability,
history) is real by default, refuted only by quoted code, and always fixed now, in each twin. A
twin outside the row's repos becomes an open question on the row. A style re-review then reads the
fixer's own hunks and sends any new code-quality finding back once. Nothing refuted is dropped
silently: report the count of `refutedFindings` per increment, and when a theme finishes, its
`reviewChecks` entry lists the findings refuted across its rows. Put those in front of the
theme's reviewer with the other review checks. See
[`../workflow/README.md`](../workflow/README.md#findings-by-kind).

**What the reviewers look for.** The code reviewer also predicts what each name returns and changes and compares it
with the body, looks for an outcome-changing branch support could not trace in an incident, a second copy of a rule
or of test set-up, and a test that claims more than it proves or cannot fail. Every reviewer treats a comment, doc
comment or recipe line in a changed file that the change makes false as in scope, fixed by deleting it. The
consistency reviewer reads the repo's docs and `add-a-*` recipes from `tim backlog standards`, and a doc, recipe,
JSDoc or test name outside the diff that still states the old rule is a finding, fixed by updating or deleting it. It
also judges the implementor's notes against the code. See
[`../workflow/README.md`](../workflow/README.md#what-the-reviewers-look-for).

**The CI fixer is reviewed too.** It gets the house rules and the standards for each file it edits, and reports each
commit it pushes. A style reviewer reads those commits and sends any code-quality finding to one style fix before the
watcher looks again. Sweep its words in step 3b as before.

**A theme's engineering review (branch lifecycle).** Once a theme's last row lands, one reviewer per repo reads the
whole theme branch against `origin/main` for patterns and tests. Its findings go through the same verifier, judge,
fix, re-review and ladder, and the fixes land on the branch as one commit per repo, with CI watched. It is a safety
net behind each row's own review, never a replacement. Report each of its `reviewChecks` entries (the commit it
landed, its refuted findings, any repo it could not review) with the theme's other review checks. The theme's
[signed-off check](#the-signed-off-check) runs straight after it. The full lifecycle has no theme branch, so it runs
no theme review. See
[`../workflow/README.md`](../workflow/README.md#the-ci-fixer-the-quality-gate-fixer-and-a-whole-theme-are-reviewed-too).

- Archive the run first (step 3c), then read its first `log()` line —
  `increment-build-loop: resolved configuration {…}`:

  ```bash
  jq -r '.logs[0]' workareas/build-telemetry/runs/<runId>/run.json
  ```

  Check it matches the `args` you passed. If it does not — or it is missing —
  stop, quoting both the log line (or its absence) and the args you sent. The
  `log()` lines are only in the run's record (`<session>/workflows/<runId>.json`,
  copied to `run.json`); `journal.jsonl` holds one `started` and one `result`
  or `failed` line per agent and never a `log()` line.

Then one query for every id the run reported:

```bash
jq -r '.increments[] | select(.id=="<id>") | .status + " " + (.commit // "-") + " " + ((.prs // []) | tostring)' workareas/<workarea>/backlog.json
```

- `done` → it landed.
- anything else, for an increment the run called `landed` → the backlog and the
  workflow disagree. Report both and stop; do not relaunch until someone has
  looked.

Landed means merged. The loop writes `ticket`, `branch` and `prs` as soon as
each exists, so a later run resumes the increment rather than raising a second
ticket.

### 3b. Catch anything the increments deferred

The workflow's return value carries what its stages left undone. Stages are told to
finish their own work and to mark anything they genuinely left out as
`DEFERRED: <what>` on its own line. **Sweep every increment in the returned list
for those, and for a CI fixer's "out of scope" or "not done" wording** — a CI
fixer works after every reviewer has finished, so what it defers is the
least-seen work in the whole pipeline. Sweep each increment's `followUps` too: the
wider clean-up its plan and plan reviewer kept out of the row's footprint. This runs once,
after the run stops, because the loop no longer hands you control between increments.

For each one, check it against `backlog.json`:

```bash
jq -r '.increments[] | select(.status != "done") | .id + "  " + (.title // .key // "-") + "  " + (.detail // "")' workareas/<workarea>/backlog.json | grep -i '<keyword>'
```

- **Already covered** by a `todo` increment → nothing to do. Say which one in your
  per-increment line. Do NOT raise a second increment for it: two increments doing the
  same work collide when the second finds the first has done it.
- **Not covered** → add an increment for it. Append it with a fresh id (never renumber),
  in the one shape: a `title`, a `detail` saying what and why, at least one observable
  `acceptanceCriteria` entry, `dependsOn` the increment that surfaced it, `status: "todo"`,
  and a `notes` line saying which increment and stage it came from. Never a file list or
  commands — the loop plans those. Then run `tim backlog check <workarea>`.

- **Outside the programme** — a follow-up Jira ticket, a chore in a repo the backlog
  does not build, an action only a person can take → no row. Record it in the register
  below instead.

Work that exists only in a stage's prose is work that will be lost. This step is what
stops that, and it costs one query.

**Keep a register of what the programme pushes out.** `workareas/<workarea>/deferred.md`,
beside `backlog.json`, lists everything the programme defers out of its backlog: tickets
raised, tickets still to raise, a person's actions, and every row parked at a platform or
access stop ([step 3d](#3d-platform-or-access-stop-park-the-row-and-relaunch)). Write the
entry when the item is deferred, not at the end of the run. Create the file the first
time:

```markdown
# <programme>: deferred work

| What | Why | Where it lives | State |
|---|---|---|---|
| Give the plants backend repo a SONAR_TOKEN secret | inc-005's SonarCloud scan cannot run without it | Not raised. Owed by the repo admin | Open: inc-005 parked |
| Update the GBN-AG schema for germinal products | Needs the other team's schema repo | EUDPA-686 | Raised |
```

Commit it with `backlog.json`, and name it in the handover. A re-distil or a theme split
never carries this list, so without the file these items vanish.

### 3c. Archive the run and report what it cost

Every run, however it stopped — landed, red, killed or out of budget. The run id
is the `wf_…` folder name at the end of the `Workflow` result's `transcriptDir`.

```bash
tim build runs archive <runId>
tim build runs report <runId>
```

`archive` copies every agent's full transcript, the journal and the run's own
record (args, `log()` lines, result) into `workareas/build-telemetry/runs/<runId>/`,
which git ignores — transcripts carry prompts and code, and this repo is public.
Do it straight away: Claude Code deletes session folders after
`cleanupPeriodDays` (30 days unless set), and that deletes the transcripts with
them. Never copy a transcript, or anything derived from one, into
`workareas/shared/` or any other tracked path.

`report` prints the run by increment, then stage, then agent — model, input,
output and cache tokens, tool calls, time and outcome — and the five most
expensive and five slowest stages. Put those two top-five lists in your report to
the user, one line each. `--json` gives the same for mining; `report --all`
compares every archived build-loop run stage by stage.

**Look for savings in the overhead, never in the plan stage.** The plan stage, its review
included, is the most expensive stage by design: planning against the live tree is where the
quality comes from. Never slim it, move it to a cheaper model or investigate its cost. When the
report is used to find time or token wins, look at the work around the real work:
start-up stages, light agents retelling output, preserve and land overhead, gate runs
repeated for no change, and stack restarts.

If the run was relaunched after a stop, archive the earlier run ids too —
`tim build runs archive --all` sweeps every run Claude Code still holds and
copies only what changed.

**Not yet in the loop.** The loop does not archive itself; the session does it
after the run stops. What the loop should change to make this data richer is
listed under "Run telemetry" in `../workflow/README.md`.

### 3d. Platform or access stop: park the row and relaunch

Some stops are not a code defect but a person's fix that nothing else in the backlog
needs. One such row must not hold up the rest of the run. Park it and keep building.

The loop does not tell these apart: it stops at `ci-red` or `ladder-red` as it would for
any red. Parking the row is yours, and relaunching is what carries the run on.

**It is a platform or access stop when** the run stopped at `ci-red`, `ladder-red` or a
stage failure, and the failure it quotes is one of:

- a platform setting: an empty or missing repo secret (`SONAR_TOKEN`), an organisation
  setting, a CDP role, GitHub Pages not enabled
- access only a person can grant: CDP credentials, a `DEVELOPER_API_KEY`, a login needed
  to reach CDP from this machine

Read the quoted failure, not your guess. A red test, a lint finding or a Sonar issue in
the code is a code defect: that stop is reported and waits, as below.

**Then, for that row:**

1. Set it aside with the access or fix it needs:

   ```bash
   tim backlog set <workarea> <id> --status deferred --note "Parked at <reason>: needs <the fix> from <who>" --json
   ```

   Its ticket, branch, PRs and attempt record stay in place, so a later run resumes it
   at the stage it had reached rather than rebuilding it. Leave the attempt alone: the
   work is preserved and the platform fix does not invalidate it.
2. Re-chain its dependants in `backlog.json`. A row that needs the parked row's output
   keeps it in `dependsOn`, so it waits too. A row that names it only for ordering, which
   is most of them, gets the parked row's own `dependsOn` in its place, so it becomes
   buildable. Under a full theme split, make the same edit in the parent backlog, or the
   next re-split puts the old order back.
3. Run `tim backlog check <workarea> --json` until it passes.
4. Add the row to `deferred.md` ([step 3b](#3b-catch-anything-the-increments-deferred)).
5. Commit `backlog.json` and `deferred.md`, then relaunch with the same args
   ([step 3e](#3e-relaunch-before-you-report)).

The PR stays open and the ticket stays In Dev. Do not repair the platform yourself.

**Stop the run only when** the next buildable row needs the parked one's output: the same
file or the same feature. `tim backlog next` then prints NONE, and the run ends at
`no-buildable` with the parked row named in the handover.

**To resume a parked row** once the fix is in place, set it back to `todo`
(`tim backlog set <workarea> <id> --status todo --json`), restore any `dependsOn` you
moved, mark its `deferred.md` entry done, and launch. The start stage finds its PRs and
puts it back at CI.

Every other stop still gets the normal ending: archive, report, handover, wait.

### 3e. Relaunch before you report

A run that can carry on is relaunched **before** you write any summary, in the same
turn. Ending a turn with nothing running is dead time: in an unattended run nobody
reads the messages as they arrive, and the backlog and logs on disk are the report.

Relaunch with the same args, straight after archiving, when the run stopped at:

- `agent-budget`
- a platform or access stop you have parked (step 3d)
- `gate`, under the full lifecycle. A branch run never stops there ([STOP CONDITIONS](#stop-conditions))

**A preserved stop is not one of them.** A row that resumes at its ladder still resumes
into the same red ladder against the same code, and rule 6 of `CLAUDE.md` makes that
failure somebody's to fix. Resuming cheaply is not the same as relaunching now.

Then report what the stopped run did while the new one builds.

**Never stop or hand over because of a count or a guess.** Do not budget increments,
pick a smaller `stopAfter` than the user asked for, or wrap up because the session
feels long. Keep `backlog.json`, `deferred.md` and `PROGRAMME-NOTES.md` current after
every run, so a handover, if one is ever needed, costs nothing. The only reasons to end
idle are: nothing buildable is left, everything left is truly blocked, or the user must
decide something no default can stand in for.

### 4. Report one line per increment

To the user, from the returned list:

```
inc-NNN  landed   <title>            PR #123 · EUDPA-4567
```

Then list, under "For the designer", every open question starting "For the designer:" on
the rows the run built. These are `design` findings: copy, layout or a component where a guide
disagrees with the design source, the design source sets two different things for one element,
or it does not show the case the code handles. The code keeps the design; the designer decides.
Each question carries its evidence (the design source and the code at file:line, the guide
rule's link): list it with that evidence, ready to share with the designer.

```bash
jq -r '.increments[] | select(.id == "inc-NNN") | .openQuestions[]? | select(startswith("For the designer:"))' <backlog>
```

Then the stop reason, then the handover prompt. Do not read the diffs and do not
open the test logs. Everything worth reading already ran inside the workflow.

## STOP CONDITIONS

The run returns `stopped: {reason, detail}`. Report the reason and print the
handover prompt.

| Reason | What it means |
|---|---|
| (no reason: the run throws) | The preflight ran `tim backlog check` and it reported a problem, so the run built nothing and never reached the loop. The error names every problem. A split theme holding requirements a re-distil handed it is the common one: walk them with [`PREFLIGHT_WALKER.md`](PREFLIGHT_WALKER.md), then launch again |
| `count-reached` | `stopAfter` increments have landed. The ordinary ending |
| `no-buildable` | `tim backlog next` found nothing buildable, or an explicit `increments` list is built out |
| `agent-budget` | Another increment would take the run past the `Workflow` tool's 1000-agent cap. Nothing is wrong: launch again with the same args |
| `derive-failed` | `tim build start` (or, under the branch lifecycle, `tim backlog next`) could not derive the increment: the backlog would not read, a listed id is not in it, or the command failed before any step. **Not** a finished backlog — fix the args or the workarea and launch again |
| `gate` | Full lifecycle only. The increment carried a designed HALT-FOR-REVIEW gate. The loop lands it, then stops |
| `spec-check-red` | The increment landed and was its theme's last row to build, and the spec under a prefix the theme touched is red: a `tim spec lint` finding, a scenario no test proves that the theme's own row commits added, changed or re-proved (by `tim spec diff`), or a prefix a row reported writing that does not exist. An unproven scenario that predates the theme never stops it: the check lists it under `preexisting`. The detail names each problem, its log and the `catch-up and cover <set>` to run. Nothing re-runs this check, so run those skills (spec-catchup, then spec-cover), then launch again |
| `not-landed` | The same id came back twice, so the previous attempt at it did not land |
| `ticket-failed` / `branch-failed` | The increment never got a ticket on the board, or its repos never got the branch. The detail is `tim build start`'s own reason, word for word: a status the board offers no transition to lists the transitions it does offer |
| `stack-held` | Somebody else holds the workspace stack: another run (a dead one included), another session, or a stack somebody started by hand with no lease. Before any increment, the run could not take its lease; part-way through, a stage found the stack was no longer the run's. The loop reads the lease itself before it believes a stage: a stage that reports the stack held while the lease is still the run's is ignored, and its other result stands; one that finds the lease gone with nobody holding it gets the run's lease taken again and runs once more, so the run stops here only when that acquire is refused. The detail names the holder, its mode and its branches. **Nothing took it down.** Find out whose it is, have them release it (`tim docker lease release --holder "<holder>"`) — a dead run's you release yourself — or take down a hand-started stack yourself, then launch again |
| `stack-failed` | The run could not start the workspace stack before its first increment, so it built nothing. The detail quotes tim; the start's log is under `<workarea>/logs/<run id>-lease/`. Fix the stack, then launch again. A detail that quotes no tim output, such as "Bash is not loaded", means the lease taker never ran its command: read its transcript, and fix its prompt rather than relaunching in hope (see the workflow README's stack lease section) |
| `baseline-red` | The tree was already red before the increment touched it. Nothing built on it would prove anything |
| `plan-refused` / `plan-outside-branched-repos` | The planner would not plan it, or planned work in a repo the increment did not branch. Also a plan whose checks still use a command form the workspace denies (`curl`, a `VAR=value` prefix, `bash <script>`) after one send-back, or that still writes code text (a comment to add, a test title, a quoted log message) once a light confirmer has read each line the lint flagged, or that the plan lint could not read: the detail names each one. Also a plan with a structural plan review finding still open after one send-back, named in the detail, or a plan reviewer that returned nothing. Detail findings still open never stop a row: they are built as required work. Nothing was built. A check is a repo's own npm script, `mvn -f`, `tim`, or a test — see the workflow README's Plan checks and The plan contract |
| `implement-failed` / `review-failed` / `fix-failed` | A stage died. The attempt is preserved as a pushed wip commit, and recorded, so a relaunch re-enters at `implement` (for the first) or `review` (for the other two) rather than planning the row again. An `implement-failed` on a large row is usually an implementor that built as far as its budget went: its summary names the steps done and the next step, and the relaunch carries on from there |
| `off-branch` | A repo left the run's branch and could not be moved back |
| `ladder-red` | The verification ladder went red. Preserved, not discarded, and recorded, so a relaunch re-enters at the ladder once somebody has fixed what went red. A failure that reads "denied form: <command>" is a plan check the workspace will not run, not broken code. A plan check that disagrees only with a stated departure by the implementor or fixer is a note in the ladder's summary, never a `ladder-red` on a green gate. An E2E spec that hit its test timeout is red even when its retry passed: only a transient 500 in `beforeEach` that recovers counts as a pass, so a journey that outgrows a spec's budget is repaired in the row that lengthened it, not by a later baseline. An e2e rung that went red or retried leaves each stack container's log beside it, as `gate-stack-after-<repo>-<rung>-<container>.log`, written before the stack goes: a 500 page, a dropped socket or a timeout is explained there, and is named, not called transient |
| `land-failed` | The commit could not be made. Also a theme's engineering review whose fixes could not be committed: they are saved as patches |
| `theme-review-red` | Branch lifecycle only. Every row of a theme landed, but its engineering review could not finish its fixes: the fixer died or its ladder went red. The fixes are saved as patches under `logs/` and nothing reached the branch. The detail quotes the failure. Rows already landed stand. Read the patches and the review checks, then launch again |
| `land-leaked` | The workspace repo's commit holds a file the workspace carried in, or run state under `workareas/` no stage reported changing. Nothing is pushed: take it out of the commit on the increment branch by hand, then launch again |
| `left-uncommitted` | A backlog repo still holds a tracked change after the land stage's commit, or after a CI fix round's commit. A light tree check reads each repo with `tim workspace repo-state` straight after the commit; untracked files do not count. The detail names each file. The commit stands, and under the branch lifecycle it is already pushed. Commit each change on the branch or put it back, by hand, then launch again: the next row's branch stage would refuse the dirty tree. A tree check that reads no repo-state stops here too, as unproven |
| `workspace-not-on-base` | The increment landed, but the workspace repo would not go back onto the base branch — usually a carried file the merged change also touches. The detail quotes git. Settle that file, switch back, then launch again |
| `pr-failed` | The branch pushed but the PRs could not be raised |
| `ci-red` | A PR did not go green inside `ciFixAttempts`, and at least one red thing was this branch's doing. The PR stays open, the ticket stays In Dev. Also CI red after a theme's engineering review pushed its commit, with no fix attempt: the detail says so. A row whose every red thing is red on the base branch too does **not** stop here — see "Red on the base branch too" below |
| `pr-conflict` | A PR conflicts with its base, so GitHub runs no checks on it. The CI watcher reads every PR's `mergeable` and `mergeStateStatus` before it watches any checks, and stops on CONFLICTING or DIRTY, with `stopReason: "pr-conflict"` and no fix attempt spent. Nothing merged and every PR stays open. The detail names the PR: merge the base into the branch in that repo, push, then launch again. Both lifecycles |
| `main-red` | `main` went red after a merge. **Nothing auto-reverts** — that is a human's call. With `stopReason: "base-branch-unverified"`, a workflow that `tim build push-workflows` says the merge commit starts has no run on `main`: check the repo's Actions page. A merge that starts no workflow at all (its files miss every push trigger's paths) is not a stop: it counts as green, and the run log names each workflow's reason. Nor is a run whose own status stays in progress after every job in it has passed, by `tim build run-jobs`: it counts as green, and the landed result lists it under `mainRunsGreenByJobs` |
| `awaiting-approval` | Every PR is green but at least one that needs approval — every PR under `requireApproval: true`, otherwise a repo whose entry sets it — has no approving review inside `approvalWaitMinutes`. **Nothing merged** — all of them stay open, untouched. When the increment builds the workspace repo, the workspace stays on the increment branch |
| `changes-requested` | A reviewer asked for changes. Nothing merged; every PR stays open and the run stops |
| `pr-left-open` | The merge stage's final sweep found an open PR still on the increment's branch in some repo — usually one a CI fixer raised elsewhere. Part of the increment merged; the rest did not |
| `done-failed` | The merge is real but the ticket would not move to the finished status. Under the branch lifecycle: the push is real but `tim backlog set --status done` failed, or the row is done but its record (`backlog.json`, its plan and its workspace edits) or the workspace's own changes would not commit, or the workspace would not push. The detail names the paths to commit and push by hand before the next run |
| `row-invalid` | Branch lifecycle only. The row's `repos`, `merge` or `gatePhases` do not fit the run: a repo it does not configure, a merge into a repo the row does not build, a gate phase that does not exist |
| `merge-failed` | Branch lifecycle only. A merge the row asks for would not start. The attempt is preserved as patches and the merge aborted |
| `push-failed` | Branch lifecycle only. The land stage committed and recorded the commit, but the push did not go. Nothing is lost. The land stage says which kind it was: a push the workspace's pre-push quality gate refused goes to a quality gate fixer first — it reads the gate's verdict with `tim sonar gate`, covers what `new_coverage` named or fixes the violations where they are, commits without pushing, has its commit style reviewed, and the push runs again, up to `ciFixAttempts` times — so this stop means every attempt was spent, or the fixer refused rather than weaken a test or buy the gate off. A push git rejected as non-fast-forward means somebody else pushed to the branch, and a human reconciles it: no fixer runs. Either way the attempt is recorded at the `ladder` stage, after the commit, so a relaunch runs the ladder and pushes rather than resuming at the pull request stage on a commit that is not on the branch. A theme's engineering review whose commit would not push stops here too |
| `no-open-pr` | Branch lifecycle only. A repo the row builds has no open PR for the branch, and this lifecycle never raises one. Before any increment, the run also refuses to start when any repo checked out on the branch, built by the rows or not, has no open PR: CI publishes a branch image only from a PR, so without one a stacked branch's E2E runs that repo's `:latest` |

**A stop that preserved its attempt resumes at the stage it reached.** The row records
that stage; the next launch restores the work, proves it with the gate's unit and FIT
phases, reads the reviewed plan back, and enters there. A relaunch therefore costs the
ladder rather than the whole pipeline. Where the work is not on this machine, or will
not go green, the row drops back on its own — to the top, or to the implementor. There
is nothing to do by hand; `resumeFrom: 'build'` is there for the case where you want
the record ignored. **This makes a relaunch cheap, not automatic**: a red ladder is
still somebody's to fix before the row is launched again.

**Every failure stops the whole run, not just that increment.** The loop never
skips to the next id after one goes wrong: `tim backlog next` selects on status
and `dependsOn` alone, so a failed attempt is still the next buildable
increment, and carrying on would either rebuild it or build on top of a failure.

The loop stops; what you do next depends on the reason. A platform or access
stop you park and relaunch ([step 3d](#3d-platform-or-access-stop-park-the-row-and-relaunch)).
`agent-budget` and `gate` you relaunch ([step 3e](#3e-relaunch-before-you-report)).
Every other stop you report, with the handover, and wait.

`ci-red` and `main-red` are not yours to repair. Report the URL and what was
failing. A `ci-red` caused by a platform setting is still not yours to repair:
park the row instead of stopping.

**`gate` is honoured regardless of `requireApproval`.** A row's own `gate`
field is a checkpoint somebody set deliberately on that specific increment —
data on the backlog, not a setting on the run — and it is unaffected by
whether the human approval gate is on or off. **Under the branch lifecycle a
gate never stops the run**: the run is unattended and merges nothing, so the
whole theme branch already waits for a person. The loop logs the gate's text
and returns it in `reviewChecks` (`{ id, check }`), and carries on; put those
checks in front of the reviewer when the theme finishes.

**A run is unattended end to end: no gate waits for a person mid-run.** Under the
full lifecycle the loop lands a gated row and stops. Add the gate's check to the
handover's review checks, then relaunch with the same args. The only hold on a
person is the finished work: under the branch lifecycle, the theme branch waiting
to be merged. Never launch a run that expects somebody to look part-way through.
`awaiting-approval` and
`changes-requested`, by contrast, fire only when `requireApproval: true`, or
when a repo of the increment sets it on its own entry.

**`pr-left-open` means the increment is half-landed, and the half that landed
does not auto-revert.** The merge stage sweeps every repo for an open PR on the
branch before it reports green, precisely because the list of PRs it was handed
is not proof of what the increment actually became — a CI fixer can raise one in
a repo the increment did not start with. Report which repo and which URL. Do not
merge the straggler yourself: it has not been through the watcher or the
approval gate, and merging it to clear the warning is worse than the warning.

**`awaiting-approval` is not a failure and must never be reported as one.** It
can only fire when `requireApproval: true`, on the run or on a repo's entry —
off by default, so this is something a programme opted into rather than
something this skill supplies for free. With it on, the loop merges only PRs carrying an approving review,
and it merges none of an increment until all of them have one, so a run that
ends here did everything right, merged nothing, and is waiting on a person.
Report **every** unapproved PR URL and say plainly that they need a reviewer.
Then stop:

- **Never approve a PR** — not through `gh`, not by any other route. GitHub
  refuses a self-approval from the author, and the account this runs as is the
  author. A gate you can satisfy yourself is not a gate.
- **Never merge past it** with `--admin`, by disabling the check, or by
  reconfiguring the branch.
- **Never merge the approved ones and leave the rest.** That is precisely the
  half-merged increment the whole-increment gate exists to stop.
- **Never re-run the increment to get a different answer.** The PRs are already
  green; a second set only adds noise for the reviewer.

Resuming is free once somebody approves: `prs` stays populated, so the start stage puts
the increment back at `"ci"`, which re-checks the PRs and reaches the merge stage
again — this time finding the approvals.

`changes-requested` is likewise a human's, not yours. A reviewer asked a
question; answering it is the author's job. Do not push a fix, do not dismiss
the review, and do not argue with it in the handover — name the PR and what was
asked.

A run that stops short of `stopAfter` is not a failure — it is the loop telling
you reality diverged from the plan.

## Building one theme

A themed backlog is split by `tim backlog split` ([`DISTIL.md`](DISTIL.md#7-split-into-themes)) into one backlog per
theme, each at `workareas/<workarea>/themes/<theme id>/`. Each theme builds on its own machine, at the same time as
the others. Its themes never touch the same code ([`SHAPE.md`](SHAPE.md#themes)), so their pull requests do not
conflict.

- **A split theme's rows are the oldest in the programme, so check their freshness before you launch.** Two things
  go stale here and neither announces itself: the repo extracts the rows were judged against
  ([step 6](#before-the-first-increment)), and the theme's own pick-up list, because a re-distil never rewrites a
  split backlog ([step 7](#before-the-first-increment)). Do both of those steps before the first increment of a
  split theme, and take the choice they name to the user rather than picking for them.
- **Build the theme's workarea, never the parent's.** The `workarea` arg is `<workarea>/themes/<theme id>`, and
  `repos` is that split backlog's envelope `repos`, which holds only the repos the theme builds in. The parent
  stays the source for re-distilling.
- **Start in landing order.** `workareas/<workarea>/themes/themes.json` gives each theme's wave. Themes in wave 1
  start at once; a later theme can start once the rows it waits for are `done`. `tim backlog next` on its workarea
  prints NONE until then.
- **`externalDependsOn` is a wait on another workarea.** A row with one is buildable only when each row it names is
  built in that workarea's own `backlog.json` — `done`, or `merged-into` by a row that built the work there.
  `tim backlog next` and `tim build start` both read it there, so the
  other theme's landed state must be on this machine: pull the workspace repo before you launch. Under the full
  lifecycle the loop never commits its `backlog.json` writes, and under the branch lifecycle it commits them but
  pushes the workspace only for a row that changed the workspace's own code. So after a theme lands rows another theme waits for, commit and push that theme's
  `backlog.json`.
- **Which branch.** Under the full lifecycle each increment still cuts its own branch off `main` and merges there,
  and the split's `branch` is not used. To build a theme onto one branch instead, create the split's `branch` in
  every repo of its `repos`, open each pull request, and run `lifecycle: 'branch'` with `branch` set to it (see
  [Branch lifecycle](#branch-lifecycle)). `tim build branch <workarea> --open --json` cuts it in every repo and the
  workspace, with one empty opening commit where a repo has none of its own, and never pushes. The branch name is the
  same in every repo, as the workspace's branch rule needs.
- **Keep the plan inside the theme.** The split envelope's `touches` names the code the theme owns. A plan that
  must change code outside it would conflict with another theme: stop and re-distil instead.
- **Re-distil the parent, then split again.** Never edit a split backlog's rows by hand. A re-split keeps every row
  the loop has built or set aside, and the ticket, branch, commit and pull requests it wrote on the rest. A theme
  split off early is the exception: see below.

### Splitting a theme off early

When one theme is ready while the rest of the backlog is still being ruled on, split just that theme off and build
it on a second machine. Run a dry run, then the same with `--write`, in the parent workarea:

```bash
tim backlog split <workarea> --theme <theme id> --json
tim backlog split <workarea> --theme <theme id> --write --json
```

The theme's backlog lands at `<workarea>/themes/<theme id>/backlog.json`, as the full split writes it, and its rows
leave the parent `backlog.json` altogether. The parent keeps a pointer in `splitOff`, so re-distils do not draft
them again. The command lists each dependency it rewired: a parent row that waited on a moved row now waits on it in
the split backlog, a moved row that waited on a parent row waits on it in the parent, and a theme split off before
that waited on a row this split moved now waits on it in its new workarea. When `tim backlog check` on the parent
says a theme split off early waits on a row the parent no longer has, run
`tim backlog split <workarea> --relink --write --json`, then commit and push the split backlogs it changed.

- **Build it like any split theme.** Commit and push the workspace changes, pull them on the second machine, and
  launch the loop with `workarea` set to `<workarea>/themes/<theme id>` and `repos` from that backlog's envelope. To
  build onto one branch, use the split backlog's `branch`, as above.
- **Its backlog is the only copy.** A re-distil of the parent never rewrites it, and a later full split skips it.
- **Later rulings reach it through the report.** The report's "For the split branches" section names the branch and
  every requirement it must pick up, every one that changed and every one no longer to build. Add or rewrite rows
  in the split backlog for them, then update the parent's pointer as
  [`DISTIL.md`](DISTIL.md#8-splitting-a-theme-off-early) says.
- **Close it when its branch merges.** A merged theme takes no new work. In the parent workarea, run
  `tim backlog split <workarea> --close <theme id> --json`, then the same with `--write`, and commit the parent
  backlog. It refuses while the theme's backlog has a `todo` row. It empties the pointer's `pickUp` and lets go of
  every requirement changed since the split or no longer to build. From then on a later ruling in the theme's code
  gets a row in the main backlog at the next re-distil, never a pick-up for the merged branch.

### Moving rows to a second machine

To build some rows of a theme already building on one machine in parallel on another, move them into a new theme
backlog with `tim backlog split <workarea>/themes/<theme id> --rows <ids> --to <new theme id> --write --json`
([`DISTIL.md`](DISTIL.md#9-moving-rows-out-of-a-split-theme-to-a-second-machine)). It is safe while the loop runs
on the old backlog: `tim backlog next` there no longer offers the moved rows, and the old backlog keeps a `movedOut`
pointer to them.

- **Cut the new branch from the old one's tip,** once the row in flight has landed, and open its draft pull requests.
  The second machine runs the loop on `<workarea>/themes/<new theme id>` with that backlog's `repos` and `branch`.
- **Bring it back with a merge row.** Add a `chore` row to the old backlog that waits for every moved row through
  `externalDependsOn`, sets `merge` to `origin/<new branch>` for each repo, and says in its acceptance criteria
  that both sets of behaviour survive the merge and the full gate is green. Make the old theme's final row depend
  on it.

## Branch lifecycle

`lifecycle: 'branch'` builds a backlog straight onto one long-lived branch that already exists in every repo a row
still to build works in, each with its pull request already open, and leaves the merging to a human.

### Which repos must be on the branch

Every repo a `todo` row names, and every configured repo when a `todo` row has no `repos`, must be checked out on
the branch with an open pull request for it. Otherwise CI publishes no branch image for that repo, and its E2E
runs the repo's `:latest`. The preflight checks this and stops the run before the first row, naming each repo
that is off the branch or has no open pull request.

A repo that only `done` rows built may stay on the branch, or go back to `main` once its pull request for the
branch is closed. The run still starts: the envelope and the args still name it, but the main sync, the branch
stage, the baseline and the branch guard before land leave it as it is. The guard stops on it only when it is
dirty off the branch, and the land stage pushes only repos on the branch. The preflight and the theme-end signed-off check refuse it on any other
branch, and on `main` while the branch has an open pull request there, because the signed-off check would then
read that pull request's changes as none.

The gate leaves it out too. Every gate the branch lifecycle runs (the baseline, the restore, the ladder, the
theme fix and the theme ladder) names, with `--repo`, the repos a row still to build works in and the row's own.
A repo on `main` is not this branch's to prove: a red rung there would stop the row, a repair there would put it
off the branch, and a targeted end-to-end run would diff it against a branch ref it may never have pushed. Under
`e2e: 'local'` the gate also keeps the tests and performance-tests repos, because an end-to-end rung is planned
only in the repo that holds the suite. Under `targeted` and `ci` it does not need them: a repo no row works in
changes nothing for a targeted run to plan, and `ci` runs no end-to-end rung here.

The preflight logs a repo left on the branch with no open pull request, because the local gate then builds the
branch while CI's E2E runs `:latest`. It logs a workspace repo the args do not configure in the same state. The
branch stage adds the row's own repos to the list, so a row edited into the backlog mid-run is still checked.

### When to use it

When the user names an existing branch and says the work goes onto it: a programme that syncs a feature branch
with `main`, or that finishes a branch somebody else will merge. The first user is
`workareas/shared/frontend-alignment/sync`, which brings `feat/NO_JIRA-frontend-alignment` up to date with `main`
across ins, animals, plants and tests. The second user is a ticket backlog, built on the branch its envelope names and
opened with `tim build branch --open`: see [`TICKET.md`](TICKET.md). Everything else uses `lifecycle: 'full'`.

### What it never does

- When a row lands it commits the backlog alone, `record <id> as landed`, on the workspace's branch when git tracks
  the backlog. The next row's main sync refuses a workspace with an uncommitted change, so a record left uncommitted
  would stop the run.
- It raises no ticket and moves no status. No row gets a ticket, so `jiraProject`, `epic`, `jiraInDevStatus`,
  `jiraDoneStatus`, `jiraBoard`, `requireApproval` and `approvalWaitMinutes` are passed as `null`. The loop
  refuses a value in any of them, because a value would suggest it governs the run.

  Its one Jira step is claiming the theme's ticket before the first row: when `branch` carries a Jira key
  (`feat/EUDPA-696-overview-and-review`), the loop assigns that ticket to you and moves it onto the workspace's
  board (`jiraBoard` in `repos.json`). Both are no-ops when already so, and a failure is reported in
  `ticketClaim`, never a stop. A `NO_JIRA` branch claims nothing.

  Everything else about the theme's tickets happens outside the loop: the orchestrating session runs the
  `theme-ticket` skill before it ("the build loop is starting on `<theme>`" — statuses to In Dev) and after it
  ("write the business tickets for `<theme>`" — one Story per service domain, acceptance criteria copied from
  `openspec/`). A ticket backlog's own ticket gets one what-shipped comment instead, never a rewrite: see
  [`TICKET.md`](TICKET.md).
- It never creates a branch, and refuses `main` and `master` as `branch`.
- It never creates, edits, retitles, un-drafts, closes or merges a pull request. Titles, bodies and draft state are
  a human's. A row whose acceptance is PR text (rewriting a PR body, lifting a draft) is not one this loop can
  build: give it a withheld status, or do it by hand. The one exception is the theme-end
  [signed-off check](#the-signed-off-check): when the theme changes signed-off behaviour, it makes the branch's
  open pull requests drafts and comments on them. It never takes one out of draft.
- It never force-pushes. Every push is `git push origin refs/heads/<branch>:refs/heads/<branch>`.
- It never commits a failed attempt to the branch. The preserve step saves patches under `logs/`, aborts any merge
  in progress and stashes the rest. A local commit a stage made against the rules (overview and review inc-107 left
  one in the tests repo) is saved as `<id>-preserve-<repoKey>.commits.patch`, moved back off the branch with
  `reset --soft`, and stashed with the rest, so the next run's baseline does not build on it.
- Before each stash, the preserve step frees its name with `tim build preserved-stash --relabel-earlier`. An
  earlier failed attempt's stash of the same name on the same branch is stored again as `<name>-attempt-<n>`, with
  its work kept, so the newest attempt holds the plain name and the restore finds exactly one.
- It never commits a row with a change left out. The land stage stages every tracked change in each repo's
  `changed` list as well as its untracked files, because a fixer's or a ladder repair's edit can be left unstaged.
  The fixers and the ladder stage each edit as they make it. After the land stage's commit, and after any CI fix
  round's commit, a tree check reads every repo a `todo` row works in: a tracked change still there stops the row
  at `left-uncommitted`, naming each file, before the next row's branch stage trips on it.

### The workspace branch reaches GitHub

CI builds every pull request's stack from the workspace's branch of the same name on GitHub, not from this
machine. A workspace commit left only here runs every pull request on a stale stack. One main merge left unpushed
once switched the upload service's store, and about 50 E2E tests failed until someone pushed the workspace by hand.
So the loop pushes the workspace branch at three points:

| Stage | What it does |
| --- | --- |
| Main sync | After merging `origin/main` into every repo, it pushes the workspace when it holds commits GitHub lacks, even when main was already in. A push that does not go stops the row at `sync-failed` |
| Pull request | Before CI is watched, it pushes the workspace when it is ahead, so the spec commit the land stage made is there too. A workspace GitHub is ahead of, or a rejected push, fails the stage |
| CI fixer | First, before it reads a failure, it checks GitHub holds the workspace HEAD. When it had to push, it re-runs the failed jobs and changes no code, because every red check ran on the old stack |

Each push is `git -C <workspace> push origin refs/heads/<branch>:refs/heads/<branch>`, never forced. When GitHub
holds workspace commits this machine lacks, the loop pushes nothing and reports it: a person reconciles it.

It runs on either executor. The Codex briefs take the configured repos, whatever their keys, and a Codex stage is
told about a merge in progress, a row that changes no backlog repo and a row whose `gatePhases` leave out unit,
exactly as a Claude stage is.

### The row fields it reads

Three optional row fields, defined in [`backlog.schema.json`](backlog.schema.json). The full lifecycle ignores all
three.

- `merge`, such as `{ "tests": "origin/main" }`: a ref to merge into each named repo. Every key must be in the row's
  `repos`. The loop fetches and runs `git merge --no-ff --no-commit <ref>` after the plan and before the implementor,
  who resolves it by the plan; the land stage commits it as a two-parent merge commit. The planner previews the
  merge with `git merge-tree` and plans every resolution. Where the row's `notes` point at a resolutions file, it
  plans exactly what that file records.
- `gatePhases`, such as `["unit", "fit"]`: the phases of `tim build gate` the baseline and the ladder run. Use it
  where the end-to-end proof belongs to one cross-repo row that runs after several merge rows. `[]` runs none.
  Absent: all three.
- `awaitCi: false`: push and record the PRs without waiting for CI. GitHub runs no checks on a PR that conflicts
  with its base, so a row that lands before the merge that clears the conflict needs this, or it stops at
  `pr-conflict`.

A row with `repos: []` changes no backlog repo: its output is in the workspace repo itself, usually under
`workareas/`. The workspace is not a backlog repo, so the loop does not commit it: the edits are left unstaged, the
reviewers read them against HEAD, and the done stage commits them on the branch with the row's `backlog.json` and
`plans/<id>.md`, by explicit path, so the next row's main sync finds the workspace clean. The result's entry names
that commit as `workspaceCommit`. **Push the workspace after the run.** `openspec/` edits are not in that commit: the
land stage has already committed them. Give such a row `gatePhases: []`, because nothing in the backlog repos changes.

Any row may change the workspace's own code as well as its backlog repos: tim, docs, skills. No repo key declares
it, since the branch lifecycle refuses a `workspace` key; the loop reads the change from git instead:

- Every gate command carries `--with-workspace-changes`. Whenever the workspace has a change of its own (a tracked
  change outside `workareas/` and `openspec/`, or an untracked file under `tim/`, `docs/`, `.claude/`, `config/` or
  `tools/`), the gate adds the workspace's rungs from gates.json (tim's format check, lint, duplication, unit tests
  and coverage) to the repos it gates. So the builder's checks and the ladder prove tim with the row. The workspace
  added this way does not widen an e2e rung's scope: a plants-only row still runs the plants suites.
- The done stage runs `tim build workspace-changes` and commits every file it lists, with any path outside
  `workareas/` the implementor reported, by explicit path (deletions included, staged or not) as
  `<type>(<scope>): <title> (<id>)`. It then commits the row's record, and pushes the workspace only when it made
  the code commit. The result names the code commit as `workspaceCodeCommit`.
- A commit or push that fails stops the run as `done-failed`, naming what to commit and push by hand.
- A failed row's preserve step saves those changes to `<workarea>/logs/<id>-preserve-workspace.patch` and stashes
  them as `failed-<id>-workspace`, so the next row starts clean. It records the branch the workspace was on as
  `stashBranch` in the attempt. The restore stage finds the stash with `tim build preserved-stash`, which matches only
  `On <stashBranch>: failed-<id>-workspace` exactly, and applies it again. Row ids repeat across programmes, so a
  stash of the same name from another branch is never applied. Two matching stashes stop the restore, naming both,
  but the preserve step relabels an earlier attempt's stash before it saves a new one, so a second failed attempt
  at one row leaves one stash of the plain name and the earlier one as `<name>-attempt-<n>`: `failed-<id>-attempt-<n>`
  in the repo and `failed-<id>-workspace-attempt-<n>` in the workspace.

The loop reads git as well as the implementor's reported files, because a reported list misses deletions and the
fix stages' edits. The main sync refuses to start a row while `tim build workspace-changes` lists anything, so
every path it lists at the done stage is the row's, unless another session edits tim, docs or skills in this
checkout during the run. Do not do that while a branch-lifecycle run is going: the loop cannot tell that change
from the row's.

### Building the args

The same keys as above, with `lifecycle: 'branch'`, `branch` set to the working branch, and `null` for every Jira
key, `requireApproval` and `approvalWaitMinutes`. `repos` is the envelope's `repos` copied in full, whatever its
keys are, exactly as for the full lifecycle: the preflight and the branch stage both stop the run if the envelope
and the args name different repos. The worked example in
[`../workflow/README.md`](../workflow/README.md#the-branch-lifecycle) is the one for the frontend alignment sync.

For a ticket backlog, `branch` is the envelope's `branch` and `scope` is its `ticket`.

### Checking what landed

A landed row is `done` in the backlog with its `commit` and `prs`, and is pushed to the branch. Nothing is merged,
so there is no `main-red` to watch for. Each landed entry in the result carries `ci`: `green`, `not awaited` (the
row set `awaitCi: false`) or `none` (the row changes no backlog repo). Report a row whose CI was not awaited as
exactly that, never as green. An entry that carries `resumedFrom` landed from an earlier attempt's work, picked up
at that stage: say so when you report it, because it was not planned or implemented in this run.

### How the session ends a ticket run

A ticket backlog's run ends at green pull requests, never at a merge. The loop never creates, edits, takes out of draft or merges a pull request, so the
session does these steps in this order, with the commands in [`TICKET.md`](TICKET.md):

1. Check the workspace has nothing of the run's left to commit: each landed row's done stage has committed its
   record and workspace edits. Commit anything left by explicit path. Never use `add -A`, `commit -a` or a commit
   without a pathspec.
2. Push the workspace branch with the fully qualified refspec
   (`git -C . push origin refs/heads/<branch>:refs/heads/<branch>`). The loop pushed its own workspace commits, but
   not the ones step 1 made, and the ticket comment's spec links may point at those.
3. Write each pull request's description with `gh pr edit`, as `docs/best-practices/pull-requests.md` says.
4. Take each pull request out of draft with `gh pr ready`. If the signed-off check made them drafts, report the hold
   and stop.
5. Post the ticket's what-shipped comment, only after the workspace push.
6. Watch each pull request's checks with a background `gh pr checks --watch`.
7. When every check is green, post the links and the evidence, then stop for the user's go to merge.
8. After the merge, run the comment step again so its links point at `main`, then move the ticket to Deskcheck.

### The stop reasons it adds

`row-invalid`, `merge-failed`, `push-failed` and `no-open-pr`, in the table above. The ticket and merge stops (`ticket-failed`, `main-red`, `awaiting-approval`,
`changes-requested`, `pr-left-open`) cannot fire.

## THE HANDOVER PROMPT

Print this at every stop, in a fenced block, filled in. It is the whole
resumption mechanism: there is no ledger and no session state, because
`backlog.json` and git already hold everything.

**Push first** — `backlog.json` and any batch logs — or the handover names a
state the next machine cannot see.

````
Resume the <programme> build with the requirements-pipeline skill's BUILD phase.

workspace    <the clone's root as a tilde path>
workarea     <workarea>
branch       <branch>
lifecycle    <full or branch>
scope        <scope>
executor     <executor>
jiraProject  <jiraProject>
epic         <epic>
inDev         <inDev>
doneStatus   <doneStatus>
board        <board>
repos        <the repos table, one JSON object>
models       {}, the recommended split (think opus, code sonnet, light haiku)
stopAfter    <a number, or all>
e2e          <targeted, local or ci>
resumeFrom   null
rigour       <full, standard or fast>, and any row that sets its own

Stopped: <reason>. Last landed <inc-NNN> (<PR url>, <ticket>).
<N> todo remain, <M> blocked, <K> dropped.
Parked: <none, or each id and the fix or access it needs>
Held for a signed-off ruling: <none, or each id and its ticket; or each theme whose pull requests were made drafts>
Owed to a human: <none, or each thing and who owes it>
Review checks for the end of the theme: <none, or each gate's check, each theme's refuted findings, and each theme engineering review's commit and unreviewed repos>
Refuted findings not yet reviewed: <none, or each id, file and reason from refutedFindings>
Red on the base branch, not the rows': <none, or each spec and the base run that fails it, from notOurs — land these on the base branch>

Read workareas/<workarea>/PROGRAMME-NOTES.md and deferred.md before the first increment.
Raise Dynamic workflow size in /config first.
````

Counts from:

```bash
jq -r '[.increments[].status] | group_by(.) | map({(.[0]): length}) | add' workareas/<workarea>/backlog.json
```

Handover is **sequential**. Two sessions on one programme will fight over
`backlog.json`. Attribution follows credentials, so a programme picked up
mid-run shows two names in its tickets and commits — that is accurate, not a
defect.

## SWITCHING EXECUTOR

`claude` runs every stage as a Claude subagent — the proven path.

`codex` delegates the three token-heavy stages, **implement, review and fix**,
to Codex CLI via the briefs in [`../workflow/codex/`](../workflow/codex/). Baseline, plan, plan review, verify
findings, judge, the style re-review of the fix, ladder, land, the CI fixer and its style review, and a theme's
engineering review stay on Claude either way. Both executors build
from the same reviewed plan file, so the same backlog builds under either with no edit.
Codex mode is at most `40 + 3g` agents against `32 + 3g`, where `g` is the number of
(repo, language) groups the changed files fall into — typically 2–6, however many
files there are, because review and verification fan out per group, not per file.
Both executors review at the same granularity: Codex runs one review per group plus
one consistency review, each a shell and a relay, and a branch guard after every
codex stage keeps each repo on the run's branch.

Switch by changing `executor` and launching again. **One run builds every
increment with one executor**, so a programme moves to Codex when the increments
get wide by ending the run and starting the next one there. Say which executor
built each increment in your per-increment line.

Codex mode needs a Codex login. If a codex stage produces no result — non-zero
exit, no last-message file, unparseable JSON — the loop preserves the attempt and
stops rather than proceeding, because a crashed reviewer must never read as
approval. So does a failed land or a repo the branch guard cannot move back. Each
leaves the tree clean and stops the run with its own reason above.

## GUARD RAILS

- **You orchestrate. You do not implement.** Do not edit repo source, do not fix
  a failing test, do not apply a review finding. If an increment needs work you
  are tempted to do by hand, that is a stop condition, not an invitation.
- **Fix the factory; never work around it.** When the loop cannot build a kind
  of row (workspace-only changes, say), change the loop and tim so it can, as a
  factory change on its own branch with a PR, tests and docs. Once that has
  merged, add the row and let the loop build it. Never build a row outside the
  loop and never mark one "built by the orchestrator".
- **Never merge a PR yourself.** The loop merges its own green increments. A PR
  you raised by hand, a factory change or a straggler from `pr-left-open` merges
  only on the user's explicit go in this conversation, whatever a brief says.
- **Never end a turn idle while the run can carry on.** Relaunch first, then
  report ([step 3e](#3e-relaunch-before-you-report)).
- **Do not read diffs, test logs or review argument.** They ran below a death
  boundary for a reason. Reading one to "just check something" is what fills the
  session and ends the run early.
- **Never edit the tracked loop.** Everything a run needs goes in its args.
- **One Workflow invocation per run.** The loop derives its own increments; do
  not launch it once per increment and do not pass a list of ids unless the user
  named them.
- **Never narrow the derive query to a planning field.** Status and
  dependencies decide buildability; a thin increment is still buildable.
- **Do not renumber increment ids.** They are bound to rulings and citations.
