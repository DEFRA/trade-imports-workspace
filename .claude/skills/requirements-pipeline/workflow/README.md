# The requirements-pipeline workflows

Three workflows, one per phase of the `requirements-pipeline` skill:

| Script | Phase | What it does |
|---|---|---|
| [`distil.js`](#distiljs) | DISTIL | Sources in, `backlog.json` and a report out |
| [`ticket-intake.js`](#ticket-intakejs) | TICKET intake | A fetched ticket in, an investigation, an intake record, a checked and combined `backlog.json`, a readiness verdict and its questions out |
| [`increment-build-loop.js`](#increment-build-loopjs) | BUILD | Builds the backlog, one increment at a time |

Point the `Workflow` tool at a file by `scriptPath` with an `args` object. Launching by
`name` runs a stale snapshot rather than what is on disk:

```
Workflow({ scriptPath: ".claude/skills/requirements-pipeline/workflow/distil.js", args })
Workflow({ scriptPath: ".claude/skills/requirements-pipeline/workflow/ticket-intake.js", args })
Workflow({ scriptPath: ".claude/skills/requirements-pipeline/workflow/increment-build-loop.js", args })
```

## `distil.js`

The whole DISTIL phase, from the work list to the report. The main session keeps only
intake (writing `sources.json`, fetching Confluence pages, writing up rulings), answering the
report's questions with the user and saving the report. See
[`../references/DISTIL.md`](../references/DISTIL.md) for those, and for how to fold in a new
source or a ruling: edit `sources.json` and launch again.

The method each agent follows lives in brief files beside the script, in
[`distil/briefs/`](distil/briefs/): `characterise.md` for cutting a source into parts,
`extract.md` for every part of every source, one `extract-<kind>.md` per source kind (repo,
confluence, web, document, trace, ruling, image, ticket), `verify.md`, `area-plan.md` for cutting reconcile
into areas, `reconcile.md` for each area's reconciler and the cross-area pass, `question-challenge.md` for
challenging and applying the questions, `consolidate.md` for each area's row drafter and the combiner, and
`combine-review.md` for the review that merges the finished rows that suit combining. The report
agent follows
[`../references/REPORT.md`](../references/REPORT.md). Every count, check, merge, file
clean-up and backlog comparison is a `tim distil` command, so no agent ever writes `jq` to
check another's file, runs `rm`, or copies a hash. A trace source's agents run the trace CLI
through `tim distil trace`, which works in the source's own folder, or in a sub-folder of it
for each part agent and verifier (`--folder part<N>`, `verify<N>`), so agents side by side
never open over each other's trace and no prompt carries a `cd`.

**Every source is extracted in depth, the same way.** One think-tier agent characterises the
source and cuts it into parts, each small enough for one agent to read in full; one agent per
part then reads its slice word for word and claims everything in it; tim merges the parts. A
small source is one part. There is no lighter path, because a thin extract caps everything
downstream: a page, field or rule nobody claimed never reaches a requirement. The one deliberate exception is
[ticket mode](../references/TICKET.md) for one ready ticket.

**Every later stage is as deep as extract.** Reconcile is cut into areas by an area plan, one
think-tier reconciler an area; every question is challenged by its own agent; every area's rows are
drafted by their own agent before one combiner joins them. No agent weighs more than it can read in
full.

**To extract a source again with an unchanged scope**, because the method changed, run
`tim distil reset <workarea> --source <id>` (or `--all`) before the launch. It moves the
source's extract, partition, parts and verify files to `distil/superseded/<time>/`, and the
source reads `pending`. **To reconcile again from nothing**, because the reconcile or consolidate
method changed, run `tim distil reset <workarea> --stage reconcile`: it moves every file from the
working set on (requirements, conflicts, areas, challenge verdicts, backlog, report) to
`distil/superseded/<time>/reconcile/`, keeps every verified extract, and refuses while a backlog row
has build work on it. A normal re-distil needs neither: it keeps every id.

**A workarea distilled by hand before this workflow** reads as stale on every source, because
its files carry no hashes. Adopt the sources that are still good with `tim distil adopt`
before the first launch: see
[`../references/DISTIL.md`](../references/DISTIL.md#adopting-a-programme-distilled-by-hand).

**The config.** Every key is required. A missing key stops the run before any agent starts,
and the first log line is the resolved configuration.

| Field | What it is |
|---|---|
| `workspace` | The workspace root as a tilde path, such as `~/git/defra/trade-imports-workspace`. A clone passes its own. Agents run every Bash command against it, and the status agent resolves its absolute form for the Read, Write and Edit tools |
| `workarea` | The programme's folder as a path under `workareas/`, holding `sources.json`, such as `shared/ins-performance-testing`. Never starts with `workareas/` |
| `only` | `null` to work every source that needs it. Or a list of source ids: only those are extracted and verified this launch. A listed source already verified is skipped, and the run stops before reconcile while any other source still needs work |
| `tim` | The command agents run tim with, normally `tim`. A clone passes its own, such as `npm --prefix ~/<clone>/tim run --silent tim --` |
| `models` | `{}` for the default on every tier, which is the deep run. `think` (default opus): characterise, the area plan, every area reconciler, the cross-area pass, every challenger and the apply step, every row drafter, the combiner, report. `code` (default opus): every extract part and every verifier. `light` (default haiku): status, the checks, the merges, the working sets, coverage; every count a light agent relays is checked against another, and a relay that disagrees is asked again once. `"inherit"` uses the session model |
| `verifyChunk` | The most claims one verify agent takes. Use 60: few enough that a verifier can re-check every claim against the source and read the slice for what was missed. A 330-claim extract at 60 is verified by 6 agents in parallel, each writing its own part file |

The worked example for the INS performance testing programme:

```js
{
  workspace: '~/git/defra/trade-imports-workspace',
  workarea: 'shared/ins-performance-testing',
  only: null,
  tim: 'tim',
  models: {},
  verifyChunk: 60
}
```

### The stages

| Stage | Agents | What it does |
|---|---|---|
| Status | 1 light | Resolves the workspace root's absolute form and runs `tim distil status`: the work list. A source verified with an unchanged scope hash and an unchanged extract is skipped |
| Characterise | 1 think, then 1 light check, per source | Only for a source whose next step is extract. The characterise agent follows `characterise.md` and its kind's brief, and writes `distil/extract/<slug>.partition.json`: the source's structure and its parts, each with what to read in full, what it must cover and its claim id prefix, `<slug>-p<N>`. On a re-extract it shares the old claim ids out among the parts as `keeps`. The check runs `tim distil check --stage partition --clear-parts`, which removes old extract part files. A failed check, or a part without the prefix the workflow named, sends the agent back once with the problems, then the source fails at `characterise` |
| Extract | 1 code per part, then 1 light merge, per source | One agent per part, side by side, follows `extract.md` and its kind's brief, reads its slice in full and writes `distil/extract/<slug>.part<N>.json`, checking it with `tim distil check --stage extract --part <N>`. The merge runs `tim distil merge-extract`, which joins the parts in order and stamps the scope hash, then `tim distil check --stage extract --chunk <verifyChunk> --clear-parts`, which checks the extract and removes old verify part files. The relay copies the claim count, the count of verify ranges and each part's range; the workflow works out the ranges itself from the claim count, and asks the check again once (`<id> check extract again`) when the relayed counts disagree, then the source fails. A failed merge re-runs the parts that failed or that a problem names, once, then the source fails. A source whose next step is verify only has its extract checked; if that check fails it is characterised and extracted again |
| Verify | 1 code per range, then 1 light merge, per source | One verifier per range writes `distil/verify/<slug>.part<N>.json`, told which extract parts its range came from so it re-reads that slice in full. The merge runs `tim distil merge-verify`, which records the extract's hash, then `tim distil check --stage verify`. A failed merge re-runs the parts that failed or that a problem names (every part, if the check failed after the merge), once, then the source fails. A relayed verdict count that is not the claim count asks the check again once |
| Areas | 1 light, then 1 think and 1 light, up to twice | `tim distil working-set --write` (relayed counts checked against the status). The area-plan agent follows `area-plan.md` and writes `distil/areas.json` from every source's partition, checking it with `tim distil areas`. `tim distil areas --write` writes each area's working set and clears the earlier reconcile's area files, id map and challenge verdicts; the relayed areas must be the plan's. One retry of the plan, then the run stops with `areas-failed` |
| Reconcile | 1 think per area, six at a time, then 1 light merge; then 1 think and 1 light, up to 3 times | Each area's reconciler weighs every claim in its working set and writes `distil/areas/<id>/reconciled.json`, checking it with `tim distil merge-reconcile --area <id>`. `tim distil merge-reconcile` joins them, numbering new ids and writing `distil/areas/id-map.json`; the areas a failed merge names run again, once. Then the cross-area pass merges duplicates and settles cross-area conflicts, and `tim distil coverage` checks the files, refusing a source that backs nothing. Coverage scopes each problem `reconcile` or `backlog`; backlog problems are left for the combiner. Up to 2 send-backs |
| Challenge | 1 think per question, six at a time; then 1 think and 1 light, up to 3 times | Each challenger follows `question-challenge.md`, tries to settle its question from precedence and every ruling, and writes `distil/challenge/<conflict id>.json`, checking it with `tim distil challenge --conflict`. A challenger that does not finish runs again once. When any verdict settles its question, or a challenger did not finish, the apply step rewrites the conflicts and requirements, and `tim distil coverage` checks every verdict was applied. Up to 2 send-backs, then `challenge-failed` |
| Consolidate | 1 think per area, six at a time; then 1 think and 1 light, up to 3 times | Each area's drafter writes `distil/areas/<id>/rows.json`: its rows and the code each touches. The combiner joins them into `backlog.json`, with `themes` drawn at feature-folder granularity when `sources.json` has a `themes` rule. The check runs `tim backlog check` and `tim distil coverage`, and on a re-distil `tim distil backlog-snapshot --compare-to before`. Up to 2 send-backs |
| Combine review | 1 light, then 1 think and 1 light, up to 3 times | The `combine candidates` relay saves a snapshot under the tag `combined`, runs `tim backlog combine-candidates`, which lists the rows still to build that share code or wait only on each other, and counts the rows still to build with `tim backlog check`. With no candidates no agent runs, `backlog.json` is left as it is, and the log says so. Otherwise one think-tier agent follows `combine-review.md`, merges each listed candidate unless the rows' notes give a reason to stand alone (an open question the other does not carry, a different code area, or too much for one plan), and keeps the earlier row of each pair. The check runs `tim backlog check`, `tim distil coverage` and `tim distil backlog-snapshot --compare-to combined`, and sends back a row removed or changed, a row added, a merged-away row whose notes do not name exactly one row still to build, and a merge of a pair not listed. Up to 2 send-backs, then `combine-review-failed` |
| Report | 1 think, twice at most | Drafts the report to `REPORT.md` and returns it as text for the main session to save. An empty answer is retried once |

**The fan-outs stay narrow and resumable.** The area reconcilers, challengers and row drafters each run
in fixed batches of six (`THINK_FAN_OUT`), in plan order: well inside the workflow's concurrency cap,
and narrow enough that a deep run does not hit the account's session limit under a wide Opus fan-out.
Fixed batches and prompts with no time in them make the order of agent calls the same on every run, so a
run stopped at a session limit resumes with `resumeFromRunId` and the same args, replaying every agent
that finished.

Characterise, extract and verify run as one `pipeline()` over the work list: a source moves on
to verify as soon as its own extract checks out, and never waits for the others. Within a
source, the part agents and the verifiers each run in parallel, within the workflow's
concurrency limit.

**A failed source stops the run before reconcile**, and so does one that `only` left for
later. Reconcile reads every source, so reconciling without one would leave its claims out
without anyone seeing. The result names each failed source with its problems. Launching again
retries it, and skips every source already verified.

**On a re-distil, rows built or set aside are held fixed by tim, not by trust.** The consolidator may rewrite `todo` and `blocked` rows: a blocked row has no code behind it, so a later ruling changes it. When
`backlog.json` exists, the coverage check after reconcile runs
`tim distil backlog-snapshot --save before`, which keeps every row id and every row that is
`done`, `deferred`, `dropped`, `rejected` or `merged-into` in `distil/backlog-snapshot.before.json`. The check after each consolidate runs
`--compare-to before`, which names every row removed and every such row changed. Each is sent
back to the consolidator as a problem.

### Splitting a theme off early

`tim backlog split <workarea> --theme <id>` (a dry run, then the same with `--write`) moves one ready theme out of
`backlog.json` while the rest is still being ruled on: its backlog goes to `themes/<id>/backlog.json` and its rows
leave the main backlog, which keeps one pointer per theme in `splitOff`. The second machine builds it with the
increment build loop on `<workarea>/themes/<id>`, like any split theme. Detail:
[`../references/DISTIL.md`](../references/DISTIL.md#8-splitting-a-theme-off-early).

A re-distil respects the pointers, all through tim:

- `tim distil areas --area` leaves every requirement a pointer holds out of `toBuild`, and lists it under the
  area's `splitOff`, so no drafter drafts a row for it.
- The snapshot saved before consolidate keeps each pointer (`result.splitOff`), and the workflow tells every drafter
  and the combiner about them. A new requirement whose code falls in a split-off theme's touches gets no row: the
  drafter lists it in its draft's `splitOff`, and the combiner adds it to that pointer's `pickUp`.
- The compare after consolidate names every pointer gone or changed in a field other than `pickUp`
  (`result.compared.splitOffChanged`), and the workflow sends it back to the combiner.
- `tim distil coverage` counts every requirement a pointer holds as covered by the split backlog, refuses a row that
  covers one, and names, per theme, what it picks up, what changed since the split and what is no longer to build.
  The report lists them under "For the split branches", naming the branch, and the result carries them as
  `splitOff`.

Once a theme's branch has merged, the session closes its pointer with `tim backlog split <workarea> --close <id>
--write`. A closed theme takes no new work:

- The drafters and the combiner are told about it apart, under "THEMES CLOSED". A new or changed requirement in its
  touches gets a row in the main backlog, in a theme in `themes`, which may touch its code. Nothing is added to its
  `pickUp`.
- The compare after consolidate names a closed pointer changed in any field, `pickUp` included.
- `tim distil areas --area` and `tim distil coverage` count a requirement it holds as covered only while its
  fingerprint is unchanged. One that changed is `released`, back in `toBuild`, and needs a main-backlog row.
- The report never lists a closed theme under "For the split branches".

### What it returns

```js
{
  workarea, stopped,     // stopped: null, or { reason, detail }
  sources,               // every source: outcome (verified, unchanged, failed, not-run), its counts, extractParts, and failedAt (characterise, extract or verify) when it failed
  failed,                // the ids of the sources that failed
  requirements, conflicts, questions,   // from tim distil coverage; each question that survived the challenge, with its default
  blocked,               // every requirement with blockedBy: { id, blockedBy }
  challenge,             // { challenged, settled, blocked, survived }: conflict ids
  areas,                 // the area plan: { id, title, claims }
  sourceUsage,           // per source: { id, claims, cited }
  backlog,               // { path, total, byStatus, covered, coveredBySplitOff, themes }
  splitOff,              // per theme split off early: { theme, branch, workarea, backlog, closed, requirements, pickUp, changed, noLongerToBuild, nowInPlace, released, fingerprintsNow }
  combineReview,         // { ran, candidates, rowsBefore, rowsAfter, merged, keptApart, decisions }: rows still to build before and after the review
  decisions,             // the area plan's, every reconciler's and the challenge's, every drafter's and the combiner's, and the combine review's (decisions.combine)
  goalConflicts,         // rulings that contradict sources.json's goal: the main session corrects the goal
  report, reportPath,    // the report text, and where the main session saves it
  reportIssues           // what the report step found wrong with its inputs, kept out of the report
}
```

`stopped.reason` is one of `status-failed`, `unknown-source`, `sources-unverified`,
`working-set-failed`, `areas-failed`, `reconcile-failed`, `challenge-failed`, `snapshot-failed`,
`consolidate-failed`, `combine-review-failed` or `report-failed`. Each carries whatever the run had worked out by then. What the main session
does for each is in [`../references/DISTIL.md`](../references/DISTIL.md#4-when-the-run-stops-early).

The script keeps the args contract every workflow keeps, and
`tim/src/backlog/workflow-contract.test.js` checks its config, its stages and its stops.

## `ticket-intake.js`

The intake of one fetched ticket. Launch it on a workarea that `tim backlog from-ticket` wrote.
One reader reads the ticket file and the code it touches, then writes `investigation.md`,
`intake.json` and `backlog.json` beside `sources.json`, and gives the ticket a readiness verdict by
the refinement check's own rules. It combines its rows before handing on: one row is the default,
and every further row says in its notes why it cannot join another. A different agent then tries to
refute every row, every split and every statement, finds what was missed and challenges every
question. The reader's method fixes once. `tim backlog check` holds the backlog to its record
before and after.

The method each agent follows lives in [`intake/briefs/`](intake/briefs/): `read.md` for the reader
and the fixer, `refute.md` for the refuting agent. The record's shape is
[`../references/intake.schema.json`](../references/intake.schema.json).

The agents have the same guard rails and model tiers as the distil workflow, held byte-identical in
both scripts by the contract test.

**The config.** Every key is required. A missing key stops the run before any agent starts, and the
first log line is the resolved configuration.

| Field | What it is |
|---|---|
| `workspace` | The workspace root as a tilde path, such as `~/git/defra/trade-imports-workspace`. A clone passes its own |
| `workarea` | The ticket's folder as a path under `workareas/`, holding `sources.json`, such as `shared/ticket-slug`. Never starts with `workareas/` |
| `tim` | The command agents run tim with, normally `tim`. A clone passes its own, such as `npm --prefix ~/<clone>/tim run --silent tim --` |
| `models` | `{}` for the default on every tier. `think` (default opus): the reader, the refuting agent and the fixer. `light` (default haiku): status and the checks; every list a light agent relays is checked against its own count, and a relay that disagrees is asked again once. `"inherit"` uses the session model |

```js
{
  workspace: '~/git/defra/trade-imports-workspace',
  workarea: 'shared/ticket-slug',
  tim: 'tim',
  models: {}
}
```

### The ticket intake stages

| Stage | Agents | What it does |
|---|---|---|
| Status | 1 light | Resolves the workspace root's absolute form, reads the sources with `tim distil status` and saves the backlog as it stands with `tim distil backlog-snapshot --save before`. No backlog yet is a first run; any other failure stops the run |
| Sources | none | The sources must hold exactly one `ticket` source, else the run stops. A source of any kind other than `ticket`, `repo` or `ruling` returns an escalation (another requirement source) with no rows and no further agent |
| Read | 1 think | Follows `read.md`: reads the ticket in full, any refinement verdict, the rulings and the code; writes the three files; runs `tim backlog combine-candidates` and `tim backlog check` until they pass. On a rerun it rewrites only rows still to build and keeps every id |
| Check | 1 light | Relays `tim backlog check` with the record's summary, `tim backlog combine-candidates`, on a rerun `tim distil backlog-snapshot --compare-to before`, and whether `investigation.md` exists. A relay whose list is shorter than its count is asked again once (`check again`), then the run stops. Problems here carry into Refute and Fix; they do not stop the run. A check that passes with an escalation in the record returns the escalation, with no rows, and runs no refute |
| Refute | 1 think | A different agent, following `refute.md`, gives a verdict on every row still to build, on every split (one per row, when more than one row is still to build), on every statement, and a challenge on every question; it lists anything missed. It writes nothing. A verdict missing for a listed id asks it again once (`refute again`), then the run stops |
| Fix | 1 think | Follows `read.md`'s fixing section: applies or answers every verdict that is not `holds` or `stands`, every missed item and every check problem, once. A verdict left unanswered stops the run. When every verdict is `holds` or `stands` and the check had no problem, no fix runs and the log says so |
| Check again | 1 light | The same relay (`check after fix`). A backlog still out of shape stops the run, naming every problem line. An escalation the fix recorded is returned as above |

### What the ticket intake returns

```js
{
  workarea, stopped,     // stopped: null, or { reason, detail }
  ticket,                // the Jira key
  readiness,             // READY, NEEDS WORK or SPIKE REQUIRED
  rowsToBuild,           // the ids of the rows to build; [] when it escalates
  questions,             // { id, question, default, holdsLaunch, cause }: cause is null unless holdsLaunch
  escalation,            // null, or { signals, reason }
  refute,                // { verdicts, satisfied, answers, fixRan }: verdict counts and the fixer's answers
  decisions,             // { read, fix }: the reader's and the fixer's
  files                  // { investigation, intake, backlog }: their absolute paths
}
```

`stopped.reason` is one of `status-failed`, `snapshot-failed`, `ticket-source`, `read-failed`,
`check-relay-mismatch`, `refute-incomplete`, `fix-failed`, `fix-incomplete` or `out-of-shape`. For each, the main session
reads the detail, fixes what it names and launches again: a rerun keeps every row id. An
escalation hands the ticket to DISTIL or to a person, with the reason. What the main session does after the
intake returns, from the questions to the merge, is in [`../references/TICKET.md`](../references/TICKET.md).

## The increment build loop

The workflow the `requirements-pipeline` skill's BUILD phase drives. Point the `Workflow`
tool at the file by `scriptPath` with an `args` object — see the worked example below.

**To run a backlog, follow the BUILD phase**
([`../references/BUILD.md`](../references/BUILD.md)). It builds the args once, launches this
loop by `scriptPath`, and reads the result — the loop derives its own next increment and
keeps going. This runs from the main session because **a subagent cannot invoke
`Workflow`**. That is why the former two-tier `batch-orchestrator/` prompts were removed:
their middle tier could never start the thing it existed to drive.

Every script here keeps the args contract every workflow script in the workspace keeps — see
[`.claude/workflows/README.md`](../../../workflows/README.md#the-args-contract) — and
`tim/src/backlog/workflow-contract.test.js` checks it here as well as there.

### `frontend-alignment.js`

Kept as a reference only, at
[`workareas/shared/frontend-alignment/frontend-alignment.reference.js`](../../../../workareas/shared/frontend-alignment/frontend-alignment.reference.js)
— not runnable, and deliberately outside every workflow folder so it does not trip the
workflow-contract test's `FALLBACK` check. It drove the design demonstration that brought
`trade-imports-ins-frontend` into shape against the two journey frontends, stage by stage;
its plan stage was lifted into `increment-build-loop.js` below.

### `increment-build-loop.js`

Builds increments from **any** `backlog.json` under `workareas/`, one at a time, with a
full quality pass per increment rather than a single implement-and-hope pass. It derives
its own next increment, so one invocation drains as much of the backlog as it can. The
programme is data: the loop knows nothing about which backlog it is running beyond the
config below.

The backlog is in the one shape defined by
[`../references/backlog.schema.json`](../references/backlog.schema.json), with the rules a
schema cannot check in [`../references/SHAPE.md`](../references/SHAPE.md): each row is a
requirement (what, why, acceptance) and a full-stack slice. The loop plans the how just in
time, against the live tree, into `<workarea>/plans/<id>.md`, and every later stage works
from that plan. Stages write back to the backlog only through `tim backlog set`.

**The config** — pass it as `args`, a JSON object, launching by `scriptPath`. Every key
below is required. A missing key stops the run before any agent starts, naming each
missing key. The first log line is the resolved configuration.

| Field | What it is |
|---|---|
| `workarea` | Path under `workareas/` holding `backlog.json` — e.g. `shared/plant-products-ched-pp`, `trace-requirements/ched-pp` |
| `branch` | Under `lifecycle: 'full'`, the base branch each increment's own branch is cut from and merged back into. Under `lifecycle: 'branch'`, the working branch itself, which already exists in every backlog repo; `main` and `master` are refused |
| `lifecycle` | `'full'` (ticket, own branch, PR, CI, merge, ticket done) or `'branch'` (build straight onto `branch`, raising no ticket and merging nothing). See [The branch lifecycle](#the-branch-lifecycle) |
| `scope` | Conventional-commit scope for the landing commit |
| `executor` | `claude` or `codex`, under either lifecycle — see below |
| `planOnly` | `true` writes each increment's plan and stops — no ticket, branch, baseline or build. `false` for a real run |
| `jiraProject` | Jira project key raised tickets land in. `null` under the branch lifecycle |
| `epic` | Parent epic every raised ticket hangs off. `null` under the branch lifecycle |
| `jiraInDevStatus` | The board's working status, set when the build starts. `null` under the branch lifecycle |
| `jiraDoneStatus` | The board's finished status, set after the merge with `tim jira transition <KEY> "<status>"`. `null` under the branch lifecycle |
| `jiraBoard` | Numeric id of the board raised tickets, and the run's own ticket, are moved onto — 13780 is EUDPA, the same as `jiraBoard` in `repos.json`. `null` under the branch lifecycle, where tim takes the board from `repos.json` |
| `ciFixAttempts` | How many times a red PR may be fixed and re-pushed before the run stops |
| `ciWatchMinutes` | How long one CI watch may block before it counts as RED |
| `requireApproval` | Whether *every* PR of an increment needs an approving review on GitHub before the merge stage may merge *any* of them. `null` under the branch lifecycle. A single repo can need approval on its own instead — see [The workspace repo as one of the repos](#the-workspace-repo-as-one-of-the-repos) |
| `approvalWaitMinutes` | How long the merge stage may wait for those approvals before it stops and leaves every PR open. `null` under the branch lifecycle |
| `repos` | The backlog envelope's `repos` map, whatever its keys, under either lifecycle: a workspace-relative `path` and a GitHub `github` slug per key, each key a lower-case word, and an optional `requireApproval: true` for a repo whose PR a person must approve. Under the full lifecycle the key `workspace` at path `.` is the workspace repo itself; under the branch lifecycle `workspace` is refused. Give it in full, copied from the envelope. The preflight stops the run before the first increment when a key, path, slug or `requireApproval` differs from the envelope's |
| `models` | Required. Pass `{}` for the recommended default on every tier (it does not inherit the session model). Three tiers, each optional. `think` (default opus) plans and judges: plan, plan review, judge, the consistency reviewer, the one reviewer that reads a `fast` row's whole change, and a theme's engineering reviewers and judge — and a `fast` row's plan goes to `code` instead. `code` (default sonnet) writes and repairs code: implement, the per-group style and code reviewers (`rigour` decides which of them run), the finding verifiers, fix, the style re-review of the fix, the ladder, CI fix, the style review of a CI fix and the style fix it sends back, a theme's fixer and ladder, and the spec diff comment's writer and checker. `light` (default haiku) runs a command and reports what it said: everything else (start, the plan lint reader and its code text confirmer, the plan review recorder, branch, branch guard, merge start, baseline, land, the tree check, preserve, the run's stack lease take and give-back, PR, CI watch, merge, done, the spec diff reader and poster, and the Codex shell and relay). A tier left out takes its default; set it to `'inherit'` to use the session model instead. `heavy` is a deprecated alias that sets both `think` and `code` together, unless the programme also gives one of those its own value |
| `increments` | `null` to drain the backlog — the loop derives each id itself. Or a list of ids, built serially in the order given, as an explicit override |
| `stopAfter` | How many increments may **land** before the run stops: a positive integer, or `'all'`. It counts landings, not attempts |
| `e2e` | Where a row's end-to-end proof comes from. `'local'` runs the gate's e2e phase against the workspace stack, scoped to the suites and tags the built services' pull requests run. `'targeted'` keeps that rung and the lease but runs only the spec files the row itself changed (`--base HEAD`, so uncommitted work included, since the ladder runs before the land stage), and under the **branch lifecycle** replaces the baseline's rungs with a read of every check on each repo's open pull request; a repo the row never touched plans no e2e rung at all. `'ci'` runs no local e2e, takes no stack lease and builds no images: the baseline reads each repo's open pull request with `gh pr checks` instead. Every value still stops the run at `ci-red`. Settle it at the launch from what the machine can do — see [The workspace stack lease](#the-workspace-stack-lease) |
| `resumeFrom` | The earliest stage the **first** row of this run may enter at: `null` to take it from the row's own attempt record, or `build`, `implement`, `review` or `ladder`. A ceiling, not a command — a row whose preserved work is missing or red still drops back. Later rows take their own stage from the backlog — see [Resuming a row part-way through](#resuming-a-row-part-way-through) |
| `rigour` | How much of the pipeline every row of this run gets. `'full'`: a `think`-tier plan, reviewed in full once, and revised whenever that review sends it back, with a second pass that re-checks only its findings; a style reviewer for every (repo, language) group but a documentation one, and a code reviewer for every group; a consistency reviewer; a verifier per group of findings. `'standard'`: the same, with that second pass run only when a finding is structural, or when the review sends the plan back naming nothing — and no style reviewer on the row: on a theme branch, one style reviewer per repo reads the theme's whole change once its last row lands, and off one the row keeps its style reviewers. `'fast'`: a `code`-tier plan with no review, one `think`-tier code reviewer across the whole change, no consistency reviewer, and no verifier — the judge does the verifier's work on each finding before it rules. A row's own `rigour` wins for that row. The plan lint, the gate, the ladder, the style re-review of the fixer's hunks, the style review of a CI fixer's commits and a theme's engineering review, where the lifecycle runs one, all run at every preset — see [The rigour dial](#the-rigour-dial) |
| `workspace` | The root of the workspace clone the run builds in, as a tilde path. The launch passes it, so a run builds in the clone that launched it. With `null`, the first stage resolves the root from the session folder, then from `CLAUDE_PROJECT_DIR`, then from a fixed list of paths as a last resort. Every Bash command the run gives an agent, and the Codex executor's `-C`, use it |

A preflight `jq` against the resolved `backlog.json` runs before anything else: a workarea
with no readable backlog throws, naming the path it tried, rather than proceeding against
nothing. The same preflight reads the envelope's `repos`, and the script throws when the args
name a repo the envelope does not, the envelope names one the args do not, or a key sits at
another path or slug. It runs for `planOnly` too, so a dry run proves the args before the
planner starts. A backlog whose envelope has no `repos` is logged and let through; its gate
goes red at the baseline instead. Under the branch lifecycle the preflight also reads each
configured repo's branch and whether `branch` has an open pull request there. It stops the run
when a repo a `todo` row works in is off the branch or has no open pull request. A repo that
only `done` rows built may be on `branch`, or on `main` with no open pull request: see
[which repos must be on the branch](../references/BUILD.md#which-repos-must-be-on-the-branch).

### Merge order

The script sorts an increment's PRs before the merge stage sees them, because the order the PR
stage raised them in is an accident:

- **Keys exactly `frontend`, `backend` and `tests`:** backend, then tests, then frontend,
  whatever the row lists — the rule every programme built before other keys existed.
- **Any other keys:** the order of the row's `repos` list, which the backlog writes provider
  before consumer — a service before the frontend that calls it, a stub before the service that
  calls it, and a tests or performance-tests repo after every service it exercises. The ticket
  stage copies it as written; the planner returns its `repos` in the same order and says under
  `risks` where the row's order puts a consumer first. A PR in a repo the row does not name
  merges last.
- **The workspace repo** merges after every other PR, wherever the row lists it, even after a
  CI fixer's PR in a repo the row does not name. It is never deployed and nothing on the base
  branch consumes it, but the next increment runs on it, so the factory changes only once
  everything built alongside it has merged, and a stop part-way leaves it as it was.

`frontend-change` is routed by what a repo is, not by its key: the planner and implementor are
sent to it only for a configured repo at `repos/trade-imports-animals-frontend` or
`repos/trade-imports-plants-frontend`, and a programme with neither never hears of it. Each
repo's sets are listed with the spec namespace each writes — `sets/live-animals` → `live-animals/`
and `sets/germinal-products` → `germinal-products/` in the animals repo, `sets/high-risk-plants`
→ `plants/` in the plants repo — and the planner names the set from the path the change lives
under, because two sets share the animals repo. Nothing else in the loop keys on a set or a
prefix.

### What drains the backlog, and what stops it

Under the full lifecycle each increment starts with one `tim build start` call (see
[The start stage](#the-start-stage)), which with `increments: null` derives the next
buildable increment itself. Under the branch lifecycle a one-command agent runs
`tim backlog next <workarea> --json` instead. Either way the loop builds the id that comes
back and goes round again after each landing, so one launch builds many increments and the
run outlives the session that started it. Resuming is launching it again with the same
args: `backlog.json` carries the status, ticket, branch, PRs and the last failed attempt, and
the row picks up at the stage that attempt reached — see
[Resuming a row part-way through](#resuming-a-row-part-way-through).

The run returns `{increments, specChecks, reviewChecks, signedOffChecks, refutedFindings, notOurs, ticketClaim, stopped}`, where
`specChecks` holds one entry per theme spec check it ran (see [The Behaviour Spec](#the-behaviour-spec)),
`reviewChecks` the checks left for whoever reviews a finished theme, `signedOffChecks` one entry per theme-end
signed-off check (branch lifecycle), `refutedFindings` every finding verification refuted (see
[Findings by kind](#findings-by-kind)), `notOurs` every row that landed with a check the base branch fails the same
way (branch lifecycle only — a full-lifecycle row merges, so there its watcher sets `blocked` and the run stops),
`ticketClaim` what [claiming the run's ticket](#claiming-the-runs-ticket)
did, and `stopped` is `{reason, detail}`. It stops:

- at **`count-reached`**, when `stopAfter` increments have landed — the ordinary ending;
- at **`no-buildable`**, when `tim backlog next` names nothing, or an explicit list is
  built out;
- at **`agent-budget`**, before starting an increment that would take the run past the
  `Workflow` tool's cap of 1000 agents. An increment is up to 76 agents on Claude and 84 on
  Codex with `ciFixAttempts: 3`, and 8 more for each attempt beyond three, so a run fits
  roughly 13 or 11 of them. That worst case includes the signed-off merge gate, and the ticket
  and hold agents a change to a signed-off scenario adds. A row held for a signed-off ruling
  counts towards the cap as a landed one does. Under the branch lifecycle the run also keeps
  room for one theme's engineering review and its signed-off check (three times the number of
  repos, plus 11) and counts each one it runs. Nothing is wrong: launch again;
- at **`gate`** (full lifecycle only), when an increment carries a designed HALT-FOR-REVIEW
  gate. It lands first. A branch run carries on and returns the gate in `reviewChecks`;
- at **`spec-check-red`**, when a theme's last row has landed and `tim spec lint` or
  `tim spec gaps --none` is red under a prefix the theme touched. Only scenarios the theme's
  own row commits added, changed or re-proved count as gaps; older ones are listed as
  `preexisting`. The row has landed; the detail names the findings and the
  `catch-up and cover <set>` to run;
- at **`stack-held`**, when somebody else holds the workspace stack: before any increment,
  when the run cannot take its lease, or part-way through one, when a stage finds the stack
  is no longer the run's and the run cannot take its lease back (see [The workspace stack lease](#the-workspace-stack-lease)). A
  human rules on the holder;
- at **`stack-failed`**, before any increment, when the run cannot start the workspace stack;
- at **`land-leaked`**, when the land stage's workspace commit holds a file the workspace
  carried in, or run state under `workareas/` no stage reported changing. Nothing is pushed;
- at **`left-uncommitted`**, when a backlog repo still holds a tracked change after the land
  stage's commit, or after a CI fix's commit. A tree check reads each repo's state with
  `tim workspace repo-state` after the commit, and the loop stops the row rather than leave
  the next row's branch stage to refuse a dirty tree. Untracked files do not count. The
  detail names each file. Under the branch lifecycle the commit is already pushed. Commit
  each change on the branch or put it back, by hand, then run again. A tree check that reads
  no repo-state stops the row here too, as unproven;
- at **`workspace-not-on-base`**, after an increment that built in the workspace repo has
  landed, when the workspace will not go back onto the base branch;
- at **`pr-conflict`**, when a pull request conflicts with its base. GitHub runs no checks on
  it, so the CI watcher reads every PR's `mergeable` and `mergeStateStatus` before it watches
  any checks, and stops on CONFLICTING or DIRTY. The detail names the PR and says to merge the
  base into the branch, push, and run again;
- at **`sync-failed`** (branch lifecycle only), when the main sync could not bring
  `origin/main` into a repo — it was dirty, on another branch, its merge would not start, or a
  conflict it resolved left a red test. In the workspace only tracked changes count as dirty
  (`status --untracked-files=no`), since it always carries untracked logs. Nothing is built on a repo whose base is unknown;
- at **`restore-left-dirty`**, when the restore stage gave up on a resumed row after putting
  back patches, but a tree it reported is still dirty (in the workspace, tracked changes only), or it reported no
  repo-state at all. The row is not built from the top on that tree: the detail names each
  dirty path, and the preserved stash and patches are still the record of the work;
- at **any stage failure** — `baseline-red`, `implement-failed`, `ladder-red`, `ci-red`,
  `main-red` and the rest, each named in `../references/BUILD.md`;
- at **`theme-review-red`** (branch lifecycle only), when a theme's engineering review could
  not finish its fixes: the fixer died or its ladder went red. The fixes are saved as patches
  and the branch is left as the theme's last row left it (see
  [The CI fixer, the quality gate fixer and a whole theme are reviewed too](#the-ci-fixer-the-quality-gate-fixer-and-a-whole-theme-are-reviewed-too)).

**A failure stops the whole run.** The loop never moves on to another increment after one
goes wrong: `tim backlog next` selects on status, `dependsOn` and `externalDependsOn` alone
(the last a row in another workarea's backlog, such as another theme's), so a failed attempt
is still the next buildable increment, and carrying on would rebuild it or build on top of
it. The `not-landed` stop is the backstop for that — an id that comes back twice ends the
run.

`planOnly` needs an explicit `increments` list and refuses `null`. A plan does not change
what `tim backlog next` returns, so a `planOnly` drain would plan the same increment for
ever.

### Worked example — the plant-products/CHED-PP programme

```js
{
  workarea: 'shared/plant-products-ched-pp',
  branch: 'main',
  lifecycle: 'full',
  scope: 'plant-products',
  executor: 'claude',
  planOnly: false,
  jiraProject: 'EUDPA',
  epic: 'EUDPA-12345',
  jiraInDevStatus: 'In Dev',
  jiraDoneStatus: 'Done',
  jiraBoard: 13780,
  ciFixAttempts: 3,
  ciWatchMinutes: 30,
  requireApproval: false,
  approvalWaitMinutes: 20,
  repos: {
    frontend: { path: 'repos/trade-imports-animals-frontend', github: 'DEFRA/trade-imports-animals-frontend' },
    backend: { path: 'repos/trade-imports-animals-backend', github: 'DEFRA/trade-imports-animals-backend' },
    tests: { path: 'repos/trade-imports-ins-tests', github: 'DEFRA/trade-imports-ins-tests' }
  },
  models: {},
  increments: null,
  stopAfter: 'all',
  e2e: 'targeted',
  resumeFrom: null,
  rigour: 'standard',
  workspace: null
}
```

That resolves to `workareas/shared/plant-products-ched-pp/backlog.json` and lands commits
as `feat(plant-products): <increment title>`. Any other workarea works the same way, with its
envelope's own keys: the INS performance-testing backlog passes

```js
repos: {
  perftests: { path: 'repos/trade-imports-performance-tests', github: 'DEFRA/trade-imports-performance-tests' },
  stub: { path: 'repos/trade-imports-stub', github: 'DEFRA/trade-imports-stub' },
  idstub: { path: 'repos/trade-imports-defra-id-stub', github: 'DEFRA/trade-imports-defra-id-stub' },
  insfrontend: { path: 'repos/trade-imports-ins-frontend', github: 'DEFRA/trade-imports-ins-frontend' },
  animalsfrontend: { path: 'repos/trade-imports-animals-frontend', github: 'DEFRA/trade-imports-animals-frontend' },
  plantsfrontend: { path: 'repos/trade-imports-plants-frontend', github: 'DEFRA/trade-imports-plants-frontend' },
  referencedata: { path: 'repos/trade-imports-reference-data', github: 'DEFRA/trade-imports-reference-data' },
  gateway: { path: 'repos/trade-imports-dynamics-gateway', github: 'DEFRA/trade-imports-dynamics-gateway' }
}
```

and an increment that touches six of them gets a branch, a commit, a PR and a CI watch in each
of the six, merged in its row's order.

### The workspace repo as one of the repos

Under the full lifecycle a programme can change the workspace repo itself — tim, `gates.json`,
the stack scripts, docs — and the loop builds it like any other repo: ticket, branch, review,
gate, PR, CI and merge. Its `repos` entry is

```js
workspace: { path: '.', github: 'DEFRA/trade-imports-workspace' }
```

`workspace` is the only key allowed at `.`, and `.` the only path allowed for it. gates.json
knows the repo as `trade-imports-workspace`: its rungs run tim's format check, lint and unit
tests, and both E2E suites list it, because the workspace owns the stack they run against.

**`requireApproval` on a repo.** The skill never sets it on any entry, the workspace included (`references/BUILD.md`, "The workspace repo"). The loop still honours one it finds: a repo whose entry sets `requireApproval: true` needs an
approving review on its PR before the merge stage merges **any** PR of the increment. The merge
stage lists those PRs under NEEDS APPROVAL and runs the same whole-increment approval sweep as
the run-level gate, on them alone: still unapproved after `approvalWaitMinutes`, it stops at
`awaiting-approval` with every PR left open. A repo without it merges on green. The run-level
`requireApproval: true` still gates every PR. `tim build start` lists the repos that need
approval in its result.

**What never rides in a workspace commit.** The workspace is never clean: it carries the run's
backlog, plans and logs under `workareas/`, and often somebody's work in progress. `tim build
start` carries those files across the switch to the increment branch and writes every one of
them to `workareas/<workarea>/logs/<id>-carried.txt`. Its one JSON line stays small however
dirty the workspace is: `preexistingDirty` names the carried files outside `workareas/` (at most
50), and `preexistingDirtySummary` counts those and the ones under `workareas/` and gives the
file as `listedIn`. Hundreds of other programmes' files under `workareas/`, once listed in
full, ran that line past what the start agent can copy back, and the run stopped at
`derive-failed` with the ticket and branch already made. Every stage is told the carried files
are not the increment's, by name or by count and file, and so is everything under `workareas/`
the row does not name. The land stage stages and commits in the workspace by explicit path
only, with a pathspec on the commit so nothing somebody else staged goes in. Then a light agent
copies, word for word, what `git log --name-only --format= origin/<base>..HEAD` prints in the
workspace, and the script checks that list itself, never the land agent's account: a carried
file, or run state no stage reported changing, stops the run at `land-leaked` before anything
is pushed, and so does a list it cannot read. A committed path the start result could not name
— run state a stage did report changing, or, when more than 50 were carried outside
`workareas/`, any other path — is looked up in the carried-files list by a second light agent
(`grep -Fx`), and leaks if it is there; a lookup that fails stops at `land-leaked` too. A CI fixer is given the same rules for
the workspace whenever it may touch it, whether or not the increment builds there.

**Changing the factory mid-run.** While the workspace is on the increment branch, a change to
tim, `gates.json` or the stack scripts takes effect at once: every later tim call and gate run
in that increment uses the branch's copy, and the gate re-ups the stack when `docker/stack` or
`tim/src/stack` changed. A change to this loop script takes effect from the **next launch**
only, because a running loop never re-reads it. Stages are told never to edit the loop script
unless the row names it, and a planner says so under `risks` when it does.

**Back to the base branch.** Once the increment has merged and its ticket has been closed
(or failed to close), a light agent switches the workspace to the base branch and fast-forwards
it with `git pull --ff-only`, carrying its uncommitted files, so the next increment runs on the
merged factory. It never stashes, resets or commits. If it cannot, the run stops at
`workspace-not-on-base`. An increment that stops before it merges — `awaiting-approval`,
`ci-red`, `ladder-red` and the rest — leaves the workspace on the increment branch, because the
programme files travel with it, and `stopped.detail` says so and gives the command to put it back.

**An increment that leaves the workspace out.** The workspace stays where it is and no stage
treats its uncommitted files as changes. A plan that would write in it, `openspec/` included,
needs `workspace` among the row's repos: the planner refuses without it, and the land stage
refuses to commit a spec change rather than put it on the base branch with no review.

### The stages, per increment

| Stage | Agents | What it does |
|---|---|---|
| Start | 1 light | Full lifecycle only. Runs `tim build start` once and copies the JSON line it prints, which the script reads: derive, ticket and branch in one deterministic call. See [The start stage](#the-start-stage) |
| Main sync | 1 code | Branch lifecycle only, and before the baseline. Brings `origin/main` into every repo a `todo` row works in, the row's own and the workspace, so the row is built and proved against what main says today. A repo already holding main is left alone. A conflict is resolved here rather than handed on — both sides kept where both are true, main's where it carries an owner or an expiry, the branch's behaviour kept where main only rewrote how it is said — then the repo's own checks are run before the merge is committed. Every resolution is logged with what it took and why, so a reviewer reads that instead of the diff. Then it pushes the workspace branch whenever the workspace holds commits GitHub lacks, main already in or not, because CI builds every pull request's stack from that branch on GitHub. Stops the row at `sync-failed` rather than building on a repo whose base is unknown, or with a workspace GitHub does not hold. Drift found here costs one merge; the same drift found at the pull request costs the whole increment |
| Baseline | 1 | Refuses a dirty tree, then runs `tim build gate --phase all` once — unit, FIT and E2E side by side — into `logs/<id>-baseline/` and reports each rung as tim printed it. Every gate call passes `--detach`, so the gate runs in its own process, outside the Bash tool's 600-second call and its 30-minute limit on background commands, and writes its result to `--result`. The stage waits on it with `tim build gate-wait` in slices. A gate whose process stopped without a result comes back as `DIED_WITHOUT_RESULT` at once and is red (the ladder and the builders' own checks do the same). A branch-lifecycle row that owes only some phases runs those one at a time and stops at the first red. Baseline green is gate green, so any later red is unambiguously ours |
| Plan | 2–6 | Reads the row, the live tree, the mechanism each new piece goes through, the repo's docs and the standards `tim backlog standards` resolves for the files, and follows a repo's recipe (`frontend-change` for a frontend journey change). Writes `plans/<id>.md`: decisions, homes and owners, never code text. A light reader greps the plan for code text after each plan, and a light confirmer reads any line it flags. See [The plan contract](#the-plan-contract) and [Plan checks](#plan-checks) |
| Plan review | 1–6 | A think-tier reviewer checks the plan against the repo's docs and recipes, the layer rules, the house rules and the sibling code, before any code exists, and marks each finding structural or detail. It can send the plan back once; the revised plan is linted, its flagged lines confirmed, and reviewed again. A structural finding still open then stops the increment at `plan-refused`. Detail findings still open are written into the plan by a light agent and built as required work. See [The plan contract](#the-plan-contract) |
| Implement | 1 | Builds the change the plan decides, across every repo the slice needs, and keeps the Behaviour Spec current (see [The Behaviour Spec](#the-behaviour-spec)). Owns names and code shape. Stages, never commits. Checks itself with `tim build gate --phase unit` and `--phase fit` (Codex: unit only); uses the workspace stack as the run's lease left it, and never starts or stops it. A row whose work looks larger than one run is never stopped on that judgement alone: it builds in the plan's order (sections 1 to 3, each step with its tests from section 4), step by step, keeping the tree loading, until its own context or turn budget is near its end, then stops `ok:false` with the work staged and the steps done and the next step named. The preserve stage saves that work and the next attempt resumes at implement from the next step, without assessing the whole row again. Stopping with nothing written because the row looks big is not allowed; a split is a person's or the orchestrator's call, which the implementor may suggest after building as far as it got |
| Review | 2g+1 at most (Claude) | Codex runs `g + 1` reviews at the same granularity — see Executors. Under Claude: one style reviewer and one code reviewer **per (repo, language) group** of changed files — `g` groups, typically 2–6 — plus a consistency reviewer across the whole change, which also judges the spec write and any `Spec sync: none` reason. Docs (`.md`, `.json`, `.yaml`) get a code reviewer but no style reviewer. A group over 12 files splits into near-equal parts. See [What the reviewers look for](#what-the-reviewers-look-for) |
| Verify findings | 1 per group with findings | Grouped the same way. Each finding is tested by the default its category sets: a functional finding must survive an agent trying to refute it, and a code-quality finding stands unless the agent quotes code that shows it is factually wrong. See [Findings by kind](#findings-by-kind) |
| Judge | 1 | Replaces the skills' interactive `WALKER`. Rules each surviving finding fix-now / defer / reject **without asking a human**. Every code-quality finding is fix-now, in each twin |
| Fix | 1–3 (Claude) | Applies only what the judge ruled fix-now, after recording each repo's staged tree. Checks itself with the gate's unit and FIT phases, like the implementor. A style re-reviewer then reads only the fixer's hunks for code quality, and sends any new finding back to a second fix once |
| Ladder | 1 | Runs `tim build gate --phase all` once into `logs/<id>-ladder/` (a row that owes only some phases: each of those, every one even after a red), then the plan's sections 5 and 6 checks, then validates the spec write again. Given the implementor's and fixer's notes and every baseline rung with its log. On a Mac the whole stage runs under `tim build awake logs/<id>-ladder/awake.json`, released as its last step, so the plan's own checks and probes are held awake as the gate already holds its rungs: a Mac that sleeps mid-ladder freezes the stack and its tests and turns the ladder red |
| Land | 3–5, plus up to 4 a quality gate fix attempt | A branch guard first: every repo must be on the run's branch, and one on another branch at the same commit is moved back. Then stages every tracked change and untracked file the increment made, commits on green and records the commit; when the increment builds the workspace repo, a light agent reads back what its commit holds, and a second looks up any path the start stage could not name. A light tree check then reads each backlog repo's state with `tim workspace repo-state`, and a tracked change left behind stops the row at `left-uncommitted`. Under the branch lifecycle it pushes too, and says why a push did not go: a refusal from the workspace's pre-push quality gate goes to a quality gate fixer, a non-fast-forward rejection does not — see [The CI fixer, the quality gate fixer and a whole theme are reviewed too](#the-ci-fixer-the-quality-gate-fixer-and-a-whole-theme-are-reviewed-too). The increment is not done until its PRs are merged, so the merge stage is what marks it. A red ladder, a failed land, a repo that cannot be moved back, or any other stop after implement goes through the same preserve step — a pushed wip commit — so the tree is left clean and the attempt recoverable |
| CI fix review | 0–3 per CI fix | A style reviewer reads each commit the CI fixer pushed, for code quality, and sends any finding to one style fix before the watcher looks again. When the fix round committed, a light tree check then reads the backlog repos, and a tracked change left behind stops the row at `left-uncommitted`. See [The CI fixer, the quality gate fixer and a whole theme are reviewed too](#the-ci-fixer-the-quality-gate-fixer-and-a-whole-theme-are-reviewed-too) |
| Signed off | 1, plus 2 when it finds a change | Full lifecycle only: the merge gate, once CI is green and just before the merge. A light agent reads whether the row's `prs` carry `"signedOffHold": true`. A held row whose pull requests are all out of draft merges without a check, because a person approved it; one with a draft left is blocked again and nothing is rebuilt. Otherwise it fetches `origin/<branch>`, checks each of the row's repos is on the row's branch, and runs `tim spec diff --signed-off` with `--repo` for each and `--base origin/<branch>`, adding `--range origin/<branch>...HEAD` when the row builds the workspace. Nothing found: the row merges. A change: a light agent raises the ticket `result.ticketDraft` drafts (the draft stays in `logs/<id>-signed-off-ticket/` if Jira refuses), and a light agent makes each pull request a draft, comments on it, blocks the row with an open question and marks each `prs` entry held. An error holds the row the same way, naming the error, with no ticket. Nothing merges and the loop builds the next row; nothing about the hold stops the run. See [the signed-off check](../references/BUILD.md#the-signed-off-check) |
| Spec diff comment | 1–3, after the ticket closes | Full lifecycle only. A writer runs `tim spec diff` on the row's workspace merge commit and writes a Jira comment to `tickets/<id>-spec-diff.txt`: the scenarios added, changed and removed on `main`, one line on their coverage, and a link to every merged PR, in plain words with no backlog ids. A checker compares it with the diff and fixes it; a light agent posts it with `tim jira comment`, dry run then `--confirm`. The result carries `specDiffComment`. A failure at any step is recorded there and never stops the run |
| Theme spec check | 1–3 light, after the gate check | Reads the landed row's theme. Once no row of it is `todo`, checks the spec under every prefix the theme touched, failing only on scenarios the theme's own commits added or re-proved. See [The Behaviour Spec](#the-behaviour-spec) |
| Theme engineering review | up to three times the repos, plus 9 | Branch lifecycle only, once a theme's last row lands. One reviewer per repo reads `git diff origin/main...HEAD` for patterns and tests; its findings go through the same verify, judge, fix, re-review and ladder, then land on the branch and CI is watched. See [The CI fixer, the quality gate fixer and a whole theme are reviewed too](#the-ci-fixer-the-quality-gate-fixer-and-a-whole-theme-are-reviewed-too) |
| Theme signed-off check | 1, plus 1 when it finds a change | Branch lifecycle only, straight after the theme's engineering review, even one that stopped the run. Runs `tim spec diff --signed-off --range origin/main...HEAD` with `--repo` for every repo and `--base origin/main`. A change: a light agent makes every open pull request on the branch a draft, the workspace one included, comments on each, and writes the ticket draft to `logs/theme-<theme>-signed-off-ticket/`. No Jira call. A change or an error is recorded in `signedOffChecks` and never stops the run. See [the signed-off check](../references/BUILD.md#the-signed-off-check) |

**The gate owns the repos' own rungs.** `tim build gate` runs the
rungs `references/gates.json` lists for each backlog repo — format check, lint, typecheck,
unit, `mvn verify`, the duplication check on changed test files (`tim build duplication`), the new-code coverage check
(`tim build coverage`), FIT on the first free port from its planned one,
and the tests repo's local-stack E2E. A red duplication rung is repaired by moving the copied set-up into the shared
test helper and deleting the copies. A copy at the same path under two different `sets/<set>/` folders never turns it
red: the set rule keeps a full copy of every page and its tests in each set. The coverage rung runs straight after the rung that writes the report it reads —
`npm test` or `mvn verify` — and measures what a SonarCloud `new_coverage` condition measures: every line and condition
the branch added that the repo's own report knows about, under the project's own `sonar.sources`, `sonar.exclusions` and
`sonar.coverage.exclusions`, against a floor of 90%. It is the quality gate's coverage half, read locally before the
push instead of after it, so a row that leaves its own new code untested goes red in the ladder rather than at the
gate. A red one is repaired by testing the behaviour those lines carry, never by a test written to raise the number,
and never by an exclusion. It runs in every repo whose suite writes a report; a repo with no report does not carry the
rung, named in `gates.test.js` so none is missing silently. Every
gate command passes the run's holder with `--holder`, so its E2E phase reuses the stack the
run already holds, rebuilding only what changed, and refuses a stack anybody else holds. No
agent picks those scripts. The ladder
compares every red rung with the baseline rung of the same repo and name: every one was green
at baseline, so a red one is this increment's to repair or diagnose. After a repair it re-runs
the red phase, and the unit phase too, then the plan's checks.

### The house rules

**Every stage that plans, writes or judges code is given the house rules inline.** That is the planner, the
plan reviewer, the implementor, the style, code and consistency reviewers, the adversarial verifier, the judge, the fixer, the
ladder (which repairs code), both CI fixers, the style review of a CI fix and its style fix, and every stage of a
theme's engineering review, under Claude and under Codex. The loop holds the block between the
`house-rules` markers of [`.claude/rules/code-quality.md`](../../../rules/code-quality.md) as `HOUSE_RULES`, and
every prompt also points at that file and says to read it in full. A test in
`tim/src/backlog/workflow-contract.test.js` fails when the loop's copy and the file differ, so edit the file and
copy the block across in the same change. The Codex briefs `implement.md`, `review.md` and `fix.md` read the same
file in full.

The rules say a breach is a defect to fix in the same change, so the verifier is told a breach is never taste and
never out of scope, and the judge that one is never rejected as taste.

### Findings by kind

Every reviewer gives each finding one category from a fixed list, and the category decides how the finding is
verified and judged.

| Kind | Categories | Verifier's default | Judge |
|---|---|---|---|
| Functional | `correctness`, `security`, `error-handling`, `coverage-gap` | Refuted, unless the evidence is clear | Fix-now, defer or reject, with the bias toward a small increment |
| Code quality | `naming`, `comments`, `structure`, `duplication`, `logging`, `test-readability`, `history` | Real. Refuted only by quoting code that shows the finding is factually wrong; a refutation with no quote is ignored | Fix-now. The fix is delete, rename or extract, never reword |
| Design | `design` | Real when the design source sets the copy, layout or component and the guide rule says otherwise | Defer, as an open question starting "For the designer:". Never fixed in code |

"Taste", "pre-existing", "out of the increment's scope", "a comparable file does it" and "feature folders are
independent" never refute or reject a code-quality finding, and a tool call that failed is not evidence.

**Twins.** A code-quality fix reaches every twin of the file: the animals, plants and INS frontends, and the animals
and plants backends. A twin in one of the increment's repos is fixed in the same fix. A twin anywhere else becomes an
open question on the row, naming its file and the change.

**Nothing refuted is lost.** Each refuted finding is logged with its reason and returned in the run's
`refutedFindings` (`{ id, file, line, category, severity, what, reason, quote }`). When a theme's last row lands, the
findings refuted across the rows this run built go into `reviewChecks` as one check, for whoever reviews the theme.

**The fix is reviewed too.** Before its first edit the fixer runs `git write-tree` in each repo it edits and reports
the hashes as `treesBeforeFix`. A style re-reviewer then reads `git diff-index --cached -p <tree>`, which is the
fixer's hunks alone, for code-quality defects. Any it finds go back to a second fix once, then the ladder runs. The
re-review stays on Claude under either executor; the second fix runs on the run's executor.

**Every edit is staged.** The fixers and the ladder's repairs stage each file they change, by explicit path, after
their last edit to it, and a repair that runs a repo's `format` script counts as an edit. An edit made after a file's
`git add`, with `sed` or any other tool, is unstaged until the file is added again. The land stage stages every
tracked change too, so an edit a stage left unstaged still reaches the commit, and a tree check after the commit
stops the row at `left-uncommitted` if any tracked change is left.

Where the plan lists no standards for a file, the implementor runs `tim backlog standards` for it and reads every
file it names in full.

**Probes and docs.** Beside its `Spec sync:` line, the implementor reports a `Probes:` line (how many coverage links
it wrote "full" and saw fail then pass, or `none — <reason>`) and a `Docs updated:` line (the docs, recipes, JSDoc,
comments and test names it corrected, or `none — searched <terms> in <dirs>`). `frontend-change` writes both in its
completion output. The consistency reviewer judges what they claim. The ladder fails a row where neither the
implementor nor the fixer reported one of them; a fixer reports its own only when its fix changed what they cover.

### What the reviewers look for

**The code reviewer** checks correctness, security, error handling, performance and tests, and also:

| Lens | What is a finding |
|---|---|
| Naming, predict then compare | Read the name, predict what it returns and what it changes, read the body. Any mismatch |
| Operability | A branch that changes an outcome with no log, or a log support cannot search by. "Support cannot tell what happened during an incident" is a full failure scenario |
| Duplication | A second copy of a rule or of test set-up, or a second mechanism beside one that exists |
| Test truth | A title that claims more than its assertions check, or a test that still passes with its production line removed |

**What the change makes false is in scope.** Every reviewer is told that a comment, doc comment or recipe line in a
changed file that the change makes false is a finding, whether or not the diff touches its line. Its fix is to delete it.

**The consistency reviewer reads beyond the diff.** It runs `tim backlog standards` for the changed files and reads
every `repoDocs` file it lists, which holds the repo's architecture docs and its `add-a-*` recipes. A rule the change
alters that a doc, recipe, JSDoc or test name outside the diff still states the old way is a finding. Its fix is to
update or delete that text. It also gets the implementor's notes and judges each claim in them against the code: a
departure from the plan with no sound reason, or something left alone that the change makes untrue, is a finding. The Codex group and consistency runs get the same lenses, and
[`codex/review.md`](codex/review.md) carries them too.

### The CI fixer, the quality gate fixer and a whole theme are reviewed too

**The CI fixer.** It works after every reviewer, so nobody else reads its lines. It gets the house rules and is
told to read the standards `tim backlog standards` lists for each file it edits, and the plan's own list. It reports
each commit it pushes. A style reviewer (code tier) reads those commits for code quality and treats a change that only
silences a check, such as an empty catch or a sleep in a test, as a finding. Any finding goes to one style fix, which
commits and pushes, before the watcher looks again. A CI fix that pushed no commit is not reviewed. This runs under
both lifecycles and both executors.

**The quality gate fixer.** This workspace runs a SonarCloud quality gate before every `git push`, so a gate failure
refuses the push before git runs rather than arriving as a check on the pull request, and the CI fixer above never
gets to see it. Under the branch lifecycle the land stage therefore says which kind of refusal it hit, and a
`quality-gate` one goes to a fixer of its own (code tier), up to `ciFixAttempts` times. The fixer reads the verdict
the way the CI fixer is told to — the blocked push ran the real scanner, so the analysis is on SonarCloud and
`tim sonar gate` names every failed condition — covers what `new_coverage` named from the repo's own coverage output,
fixes every other condition where the code is, and commits **without pushing**. Its commit gets the same style review
as a CI fix, whose style fix also commits without pushing. Then the push runs again, and the gate runs with it: that
is the fix's proof. The fixer is told never to buy the gate off — no exclusion, no lowered floor, no disabled rule, no
weakened test — and to refuse instead, which stops the row. A push git rejected as non-fast-forward is left alone: it
means somebody else pushed, and a person reconciles it. When every attempt is spent the row stops at `push-failed`
with its attempt recorded at the `ladder` stage, so a relaunch runs the ladder and pushes rather than resuming at the
pull request stage on a commit that never reached the branch.

**A theme's engineering review.** Under the branch lifecycle, once a theme's last row lands and its spec check has run,
the loop reviews the whole theme. One think-tier reviewer per repo reads `git diff origin/main...HEAD` for patterns
(one rule in two places, a second mechanism, the wrong layer, a recipe left behind, two names for one concept) and
tests (copied set-up, titles that claim too much, tests that cannot fail). Its findings go through the same verifier,
with the same defaults by kind, then the judge. The fix-now items go to a fixer, a style re-review of its hunks and one
second fix, a ladder over the phases the last row ran, a commit and push onto the branch, and a CI watch on the open
pull requests of the repos the fixes changed. It is a
safety net: each row is still reviewed in full as it is built.

- Each refuted finding is returned in `refutedFindings` and listed in a review check.
- The commit it lands is named in a review check, for whoever reviews the theme.
- A repo whose reviewer returned nothing is listed in a review check for a review by hand.
- A dead fixer or a red ladder saves the fixes as patches and stops the run at `theme-review-red`. A red CI watch
  stops it at `ci-red`, with nothing moved.
- It never touches `openspec/`.

Under the full lifecycle each row merges to `main` on its own, so there is no theme branch to diff and nowhere to land
a fix: the theme's engineering review does not run there. The run keeps room for one of these reviews in its agent
budget and counts each one it runs.

### The Behaviour Spec

**Every row keeps `openspec/` current, whatever its repos.** Before this, only a row routed through
`frontend-change` (an animals or plants frontend field, page, section, collection, obligation or flow change)
reached its Step 5, so a backend, INS, address-book or reference-data row, and a wording or layout row, left the
spec behind.

| Stage | What it does with the spec |
|---|---|
| Plan | Section 8 names the prefix by repo and set (`live-animals`, `germinal-products`, `plants`, `ins`, `admin`), each capability, requirement and scenario to change, any new AREA row and the coverage links — or `none — <reason>`. Returns `specPrefixes` |
| Implement | A row routed through `frontend-change` writes the spec by its Step 5. Every other row does the same work without the skill, reading `openspec/config.yaml` and `frontend-change/references/SPEC_SYNC.md`. Either way it validates with `tim spec lint --capability <prefix>`, leaves `openspec/` uncommitted, and reports one `Spec sync:` line naming each capability written and each one removed as `deleted: <path>`. A bullet or bold label is read too. A red validation means the row is not complete |
| Review | The consistency reviewer judges the write and any `none` reason against the plan's behaviour changes. Its findings on the spec are written `workspace:openspec/<path>` and verified against the workspace |
| Fix | A fix that changes behaviour updates the spec too, and reports its own line |
| Ladder | Red when neither the implementor nor the fixer reported a `Spec sync:` line; a fixer with none is normal. Otherwise it confirms each `deleted:` one is gone, then runs `tim spec lint --capability <prefix>` once per prefix the lines write under, which validates every capability under it |
| Land | Commits `openspec/` by the existing path-limited rule, with the same rollback: no second commit path |
| Signed off | Full lifecycle: after CI and before the merge, `tim spec diff --signed-off` checks the row's committed work for a change to a signed-off scenario, and a change holds the row for a person's ruling. Branch lifecycle: once at theme end, against `origin/main` |

The prompts say what the spec records, from `openspec/config.yaml`: observable behaviour only. A wording change is
spec'd where a title, Purpose, requirement or scenario states that wording; a content change when it changes what a
page shows or asks; a layout change when it changes page order, what a page offers or groups, or a caption. Pure
styling is not.

**A row owns every capability it writes, whole.** `openspec validate --strict` and `tim spec lint` judge the whole
capability, not the lines a row changed, and the baseline runs neither. So a failure already in a capability the row
writes, such as an over-long requirement left by an earlier catch-up, would otherwise be nobody's: each stage calls it
pre-existing and the ladder stops on it. The implement, fix and ladder prompts all say it is the row's to fix in
place, by `openspec/config.yaml`'s rules, keeping the behaviour the requirement states and never deleting or
weakening one to pass.

**Once a theme's last row lands, the run checks the spec.** After the gate check, a light agent reads the landed
row's theme (or a split backlog's own) as one short jq summary: how many rows are `todo`, which ones this run built,
and the repos of the rest. A line it cannot read is read once more; unread twice, the run stops at `spec-check-red`
with `theme unread`, since it cannot tell whether that was the theme's last row. When none is `todo`, a second light
agent runs, for every prefix the theme touched, `tim spec lint --capability <prefix>` and
`tim spec gaps --none --capability <prefix>`, each to a log under `logs/spec-check-<theme>-<prefix>-*.json`. The
script reads the counts. A lint finding, a scenario the theme is responsible for that no test proves, or a prefix a
row reported writing that does not exist stops the run at `spec-check-red`, naming the `catch-up and cover <set>` to
run. A third light agent runs `tim spec diff` over every theme row's `commit` shas, and only the scenarios those
commits added, changed or re-proved count as the theme's. An unproven scenario that predates the theme is listed in
the check's `preexisting`, and logged, without stopping. A diff the run cannot read counts every unproven scenario,
as before. Partly proven scenarios are recorded, not red: there are pre-existing ones. Every check lands in the result's `specChecks`, with `sources`
saying where each prefix came from. A row this run built gives only the prefixes its plan named (`planned`) and its
`Spec sync:` lines wrote (`written`). A theme row it did not build is known only by its repos, so it gives every
prefix those repos could reach (`repo reach`): `trade-imports-animals-frontend` reaches both `live-animals` and
`germinal-products`.

**Why not spec-catchup and spec-cover themselves.** Neither can run headless inside the loop as written. Both start
the workspace stack with `tim docker up`, which the run already holds under lease. Catch-up runs a FIT suite behind a
`PORT=` prefix the deny list refuses, and fans out to Task subagents. Both stop to ask a person to start Docker. Cover
commits in service repos on a branch named after the workspace's, with no pull request, outside the increment's own
branch and PR. So the loop runs the two deterministic checks those skills start from, and a red one hands the skills
to a person. Every row of the theme is built by then, so nothing re-runs the check: the stop is the record.

### The plan contract

**A plan records decisions, homes and owners. It never writes code text.** No names for new things, no comment
or doc comment text, no test titles or bodies, no log wording, no code bodies. The implementor writes those and
may rename anything the plan seems to name.

**Comments are the implementor's.** A plan says nothing about the comments or doc comments the code will carry: not
their words, not what they state, not that one exists, and not that new code has one as an exemplar does. The house
rules already say when a doc comment belongs. The only comments a plan names are existing ones, by file:line: one to
delete, and in section 12 one the change makes untrue, with the fact it must state now (never its wording). Bad: "Follow `test-support/page-server.js` for shape: one
CommonJS module exporting one function, with a doc comment stating its contract as that file's does." Good: the same
line ending at "exporting one function". The planner's brief carries this rule, and a replan sent back for a comment
line is told the line breaks it.

The planner turns every id in the row (`c-NNN`, `inc-NNN`, ruling
ids, ticket keys) into the behaviour it names, and keeps ids out of the sections the code is written from.

| Section | What it holds |
|---|---|
| 0. Decisions | Every choice the row left open, how it was settled, and the alternative rejected |
| 1. Moves | Files moved or deleted |
| 2. Edits | What must change in each file and why, as behaviour, homes and owners. An exemplar for its structure, never its comments |
| 3. New files | What each owns, why it is not part of an existing file, and the file whose structure to follow (its structure, never its comments) |
| 4. Tests | The behaviour each test proves, and the production line whose removal turns it red. Never a title or a body. A removal is proved by an exact positive assertion |
| 5, 6. Checks | One runnable check per acceptance criterion, then the checks beyond the gate. See [Plan checks](#plan-checks) |
| 7. Out of scope | What the implementor leaves alone, then the follow-ups: wider clean-up outside the row's footprint, one line each a backlog row could be written from |
| 8. Spec sync | See [The Behaviour Spec](#the-behaviour-spec) |
| 9. Homes | The existing mechanism each new constant, entry, argument, field or helper goes through, as file:line, quoting that code's stated design where the plan departs from it |
| 10. Rule owners | The one function that owns each display or business rule, in each twin |
| 11. Test support | The shared helper each new test's set-up extends |
| 12. Docs this makes untrue | The behaviour grep over docs, recipes, JSDoc and invariant test names, and what must change for each hit (a stale comment is deleted; never a comment's new wording), or "None (grep: …)" |
| 13. Operability | A log for every branch that changes an outcome, and what it must let support find. Never its wording |
| 14. Departures from written rules | The rule quoted, its path and the reason |
| 15. Reachability | Only what is reachable once the row lands, or the row that reaches it |
| 16. Standards | Every rules, bestPractice and repoDocs path `tim backlog standards` lists for the changed files |

The planner returns sections 12, 14 and 16 as `docsMadeUntrue`, `departures` and `standards`, and section 7's
follow-ups as `followUps`. The loop hands `standards` to the implementor and `docsMadeUntrue` and `departures` to
the consistency reviewer. It reports `followUps`, with any the plan reviewer adds, on the increment's result.

**The tidy-up is bounded.** A plan fixes every house-rule breach in the files it edits for the row's own behaviour,
and in the lines and functions the change touches anywhere else. It never widens the row's footprint for clean-up
alone: no new file, no new call site, no signature change across callers, no file edited only to clean it. A
structural decision the row needs, such as logging a rule at its one owner, may still change callers, and the plan
says why under Decisions. A caller touched only to follow that decision gets the touched lines and function fixed and
no more. Wider clean-up goes in section 7 as a follow-up for the backlog.

**The plan is linted for code text.** After each plan a light agent runs one `grep` over the plan file and copies
what it printed. The loop flags a line that adds, keeps, copies or rewords a comment or doc comment, dictates its
text, prescribes Arrange/Act/Assert comments or a test title, or quotes a log message. A comment on a pull request or
an issue is not a code comment, when that word ends its noun: "a comment on the issue date field" still is. And the text between two code spans is not a quote. Nor is a log line quoted in a relative clause on the file:line it cites, such as "`app/routes.js:66-76`, which warns \"…\"" or "`a.js:12`, which logs \"…\"": that reports what the code says today. "In `app/routes.js:66`, log \"…\"", "Change `a.js:12` so it warns \"…\"" and "`a.js:12` now warns \"…\"" still tell the implementor what to write. A line that deletes or
forbids is never flagged. A clause saying comments go ("every comment except the credit at :1 goes") deletes too, so
it is read past, but "where the comments go" places one and is not. An allowance to keep a doc comment that states
only its contract ("an export may keep a contract-only doc comment") writes no text either, so it is read past when
it ends its sentence: "states its contract and the callers it serves" or "states its contract: \"…\"" still dictates.
The rest of a line holding either is still checked. Nor is a line of section 7 or section 12 that reports code text already in the tree:
those two sections exist to name what the row leaves alone and the doc comments and test titles its change makes
untrue, so only a dictated form counts in them — text a line tells the implementor to write, a title it renames one
to, or a log message it quotes.

**A light agent confirms each flagged line.** The patterns above are a cheap first pass, and they flag lines that only
describe existing text, list comments to delete, restate a house rule or use the word in another sense. So when they
flag any line, one light agent (label `<id> plan lint confirm`, or `replan lint confirm` and `revise plan lint
confirm`) reads the plan file and is given each flagged line with its number, section heading and kind. It returns a
verdict per line: whether it dictates code text, with a one-line reason. A line dictates when it tells the
implementor to add, keep, copy or reword a comment or doc comment, with or without its words, says the new code
carries one, says what one should
say (a paraphrase counts), or gives a test title or a log message to write. Only a confirmed line counts, worded as the pattern flagged it. Each line it
clears is logged with its reason, so nothing is dropped silently. A line it gives no verdict for still counts, and a
confirmer that returns nothing leaves every flagged line counting. A plan with a line that still counts goes back to
the planner once, through the same replan as a denied check, with each line named; a replan that still writes code
text, or a plan the reader cannot read, stops at `plan-refused`.

**The plan is reviewed before any code exists.** The plan reviewer (think tier) reads each changed repo's `docs/`
and `src/server/app/docs/`, the recipes, the layer rules, the standards and the code each home and owner names. It
checks every section above, the bounded tidy-up, and that no decision breaks a house rule, a guide or a repo doc. It
reports every finding it finds and gives each a kind:

| Kind | What it covers | Still open on the revised plan |
|---|---|---|
| structural | A piece in the wrong layer or with the wrong owner; a second mechanism beside one that exists; a decision that contradicts a written rule with no departure stated; scope that falls short of the row's acceptance criteria or goes beyond them; a test strategy that cannot prove the criteria | Stops the increment at `plan-refused`, before the implementor starts |
| detail | A line-level gap the implementor can close without changing any decision, home or owner: a comment to delete, a local helper copy at a file:line, a doc or reference to update | Required work. A light agent writes it into the plan under "Plan review: must address", the implementor is given it to address, and the consistency reviewer reports any the change leaves open in a code-quality category, so it is fixed by default |

It sends the plan back once with every finding, each saying what must become true. **The plan is reviewed in full
once.** The revised plan is linted, then a second pass — the plan re-checker — takes only those findings and says
which are now closed and which are still open, keeping each one's kind. It looks for no new findings, and anything
it happens to notice goes to `followUps` instead; `approved` on that pass is exactly "findings is empty". The second
pass used to review the whole plan again, at the cost of the first: on EUDPA-693 the two together ran longer than
the implementor, and the second pass still returned unapproved while reporting every finding closed.

A finding with no kind counts as structural. A reviewer that returns nothing also stops the increment at
`plan-refused`. A house-rule breach outside the row's footprint is not a finding against the plan: the reviewer
lists it in `followUps`. Its approval narrows nothing later: every reviewer after it judges the code in full.

**The implementor follows decisions, not wording.** It follows the plan's decisions, homes and rule owners, owns
names and code shape, copies an exemplar's structure but never its comments or names, and may extend a shared test
helper. It never writes a local copy of a shared helper's body. It addresses every plan review finding under "Plan
review: must address" and says in its notes how, by number.

**The plan is not a defence.** The consistency reviewer, under either executor, treats a plan decision as a finding
when the code it produced cannot be explained from the code alone, or when it departs from a written repo rule.
A departure the plan does not list, a doc the change still leaves untrue, and a plan review finding the change does
not address are findings too.

### Plan checks

The ladder runs the plan's sections 5 and 6 checks under the workspace's
`.claude/settings.json`, so a check in a denied form cannot run and stops the
increment at `ladder-red` with nothing broken. ins-performance-testing inc-023
(`bash -n`, `bash <script>`, a `STUB_PROFILE=fast` prefix, `curl`) and inc-011
(`curl`) both stopped that way. The fix is in the planner, not the deny list
(ruled 6 October 2026):

- a check is a repo's own npm script, `mvn -f`, a `tim` command, a k6 run
  through the repo's npm script, or `git -C`, `jq`, `grep`, `ls` or `find` over files
- a check is never `curl`, `wget`, an `env` or `VAR=value` prefix, `bash <script>`,
  `bash -n`, `sh`, bare `node` or `node -e`, python or any other program the
  guard rails list as denied (the script's `DENIED_PROGRAMS`)
- a check that must read a live endpoint names the npm script or test that makes
  that read, or the plan adds a small one to its own work
- a FIT check runs `test:fit:ci -- <spec file>`, never `test:fit`: the leased stack
  already holds each frontend's default port, so `test:fit` cannot start its web
  server (design-release-2-1 arrival-and-transit inc-027)

The planner returns every check command in `checks[]`. The script sends a plan
that names a denied form back to the planner once, with the commands named, and
refuses a second one as `plan-refused`. The ladder and the consistency reviewer
report a denied check rather than rewriting it.

A plan check proves behaviour, never scope. The planner writes no "file X stays
untouched" checks: scope is a decision, and a later stage may depart from it.
When a plan check fails only because the implementor or fixer departed from the
plan for a stated reason (a review finding, a red rung), the ladder notes the
departure in its summary and counts the check as passed. A plan check never by
itself turns a green gate red (design-release-2-1 inc-204, where a fixer's
duplication fix touched three test files the plan had frozen).

### The start stage

Under the full lifecycle one light agent runs

```
tim build start <workarea> [--id <id>] [--last <id>] --base <branch> --jira-project <key> --epic <key> \
  --in-dev-status "<status>" --done-status "<status>" --board <id> --repos <the args' repo keys> \
  --workspace <root> --json
```

and copies the one JSON line it prints, word for word. The script reads it, so no agent
retells a failure: it replaced the separate derive, ticket and branch agents, whose
summaries had reported a config mismatch as "a Jira synchronisation issue". `--id` is the
listed id under an explicit `increments` list; draining passes none and tim derives the next
buildable row. `--last` is the id the previous attempt built: met again, tim stops before the
ticket and the loop stops at `not-landed`. In order, tim:

1. **derives** the increment;
2. **tickets** it: reuses the key on the row, or an open ticket under the epic with this
   increment's exact summary (one a create that timed out raised without the key being
   recorded), or raises a Task under the epic, its description
   templated in Jira wiki markup from the row's title, detail, acceptance criteria and sources,
   and records the key on the row at once so a retry never raises a second; moves a status
   other than `jiraInDevStatus` there by exact name (one already at `jiraDoneStatus` is left
   alone, with a warning the loop logs); and moves it onto `jiraBoard`, every time;
3. **branches** it: the row's branch, or `<type>/<KEY>-<slug>` recorded on the row, in each of
   the increment's repos (a row that names none takes every repo, in the args' order),
   checked out and fast-forwarded where it exists, tracked where only
   origin has it, or cut `--no-track` from a freshly fetched `origin/<base>`. A branch that
   exists locally with no commits of its own, pushed or not, is also fast-forwarded to
   `origin/<base>` when the base has moved on, so the increment never builds on a stale base;
   its entry in `branched` says `caughtUpToBase: true`. A branch with commits of its own is
   left as it is: never rebased, never merged into. The one exception is the workspace repo:
   its existing branch gets `origin/<base>` merged into it (never rebased, never forced), so
   every later stage runs the tim the base has, not an older one; its entry says
   `mergedBase`. A merge that conflicts is undone and stops the row as `branch-failed`,
   naming the files. A repo with uncommitted work stops it
   before any repo changes, except the workspace repo, whose uncommitted files travel across
   the switch and the fast-forward; one that either would overwrite stops it, naming the
   files. An upstream on another branch is removed.

It reports `resumeAt` from the row's `commit`, `prs` and `attempt`, never from the ticket's
status, and hands the whole `attempt` record on beside it — see
[Resuming a row part-way through](#resuming-a-row-part-way-through). The
script maps a failed step to the stop reasons it always had: `derive-failed`, `no-buildable`,
`ticket-failed` (also when tim does not report the ticket on the board) and `branch-failed`.
The workspace resolve and the preflight's envelope-against-args check stay in the script.

### Resuming a row part-way through

A row that stops before it lands leaves its work preserved and a record of how far it got, so
the next launch picks it up there rather than planning and implementing it again.

**Where a row picks up** is `resumeAt`, derived from what the backlog records and nothing else —
`resumePointFor` in `tim/src/build/start.js` under the full lifecycle, and the branch stage's own
reading of the row under the branch lifecycle:

| The row records | `resumeAt` | A relaunch re-runs |
|---|---|---|
| every `prs` entry merged | `done` | nothing |
| `prs` non-empty | `ci` | CI watch, merge, done |
| `commit` set | `pr` | PR, CI, merge, done |
| an `attempt` whose `stage` is `ladder` | `ladder` | ladder, land, and on |
| an `attempt` whose `stage` is `review` | `review` | review, verify, judge, fix, ladder, land, and on |
| an `attempt` whose `stage` is `implement` | `implement` | implement and everything after it |
| none of those | `build` | all of it, from the baseline |

**The `attempt` record** is written by the preserve stage through `tim backlog set --attempt`, and
cleared the moment the row records a `commit`. It holds the stage the attempt reached, the stop
reason that ended it, the time, whether `plans/<id>.md` had passed its lint and review, and where
the work is: a pushed `wip` commit under the full lifecycle, or patch files under `logs/` on the
branch lifecycle, whose branch is shared and may carry nothing from a failed attempt.

**`resumeAt` and the record come back together, and the loop refuses to act on one without the
other.** Every `resumeAt` of `implement`, `review` or `ladder` is read *from* the `attempt` object,
so a stage that reports one and not the other has contradicted itself. Both are `required` in the
branch stage's schema for that reason. When it happens anyway, the loop logs `resuming at <stage>
needs an attempt record, and none came back — building it from the top` and sets the row to
`build`, so the restore stage is never entered with nothing to restore. Before 27 November 2026
`attempt` was optional, and a haiku branch stage returned `resumeAt: 'ladder'` with no `attempt`
after reading one — its summary said "resuming at ladder stage per attempt record". The restore
stage then dereferenced null and threw, which ended the run with `status: failed` and no `stopped`
reason, so no stop condition and no preserve applied.

The stage comes from the phase the preserve ran in, so nothing has to be decided twice:
`Implement` records `implement`, `Review`, `Verify findings` and `Fix` all record `review`, and
`Land` records `ladder` — the ladder's own failure is preserved under `Land`, because `phase('Land')`
is called before the ladder's result is read. `planReviewed` is recorded separately from the stage,
because a plan can be reviewed and the implementor still die.

**A resumed row runs two extra stages before the pipeline.** The **restore stage** puts the work
back — checking the recorded commits are in each repo's history, or applying the patches — runs the
gate's unit and FIT phases on the result, and reports every file the work touches. The **plan
reader** reads `plans/<id>.md` back into the plan the later stages need, the "Plan review: must
address" findings included. Neither the planner nor the plan reviewers run again.

**A row that entered at `implement` carries on, never starts over.** Its implement prompt says it
resumes and names where the saved work is: the wip commits to read with `git show` in the full
lifecycle, where the tree is clean, or the patches the restore put back in the tree in the branch
lifecycle. The preserve stage copies the implementor's own "steps done and next step" sentence, word
for word, into the row's `ATTEMPT FAILED` note and the wip commit's body. The implementor reads both
and builds on from that next step, in the plan's order: sections 1 to 3 (moves, edits, new files),
each step with its tests from section 4. It does not assess the whole row again.
This is how a large row lands: an implementor that runs out of context or turns stops `ok:false`
with its work staged, the preserve stage saves it, and each attempt adds steps until the row is built.

**Three rules decide where the row actually enters**, because a recorded stage is a claim about
work on disk and the loop proves it first:

| The restore stage reports | The row enters at | Why |
|---|---|---|
| `restored: false` | `build` | the work is not here: another machine, a cleaned tree, a deleted patch |
| `restored: true`, `green: false` | `implement` | the work is here and red, and the implementor is the stage that repairs code — on a plan that still stands |
| `restored: true`, `green: true` | its recorded stage | the attempt stands |

**A conflict while putting the work back is drift, not a missing attempt.** The branch moved after
the work was saved, so the restore stage resolves the conflict by the main sync's own rules (one
shared text in the script), laying the saved work onto HEAD's version, stages the resolved path and
carries on to the restore gate. A patch git refuses is applied once more with `--3way` for the same
reason. Only a conflict those rules cannot settle is `restored: false`.

**A restore that gives up leaves clean trees.** Before it returns `restored: false` it proves the
preserved stash and patches are still there, then puts every tree it touched back to clean HEAD:
a repo whole, the workspace only at the paths the stash lists. It reports `tim workspace
repo-state` for the trees, and the loop stops the row at `restore-left-dirty` rather than starting
the main sync on a tree still dirty. Only a restore that puts back patches applies anything, so
only that one reports repo-state and is checked: a restore of committed work, or of an attempt
that saved nothing, changes no tree. The restore stage runs on the code tier, as the main sync
does, since it resolves conflicts the same way.

**What a resumed row gets in place of the stages it skipped.** The ladder is given the restore
gate as its comparison point rather than a baseline, and told plainly that it covers the cheap
phases only and that a phase without one is still the increment's to diagnose. The implementor's
result is substituted from the restore stage's file list, and its notes say the earlier
implementor's own notes are not available: they were a subagent's return value and were never
written to disk, and a reviewer handed `(none)` would read it as "nothing to flag".

**`resumeFrom`** overrides the record for the **first** row a run builds, and is a ceiling rather
than a command: the three rules can still drop the row further back. `build` is the useful value —
it ignores the record and rebuilds. It is refused for `pr`, `ci` and `done`, which come from a
recorded commit or pull request; a row that records one logs that the override is ignored and
resumes from what landed.

**The agent budget needs no adjustment.** A resumed row runs strictly fewer agents than a fresh
one — it trades the planner, the plan reviewers and the implementor for a restore and a plan read —
so `agentsPerIncrement()` stays a safe ceiling. Do not "correct" it downward.

### The rigour dial

`rigour` governs six things, and nothing else: which tier plans, how many plan reviews run,
whether style reviewers run, whether code review is split per (repo, language) group or runs once
across the whole change, whether a consistency reviewer runs, and whether findings are verified by
their own verifier or by the judge. `RIGOUR_RULES` is the whole of it:

| | `full` | `standard` | `fast` |
|---|---|---|---|
| `planTier` | `think` | `think` | `code` |
| `planReview` | a plan sent back is revised, then its findings re-checked | revised, and its findings re-checked only when one is structural or the review names none | none |
| `styleReviewers` | one per (repo, language) group but a documentation one | none on the row; one per repo across the theme's whole change | none on the row; one per repo across the theme's whole change |
| `reviewScope` | a `code`-tier reviewer per group | a `code`-tier reviewer per group | one `think`-tier reviewer across the whole change |
| `consistencyReview` | yes | yes | no |
| `verifyFindings` | a verifier per group of findings | a verifier per group of findings | the judge verifies them itself |

Three things it never governs, so that a lower rigour never lowers correctness:

- **the plan lint** — `fast` drops the plan review, not the check that the plan writes no code
  text and names no denied check; a plan still dirty after its one replan refuses the increment;
- **the gate** — at whatever phases the row owes through `gatePhases` and `e2e`, at the baseline
  and again at the ladder, which also runs the plan's own section 5 and 6 checks;
- **the theme engineering review** — under the branch lifecycle it runs once per theme over
  `git diff origin/main...HEAD` in every repo, and is the backstop for whatever a `fast` row's
  single reviewer missed. A rejection by a `fast` row's judge is recorded in `refutedFindings` as
  a verifier's refutation would be, so that review and the run's review checks re-read it at
  every preset. Its own ladder runs the phases the RUN can run, never the last row's: a theme
  whose last row owed no gate would otherwise be landed on a ladder that proved nothing, so a
  ladder reporting green with an empty `ran[]` stops the run as `theme-review-red`.

**Style review moves to the theme rather than disappearing.** The code reviewer does not catch
what the style reviewer catches, and the format and lint rungs catch neither. So at `standard`
and `fast` the style review runs once over the whole theme, not once per row. When a theme's last
row lands, one style reviewer per repo reads `git diff origin/main...HEAD` with
`code-style/references/STYLE_FILE_REVIEWER.md`. It runs beside the theme engineering reviewer, and
its findings go through the same verify, judge, fix, re-review, ladder and land. It runs whenever
the run's rigour has no row-level style reviewer or any row of the run was built without one. It
does not run when a style reviewer read every row. The two lifecycles that build no theme (`full`
and `trunk`) have no theme stage, so there `rulesOf` keeps the row's style reviewer at every
preset: the per-group one at `standard`, and one per group beside the single reviewer at `fast`.
The table above is the branch lifecycle.

**What moves at `fast` rather than disappearing.** The single reviewer takes the consistency
reviewer's cross-file lens, the plan's own decisions and the implementor's notes. It does not take
the spec sync or the `Probes:` and `Docs updated:` lines: the ladder judges what those claim,
because it reads the same notes at every preset and already runs the spec validate and lint.

A row sets its own with `tim backlog set <workarea> <id> --rigour <preset>`, and it reaches the
loop by the two paths every row field takes: `tim build start` under the full lifecycle, the
branch stage's `jq` under the branch lifecycle, where a reported `null` counts as absent. The
preflight refuses a preset the schema does not allow before the first increment starts. The run
log names the preset and what it runs, once for the run and once per increment, and a landed row
whose rigour was not the run's carries it in the result — whose `findings` then count
`{unverified, rejected}` in place of `{confirmed, refuted}`, because no verifier read them.

### Claiming the run's ticket

Once per run, after the stack lease and before the first row, one light agent (label `ticket
claim`) gives the run's ticket to the person running it and puts it on the board:

```
tim jira assign <key> me --confirm --workspace <root> --json
tim jira move-to-board <key> [--board <jiraBoard>] --confirm --workspace <root> --json
```

- **The ticket** is `epic` under the full lifecycle. Under the branch lifecycle it is the
  Jira key in `branch` (`feat/EUDPA-696-overview-and-review` gives `EUDPA-696`). A branch
  with no key, such as `feat/NO_JIRA-…`, claims nothing and logs why.
- **The board** is `jiraBoard` under the full lifecycle. The branch lifecycle passes no
  `--board`, so tim uses the workspace's board, `jiraBoard` in `repos.json`.
- **Both commands are idempotent.** A ticket already assigned to the runner, or already off
  the board's backlog, comes back `unchanged`.
- **A failure never stops the run.** It is logged as `COULD NOT CLAIM <key>` and carried in
  the result's `ticketClaim`: `{key, assign, moveToBoard, problems}`, where `assign` and
  `moveToBoard` are tim's `mode` (`assigned`, `moved` or `unchanged`) and `null` on failure.
  `ticketClaim` is `null` when no claim ran: a plan-only run, a run with no key, or one that
  stopped before any row.

Rows are claimed separately: `tim build start` moves each row's own ticket onto the board.

### The workspace stack lease

The workspace stack is one compose project per machine, and a run that needs it holds it for
its whole length under one lease. The holder is the run id, `ibl-<the time the workspace agent
read>`, so a resumed run keeps it.

**A run only takes the lease when it needs it**: when `e2e` is `'local'` or `'targeted'` **and**
some todo row still owes the gate's e2e phase, which the preflight works out from the backlog.
Three kinds of run therefore start no containers, build no images and give nothing back, logging
which reason applied: a `planOnly` run, an `e2e: 'ci'` run, and a local or targeted run whose
every row carries `gatePhases` without `e2e`. On such a run the baseline reads each repo's open
pull request with `gh pr checks` for its end-to-end evidence, and a pull request with no completed
run yet counts as awaited rather than red.

A `'targeted'` run still takes the lease, because it still runs an e2e rung — but a row that
changed no spec in a repo plans no rung for it, so a theme of such rows keeps the stack up for
nothing. That is the cost of holding one lease per run rather than per row, and it is why a row
that changes only `openspec/` is better given `gatePhases` without `e2e`.

Choose `e2e` at the launch from what the machine can actually do. Docker holding well under half
the machine's memory, or a missing `config/machine.json`, points at `'ci'`: the documents theme
took the unit rung red twice on 5000ms timeouts in files that pass in 2.85s alone, purely from a
20-container stack no row needed competing for 12 CPUs.

1. **At the start**, after the preflight and before the first increment, a light agent runs
   `tim docker lease acquire --holder "<run id>" --mode dev --for-workarea <workarea> --e2e <e2e> --next-row`,
   which starts the stack from local source for the domains the **next buildable row** puts in
   play, as `tim build stack-plan --next-row` reports them. Under `--e2e targeted` that leaves
   out the domains a repo reaches only through its service tags, because the gate runs the row's
   changed specs alone and those tagged specs run on the pull request. A backlog that needs every
   domain, or no stack, starts the whole stack. The agent passes no `--domain`: tim derives them,
   so no relay can garble the list. It passes `--result <logs>/lease-acquire-result.json --detach`,
   so the acquire runs in its own background process, and waits with `tim build gate-wait` on
   that file, up to 8 waits of about 9 minutes each. A cold start builds every service from local
   source and can run past the Bash tool's 10-minute limit; a foreground acquire stopped there
   at `stack-failed` with the stack still starting. On a Mac the acquire also stops the machine
   sleeping until it ends.
1b. **Each row's gate sizes the stack to its own specs.** `runE2e` reads the spec files its
   planned E2E rungs will run, maps each to the `tests/<domain>/` it sits in, and passes those
   domains to its acquire. A stack that already covers them is reused; one missing a domain is
   taken down and started again under the same lease, for that row. No specs (a whole-suite run)
   asks for nothing in particular; a spec in no known domain asks for every domain. This is what
   stops one row's needs — the Service Bus services, say — from being up for every other row.
   The **ladder's** gate alone also passes `--narrow-stack`, which starts a stack wider than its
   specs need again for those alone: the launch estimate reads the rows' repos, not their specs,
   so it over-reaches, and the ladder is the one gate that knows what it is about to run. One
   restart per row at most. A folder whose specs have different service needs makes every
   estimate crude whatever this does, and narrowing cannot recover it —
   `tests/admin-animals-dlq/` exists because the DLQ specs reach the dynamics
   gateway and the other admin specs do not. See
   BUILD.md on why both the split and the narrowing are needed.
2. **Every increment reuses it.** The stack stays up across every increment. Every gate
   command — baseline, implementor, fixer, ladder and the Codex unit phase — passes
   `--holder "<run id>"`, so the gate's E2E phase uses the stack the run holds and rebuilds
   only what changed. A plan check that needs the stack runs against it as it is. No stage
   takes or gives back a lease, or starts, stops or rebuilds the stack. A check that cannot
   reach it runs `tim docker lease status` once to see whether the lease is still the run's.
3. **At the end**, whatever stopped the run — a thrown error included — a light agent runs
   `tim docker lease release --holder "<run id>"`, which takes the stack down and clears the
   lease. If that fails, the run's `stopped.detail` says so and gives the command.

The lease taker and the releaser get their own stack rule in their guard rails: it names
their lease command as the one stack command they run. Every other stage's guard rails forbid
`tim docker lease acquire` and `release`. Given that general rule, a Haiku lease taker twice
returned without running anything and said Bash was not loaded (journey-foundation, 9 October
2026). So every agent prompt also says Bash is loaded, and never to report a command it has
not run.

`acquire` starts a stack that is down and records its container ids in the lease. It reuses a
stack the same holder leases only when that start finished and the containers are still the
ones it recorded; a start of its own that died part-way is taken down and started again, and
so is one that has lost a container since (an OOM kill, say), because a stack running fewer of
the ids it recorded is still its own. It
refuses a stack leased to anybody else, up with no lease at all (one somebody started by
hand), or restarted by hand under the lease (a container id the lease never started), naming
the holder, its mode and its branches, and never takes such a stack down. A stale lease is taken over under
a lock, so two processes never both start the stack. While a lease is held,
`tim docker up|dev|down|restart|bounce-backend` refuse unless given `--force`, which the loop
never passes.

The script rules on anybody else holding the stack:

- **At the start**, a refused acquire stops the run at `stack-held` before any increment,
  naming the holder, and gives nothing back. A start that fails stops it at `stack-failed`,
  and the end-of-run release clears whatever the failed start left.
- **Part-way through**, a stage whose gate reports `result.stack.held`, or whose lease check
  finds the lease gone or someone else's, returns `stackHeld` and runs nothing more that
  needs the stack. The script then reads the lease itself:
  - still the run's: it ignores the report, and the stage's other result stands;
  - gone, with nobody else holding it: it takes the run's lease again, which starts the
    stack when it is down, and runs that stage once more, once only. Only when that
    acquire is refused (a stack somebody started by hand, with no lease) does the run stop
    at `stack-held`;
  - someone else's: the run stops at `stack-held`, naming the holder, for a human ruling.
    It never takes a lease from anybody else.

  A stop after implement goes through the preserve step like any other.

**A gate leaves the lease as it found it.** A gate run under the run's holder that finds
the stack down while the run still holds the lease (a laptop that hibernated, say) starts
the stack again, runs its E2E rungs, and leaves the stack up, still leased to the run
(`result.stack.keptForHolder`). If the stack will not come up, the lease is still kept for
the run. Only a stack the gate started for a holder with no lease is stopped afterwards and
its lease cleared. Before this, a gate in that state stopped the stack and cleared the
run's lease, and the next stage stopped the run at `stack-held` "held by nobody" (run
`ibl-20261026T214851Z`, 27 October 2026).

**When Docker Desktop quits under a run**, the run brings it back. Every tim command that
reads the stack (`tim docker lease acquire|release|status`, and the gate through them) starts
Docker Desktop with `open -a Docker` when the daemon does not answer. It waits up to five
minutes for `docker info` (`TIM_DOCKER_START_WAIT_MS`), logs that it did so on stderr, then
carries on. Starting the stack (`tim docker up`) does the same first. A stage whose check
cannot reach the stack, and whose lease check finds the lease still the run's but the stack
down, returns `stackDown`. The script then takes the run's lease again, which starts the
stack under it, and runs that stage once more, once only. A Homebrew autoupdate is why: its
`brew upgrade --cask` quits Docker Desktop, then fails at `sudo` with no terminal and never
reopens it (overview and review, 11 October 2026). Sam's ruling: bring it back when it
happens.

**A run that dies leaves its lease behind.** The release runs on every way out of the
script, but not when the `Workflow` run itself is killed, the session ends or the machine
restarts mid-run. The stack is then still up, leased to the dead run, and the next run
stops at `stack-held` naming it. Check with `tim docker lease status`, then give it back
yourself:

```
tim docker lease release --holder "<run id>"
```

Plans may name a check that needs the stack, marked "needs the workspace stack"; under
`e2e: 'local'` the stage that runs it uses the run's stack, and the integration proof is
still the gate's E2E rung. Under `e2e: 'ci'` there is no stack at all: the ladder, the
consistency reviewer and a Codex implementor are each told to skip such a check, to name
which they skipped, and to carry on — a skipped check is never a failure and never ends
the ladder, and a stack that is down is neither `stack-held` nor `stack-down`. The
integration proof is then each repo's own pull request, whose E2E the CI stage watches.

The reviewers follow the personas the skills already ship —
`review/references/{FILE_REVIEWER,CONSISTENCY_REVIEWER,REVIEW_ITEM_FIXER}.md` and
`code-style/references/{STYLE_FILE_REVIEWER,STYLE_IMPLEMENTOR}.md` — so the loop and a
hand-run review apply the same standard.

### Executors

`executor: 'claude'` (the proven path) runs every stage as a Claude
subagent.

`executor: 'codex'` delegates the three token-heavy stages — **implement**, **review** and
**fix** — to Codex CLI, using the briefs in [`codex/`](codex/) and the output schemas in
[`codex/schemas/`](codex/schemas/). Baseline, plan, plan review, verify-findings, judge, the
style re-review of the fix, ladder, land, the CI fixer and the style review of its commits, and a theme's engineering
review stay on Claude in both modes. The fix stage reports through its own
schema, `fix.json`, which adds `treesBeforeFix`. Both executors build from the same plan file.

A workflow script has no shell of its own, so each codex stage is **two** agents: a shell
that writes the resolved prompt to `<workarea>/logs/<id>-<stage>.prompt.md`, runs one
`codex exec` against it and reports only **whether it ran**, and a relay that reads
`<id>-<stage>.lastmsg.txt` and re-emits it as the stage's result. Keeping them apart is what
makes "the run died" distinguishable from "Codex looked and found nothing". The briefs are
written with `<workspace>` / `<workarea>` / `<backlog>` / `<logs>` / `<skills>` /
`<branch>` / `<INCREMENT_ID>` / `<repos>` placeholders that the loop binds to real values in that prompt.
`<repos>` is every configured repo as `<key>=<absolute path>`, so the briefs name no repo of their
own and run under either lifecycle, whatever the keys. Under the branch lifecycle a Codex stage
is also told about a merge in progress and a row that changes no backlog repo, and `<gateUnit>`
is bound to `none` for a row whose `gatePhases` leave out unit.

Four things to know about codex mode:

- Codex has a **normal shell**, so each brief opens by telling it to ignore the Claude-only
  `GUARD RAILS` block (no `&&`, tilde-only paths, `node`/`npx` denied).
- **Review runs at the same granularity as Claude's.** One codex review per (repo, language)
  group, in parallel, applying that group's personas (style and code; code alone for docs),
  plus one codex consistency review across the whole change — `g + 1` codex runs, each with
  its own shell and relay. The brief takes the group's files as `<reviewFiles>` and its
  personas as `<personas>`. Findings merge and go through the same verify and judge path as
  Claude's. Codex's findings schema also carries a `confidence` per finding, which the relay
  folds into `why` because the Claude-side schema has no room for it.
- **Every repo stays on the run's branch.** Each brief says so, and a light branch guard runs
  after every codex stage and again before land. A repo on another branch at the same commit
  is moved back, carrying its staged work; anything else stops the run through the preserve
  step. Under the branch lifecycle the guard holds only the repos a `todo` row works in, plus
  the row's own, as the baseline does: any other repo stops it only when it is dirty off the
  branch. The guard and the land stage read each repo's branch and changes from
  `tim workspace repo-state --json`, never from `git status`, and the loop checks the guard's
  answer against the file the guard last read.
- **A stage that cannot run stops the loop.** If a review or fix run produces no result —
  non-zero exit, no last-message file, unparseable JSON, or a dead shell or relay agent — the
  loop preserves the attempt and stops rather than proceeding. A crashed reviewer must never
  read as approval.

Per increment, codex mode is at most `40 + 3g` agents against Claude's `32 + 3g`.

### The branch lifecycle

`lifecycle: 'branch'` builds a backlog straight onto one long-lived branch that already carries an open PR in
each repo a row still to build works in, raising no ticket and merging nothing. When to use it, what it never does and the stop reasons it adds are in
[`../references/BUILD.md`](../references/BUILD.md#branch-lifecycle). The stages differ from the full lifecycle
like this:

| Stage | Under `lifecycle: 'branch'` |
|---|---|
| Start | Does not run, and no row gets a ticket. The only Jira calls in the run are [claiming the run's ticket](#claiming-the-runs-ticket), the one the branch name carries. A drain derives each id with `tim backlog next` in a one-command agent |
| Branch | Creates nothing. Asserts every repo a `todo` row works in, plus the row's own, is on `branch`, clean, not mid-merge and fast-forwarded to its origin (`fetch`, then `merge --ff-only`), and that the envelope names exactly the configured repos. Reads the row's `repos`, `merge`, `gatePhases` and `awaitCi`, which the script checks: a merge into a repo the row does not build stops the run as `row-invalid` |
| Baseline, Ladder | The main sync merges `origin/main` into the same repos and the workspace, and the baseline holds the same repos to `branch` and checks every configured repo is clean. Neither holds a repo only `done` rows built to a branch: the preflight already held it to `branch`, or to `main` with no open pull request. Their gate, like the restore's and the theme end's, runs on the same repos (plus the tests and performance-tests repos under `e2e: 'local'`), so a repo only `done` rows built runs no rung. Run only the row's `gatePhases` (all three when it has none; none for `[]`). A ladder without `e2e` does not fail for want of an end-to-end proof: that proof is another row's |
| Merge start | Runs only for a row with `merge`, between plan and implement. Fetches and runs `git merge --no-ff --no-commit <ref>` per repo, and reports the conflicted paths. The planner previews the same merge with `git merge-tree` and plans every resolution, reading a resolutions file where the row's notes point at one |
| Implement to ladder | Every stage is told the merge is in progress on purpose. Reviewers read `git diff --staged` as the merge result against the pre-merge HEAD, and judge the resolutions rather than what the merged ref brought. The branch guard never aborts a merge |
| Land | The branch guard before it holds only the repos a `todo` row works in, plus the row's own, to `branch`, so a clean repo only `done` rows built may stay on `main`. Stages every path in each repo's `changed` list by explicit path, tracked changes as well as untracked files, because a fixer's or a ladder repair's edit can be left unstaged and a commit holds only what is staged. `git diff --name-only` must then print nothing. Commits each repo, concluding a merge as a real two-parent merge commit (never a squash), records the commit, then pushes with `git push origin refs/heads/<branch>:refs/heads/<branch>`, never `--force`. The tests repo goes first, and the others wait for its branch image to publish. A tree check then reads every repo a `todo` row works in: a tracked change still there stops the row as `left-uncommitted`, naming each file |
| Pull request | Finds the one open PR for `branch` in each repo the row names, and records it. Never creates, edits, retitles, un-drafts or merges one. A repo with none stops the run as `no-open-pr`. Then, before CI is watched, it pushes the workspace branch when the workspace is ahead of GitHub, because CI reads its stack from it. A workspace GitHub is ahead of, or a rejected push, fails the stage. See [the workspace branch reaches GitHub](../references/BUILD.md#the-workspace-branch-reaches-github) |
| CI | Reads `mergeable` and `mergeStateStatus` first, retrying while UNKNOWN: GitHub runs no checks on a PR that conflicts with its base, so a conflicting PR stops the row at once as `pr-conflict`, not an API failure and not a fix attempt. Then waits with `gh pr checks <number> --watch --fail-fast` and reads the verdict from one `gh pr checks --json … --jq` call, whose filter the prompt carries: `SUMMARY: green`, `red`, `pending` (wait again) or `stale`, and gh's own "no checks reported", still there after the watch has re-run every 30s five times so checks that register late after a push are still watched, stops the row as `no-checks`. **A failing check that started before the PR's head commit is a stale rollup, not a red** — GitHub does not re-run a PR's checks when its base moves, so the verdict compares each failing check's start time with the head commit's own and says `stale` when every one of them predates it. The watcher re-runs those jobs and waits again, up to twice, spending a watch window rather than a fix attempt; the CI fixer confirms the same before it changes a line and refuses rather than fix a check that never saw the code. **An E2E check goes stale a second way**: it drives the workspace stack built from every repo's branch image, so a run that started before a sibling repo's image finished publishing tested that repo's previous image, however fresh its own head is. The fixer compares the check's start with each pushed repo's `publish / Publish branch-tagged index` completion, and on a stale image re-runs the failed jobs rather than editing code — an app rendering copy the branch has already changed is an old image, never a defect. A CI fixer first checks GitHub holds the workspace HEAD. When it has to push the workspace, it re-runs the failed jobs and changes no code, because they ran on the old stack. Otherwise it commits onto `branch` and pushes the same way. After a fix round that committed, a tree check reads the repos as it does after the land stage, and a tracked change still there stops the row as `left-uncommitted` before the watcher looks again. A row with `awaitCi: false` skips this stage |
| Merge | Does not run |
| Done | `tim backlog set <workarea> <id> --status done --commit <sha>`. No ticket to move. Then, on `branch`, by explicit path, it makes up to two commits and one push, in this order. First the code: every file `tim build workspace-changes` lists (the workspace's own changes outside `workareas/` and `openspec/`, which the gate proved with tim's rungs), with any path outside `workareas/` the implementor reported. Then the record: `backlog.json`, `plans/<id>.md` and the row's reported edits under `workareas/`. Then, only when it made the code commit, it pushes the workspace, which carries both commits. The next row's main sync needs a clean workspace, and the land stage commits only `openspec/` there. The result's entry names the commits as `workspaceCodeCommit` and `workspaceCommit`. A commit or push that fails stops the run as `done-failed`, naming what to commit and push by hand |

A failure after implement never commits to the shared branch. The preserve step saves the staged and unstaged
diffs, the unresolved paths and the status to `<workarea>/logs/<id>-preserve-<repo>.*`, aborts any merge in
progress with `git merge --abort`, stashes whatever is left, and records all of it in the row's `notes`. The tree
is clean for the next run, and nothing half-resolved ever reaches a reviewer.

Before each stash it saves, the preserve step frees the name with
`tim build preserved-stash --name <name> --branch <branch> [--repo <repo>] --relabel-earlier`. A second failed
attempt at one row would otherwise save a second `failed-<id>` (or `failed-<id>-workspace`) on the same branch, and
the restore refuses two stashes of one name. tim stores each earlier stash of that name again as
`<name>-attempt-<n>`, keeping its work, so the newest attempt always holds the plain name. The preserve step never
drops or renames a stash itself.

A row with `repos: []` changes no backlog repo: its whole output is in the workspace repo, usually under
`workareas/`. The workspace is not a backlog repo, so the loop leaves those edits unstaged until the done stage,
reviews them against HEAD, and the done stage commits them with the row's backlog record. Edits under `openspec/`
are not among them: the land stage commits those itself. Such a row
normally also sets `gatePhases: []`.

Any row may change the workspace's own code (tim, docs, skills) beside its backlog repos, with no repo key for it.
Every branch-lifecycle gate command carries `--with-workspace-changes`, so the gate adds the workspace's own rungs
whenever the workspace has a change outside `workareas/` and `openspec/`. The workspace added this way runs its
own rungs only: it does not widen an e2e rung's scope, so a plants-only row still runs the plants suites. The done
stage commits every file `tim build workspace-changes` lists, deletions included, then the record, then pushes the
workspace. It reads the change from git as well as from the implementor's report, which misses deletions and the
fix stages' edits.

`tim build workspace-changes` lists every tracked change and every untracked file under `tim/`, `docs/`,
`.claude/`, `config/` and `tools/`. Two stages keep that list the row's own:

- The main sync refuses to start a row while the list is not empty.
- The preserve step of a failed row saves the list's changes to `<workarea>/logs/<id>-preserve-workspace.patch`
  and stashes them as `failed-<id>-workspace`, recording the workspace's branch as `stashBranch` in the attempt.
  The restore stage finds that stash with `tim build preserved-stash`, on that branch under that exact name, and
  applies it again. An attempt recorded without `stashBranch` is looked up on the run's branch.

A change another session makes in the workspace's own code while a row runs still lands in that row's commit.
Do not edit tim, docs or skills in this checkout while a branch-lifecycle run is going.

The worked example for the frontend alignment sync:

```js
{
  workarea: 'shared/frontend-alignment/sync',
  branch: 'feat/NO_JIRA-frontend-alignment',
  lifecycle: 'branch',
  scope: 'frontend-alignment-sync',
  executor: 'claude',
  planOnly: false,
  jiraProject: null,
  epic: null,
  jiraInDevStatus: null,
  jiraDoneStatus: null,
  jiraBoard: null,
  ciFixAttempts: 3,
  ciWatchMinutes: 30,
  requireApproval: null,
  approvalWaitMinutes: null,
  repos: {
    ins: { path: 'repos/trade-imports-ins-frontend', github: 'DEFRA/trade-imports-ins-frontend' },
    animals: { path: 'repos/trade-imports-animals-frontend', github: 'DEFRA/trade-imports-animals-frontend' },
    plants: { path: 'repos/trade-imports-plants-frontend', github: 'DEFRA/trade-imports-plants-frontend' },
    tests: { path: 'repos/trade-imports-ins-tests', github: 'DEFRA/trade-imports-ins-tests' }
  },
  models: {},
  increments: null,
  stopAfter: 'all',
  e2e: 'targeted',
  resumeFrom: null,
  rigour: 'standard',
  workspace: null
}
```

### What still stops for a human

- **A `gate` on the increment.** Some increments are HALT-FOR-REVIEW by design — in the
  plant-products backlog, `pp-012` (depth-3 collection characterisation) and `pp-021` (the
  commodity model) are. The judge absorbs routine review triage; it does not absorb these.
  The loop lands the increment, then stops. This is a row's own field, honoured regardless of
  `requireApproval` — a checkpoint somebody set deliberately on that increment, not a setting
  on the run. Under the branch lifecycle the run is unattended and merges nothing, so the gate
  does not stop it: the loop logs it, returns it in `reviewChecks` (`{ id, check }`) and
  carries on, for the reviewer of the finished branch.
- **A red ladder.** Preserved as a pushed wip commit (recoverable — never `reset --hard`),
  the failure recorded in the increment's `notes`, and the run stops.
- **`requireApproval: true`, if a programme opted into it.** Off by default — the multi-agent
  review, adversarial verification and judge already are the review — but when a programme sets
  it, every PR of an increment needs an approving review on GitHub before the merge stage may
  merge any of them, and the run stops at `awaiting-approval` (green, unapproved) or
  `changes-requested` until a human acts. See `../references/BUILD.md` for the whole-increment
  approval sweep this turns on.

### Deferred findings are never lost

When the judge defers a finding it writes it into that increment's `openQuestions` in
`backlog.json`. So "the judge decided instead of asking you" still leaves you a reviewable
trail — read it with:

```bash
jq -r '.increments[] | select((.openQuestions|length)>0) | .id + ": " + (.openQuestions|join(" | "))' \
  workareas/<workarea>/backlog.json
```

### Why the script works as it does

The script carries no comments. The reasons behind its less obvious choices are here.

- **Jira status names and the board id are configuration.** Every board words its statuses differently: check them
  with `tim jira transition <key> --list`. A raised ticket stays in the board's backlog until it is moved, so the
  board id is required.
- **Repo keys are plain lower-case words**, because a changed file is written `<repoKey>:<path>` and routed back to
  its repo by that prefix.
- **An agent resolves the workspace root**, because a workflow script cannot see `$HOME`. The names the workspace
  had before its rename still resolve, so an old clone keeps working.
- **The run id comes from an agent's answer**, not the script's clock, so a resumed run replays the same id and its
  prompts still match.
- **Every backlog write and ticket move goes through tim**, which validates the backlog and writes it whole, and
  which `Bash(tim:*)` allows wherever the run's agents work.
- **Every prompt that runs commands says Bash is loaded**, because a light-tier agent twice reported a result
  without calling a tool.
- **Work branches are cut `--no-track` and every push names a fully qualified refspec.** The tests and backend repos
  set `push.default=tracking`, so a branch tracking `origin/main` once pushed an increment straight onto `main`.
- **Review groups by (repo, language), never by file.** Per-file review spent 87 agents on a 31-file increment,
  29 of which found nothing. Codex reviews by group too: one Codex run over a whole change found 1 finding where
  the grouped Claude review of the same change found 21.
- **The agent budget is checked before an increment starts**, because a run that runs out of agents part-way
  loses that attempt.
- **The run stops if `tim backlog next` names the same id twice.** A failed attempt changes neither status nor
  `dependsOn`, so a path that forgot to stop would rebuild that increment for ever.
- **A PR the CI fixer opens in another repo joins the increment's PRs**, so the watcher waits on it and the merge
  stage merges it.
- **The merge stage reports a fixed `stopReason`, and one the script does not recognise reads as `main-red`.**
  Calling a healthy pause a failure costs somebody an afternoon; calling a red base branch a pause hides it.
  `pr-left-open` is its own outcome, because a partly merged increment needs different action from a red base
  branch.
- **After each merge, the merge stage asks `tim build push-workflows` which workflows the merge commit starts.**
  tim reads the repo's own workflow files at that commit and checks each push trigger's branch and path filters
  against the files the commit changes. A merge that starts none (the workspace's tim CI runs only when `tim/` and
  a few other paths change, so a merge of `openspec/` and `workareas/` starts nothing) has no run to watch: it
  counts as green, and the loop logs it with each workflow's reason. Every run that does exist is watched, and red
  stops the run as before. A workflow tim says the merge starts, with no run after five looks, stops the run as
  `main-red` with `stopReason: "base-branch-unverified"`.
- **A base-branch run counts as green once every job has passed.** A run's own status can stay `in_progress` long
  after its jobs finish (a plants Publish run did for about 30 minutes). A run still unresolved after its watches has
  its jobs saved with `gh api repos/<repo>/actions/runs/<id>/jobs?filter=latest` and judged by
  `tim build run-jobs`: every job completed with success or skipped, and every job the workflow file defines present
  (a reusable workflow's jobs too). Then it counts as green, and the landed result lists it under
  `mainRunsGreenByJobs`. Anything else counts as red, as before.
- **The tests repo pushes first, and the rest wait for its branch image.** Every other repo's PR E2E uses the
  tests image tagged for the branch, or `trade-imports-ins-tests:latest` when none is published yet ("Tests image:
  latest (no branch tag)"). The tests repo publishes it from its own PR, in its `publish-branch.yml` run. So the
  PR stage, the CI fixer and both branch-lifecycle land stages push the tests repo first, see its PR, and block on
  that run before they push any other repo. A publish that fails or never starts does not stop them: they say so,
  and the tests PR's own checks carry it to the CI stage.

### Run telemetry

After a run stops, the session archives and reports it with `tim build runs archive <runId>`
then `tim build runs report <runId>` (see `../references/BUILD.md`, step 3c). The report
reads what Claude Code already writes: one transcript per agent, `journal.jsonl` (a
`started` line with each agent's `label` and `phase`, then a `result` or `failed` line) and
the run's record (args, `log()` lines, result and per-agent progress), which is written only
when the run ends.

What the loop should change, in a run that is not in flight, to make that data richer:

- **One label shape for every agent: `<id> <stage>[:<group>][ <attempt>]`.** The report
  recovers increment and stage from the label alone. `codex:<slug>` and `relay:<slug>` hide
  which stage they did the work for — label them `<id> <stage> codex:<slug>`. `preserve` and
  `branch-guard:<stage>` sit in whichever phase called them; give them their own phase.
- **An increment on every agent that serves one.** `derive next` runs once per increment
  but carries no id, so its cost lands on the run, not the increment it chose.
- **Log lines with times and a fixed shape.** `log()` lines reach only the run's record,
  never `journal.jsonl`, and the record is written at the end — a killed or still-running run
  has none. Log `<id>: START` and `<id>: <OUTCOME>` with an ISO time, as one JSON object per
  line, so an increment's wall time includes the script's own time between agents.
- **Codex's own usage.** Under `executor: codex` the relay agent's transcript shows only
  Claude's tokens. Have the Codex brief return its token counts and duration in the stage's
  schema so the report can add them.
- **The model tier per agent.** Record whether an agent ran as `think`, `code` or `light` in
  its label or phase, so cost per tier can be compared when the model map changes.
- **Archive as the last step.** Once the run can name its own run id, finish with
  `tim build runs archive <runId>` so no run is lost to `cleanupPeriodDays`.
