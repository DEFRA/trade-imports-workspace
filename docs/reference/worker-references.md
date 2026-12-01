# Worker references (per-skill fan-out personas)

Long-running fan-out workers live as `references/<NAME>.md` prose inside
the owning skill and are spawned as `general-purpose` Task subagents
(`Follow .claude/skills/<owner>/references/<NAME>.md.`).
`general-purpose` carries `Tools: *` so workers can write the on-disk
artifacts that downstream `tools/` scripts consume.

| Owner skill | Worker reference | Used for |
|---|---|---|
| `review` | `references/FILE_REVIEWER.md` | Per-file review (parallel, up to 10) |
| `review` | `references/CONSISTENCY_REVIEWER.md` | Per-repo consistency check |
| `review` | `references/REVIEW_ITEM_FIXER.md` | One Fix-disposition item at a time |
| `code-style` | `references/STYLE_FILE_REVIEWER.md` | Per-`.js` file style review |
| `code-style` | `references/STYLE_WALKER.md` | Batch triage walker for pending items |
| `code-style` | `references/STYLE_IMPLEMENTOR.md` | Per-file batched style fixes |
| `npm-upgrade` | `references/PACKAGE_PLANNER.md` | Per-package research + auto/manual classification |
| `npm-upgrade` | `references/WALKER.md` | Batch triage walker over manual + failed-auto packages |
| `npm-upgrade` | `references/MANUAL_UPGRADE_IMPLEMENTOR.md` | One manual package upgrade at a time (edit + test + commit + rollback) |
| `govuk-upgrade` | `references/VERSION_PLANNER.md` | Per-version CHANGELOG analysis + per-repo plan |
| `govuk-upgrade` | `references/PLAN_WALKER.md` | Batch triage of pending version plans before Phase 3 |
| `nightly-deps-fix` | `references/REPO_FIXER.md` | One repo's red `ci-is-enough` Dependabot pull requests, fixed on Dependabot's branch with mechanical changes only, or one allowlisted advisory's fix taken once it clears the npm cooldown (one per repo, parallel); the main run raises pull requests, merges and holds |
| `skill-creator` | `references/AUDITOR.md` | Per-skill 8-pattern audit (parallel fan-out across all skills) |
| `skill-creator` | `references/INTERVIEWER.md` | Parent-loaded CREATE-mode interview (8 shape questions → `decisions.json`) |
| `understanding-check` | `references/ANALYST.md` | Per-repo diff analyst — emits `analysis.{repo}.json` (one per repo, parallel) |
| `understanding-check` | `references/QUESTION_GENERATOR.md` | One-shot — combines all per-repo analyses into `questions.json` |
| `understanding-check` | `references/SCORER.md` | Per-question scorer — must quote the rubric clause that fired (one per question, parallel) |
| `requirements-pipeline` | `workflow/distil/briefs/characterise.md` | Per-source characterisation into `distil/extract/<slug>.partition.json`: the source cut into parts one agent each can read in full (run by `workflow/distil.js`, one per source, pipelined) |
| `requirements-pipeline` | `workflow/distil/briefs/extract.md` + `extract-<kind>.md` | Per-part exhaustive extraction into `distil/extract/<slug>.part<N>.json`, one brief per source kind (parallel within a source; `tim distil merge-extract` joins the parts into `distil/extract/<slug>.json`) |
| `requirements-pipeline` | `references/TRACE_EXTRACTOR.md` | The trace method `extract-trace.md` points at: mine a trace corpus or read a mined set |
| `requirements-pipeline` | `workflow/distil/briefs/verify.md` | Per-range refutation of one extract's claims into `distil/verify/<slug>.part<N>.json` (parallel within a source) |
| `requirements-pipeline` | `workflow/distil/briefs/area-plan.md` | One-shot — every source's partition into `distil/areas.json`: reconcile cut into areas, each taking every source's claims about it, today's included |
| `requirements-pipeline` | `workflow/distil/briefs/reconcile.md` | Per-area reconcile of one area's working set into `distil/areas/<id>/reconciled.json` (six at a time; `tim distil merge-reconcile` joins them), then one cross-area pass over `requirements.json` and `conflicts.json`, keeping every id on a re-distil |
| `requirements-pipeline` | `workflow/distil/briefs/question-challenge.md` | Per-question challenge against precedence and every ruling into `distil/challenge/<conflict id>.json` (six at a time), then one apply step that rewrites the settled conflicts and their requirements |
| `requirements-pipeline` | `workflow/distil/briefs/consolidate.md` | Per-area row drafts into `distil/areas/<id>/rows.json` (six at a time), then one combiner into `backlog.json`: thin full-stack slices, themes at feature-folder granularity, `todo` and `blocked` rows rewritten to the latest rulings, every other row held fixed |
| `requirements-pipeline` | `workflow/distil/briefs/combine-review.md` | One-shot — merges the finished rows that suit combining, which `tim backlog combine-candidates` lists, in `backlog.json`: a row merged away keeps its id and becomes `merged-into`, naming the row it went into |
| `requirements-pipeline` | `references/REPORT.md` | One-shot — drafts the decision-led DISTIL report, returned as text |
| `requirements-pipeline` | `workflow/intake/briefs/read.md` | The ticket intake's reader and its one fixer — investigation, intake record and combined backlog for one ticket, run by `workflow/ticket-intake.js` |
| `requirements-pipeline` | `workflow/intake/briefs/refute.md` | The ticket intake's refuting agent — a verdict on every row, split and statement, and a challenge on every question, run by `workflow/ticket-intake.js` |
| `spec-catchup` | `references/CAPABILITY_JUDGE.md` | Per-capability judgement against the suite report and source — `judge-<capability>.json` only, parent applies |
| `spec-cover` | `references/GAP_JUDGE.md` | Per-gap Then-to-assert mapping and test proposal — `judge-<id>.json` only, parent writes and probes |

Cursor reads `.claude/skills/` natively (per
<https://cursor.com/docs/context/skills>). It has no parallel subagent
primitive, so worker prose still works but runs serially in the active
session rather than fanning out.
