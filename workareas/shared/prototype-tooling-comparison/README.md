# Prototype tooling comparison

What this is: a study of the Nature Restoration Fund (NRF) team's content-driven GOV.UK prototype, set against our two prototypes and our real frontends, with a plan for the trade imports user-centred design (UCD) team to get its own version.

Written 10 December 2026. Revised the same day for Sam's ruling that full feature parity with our existing prototypes comes first, then for the fresh-from-main study, its spike and judges, and Sam's rulings on data, walkthroughs, traces and fresh from main, then for Sam's ruling to build now. Every claim cites a file path, prefixed with its repo's name.

## Status, 30 December 2026: the build loop has finished

- 62 of 62 rows to build are done (100%). 4 rows are deferred to people (see `deferred.md`), 4 were merged into others and 2 dropped.
- The design prototype holds content journeys only. Real journeys come in as snapshots taken at a commit, and every Heroku version is a content journey. Nothing runs a real frontend behind it, and the Heroku lift is deleted.
- What is left is in `deferred.md`: Sam's hooks file for the prototype, the 4 deferred rows, people's checks and follow-ups.

## Summary: build now

Sam's ruling, 10 December 2026: build the combined proposal now. Building is cheap; waiting on people is the slow part.

1. The new repo is the design prototype, `DEFRA/trade-imports-prototype`. Sam created it from the CDP Portal with the CDP prototype template on 11 December; the first row there brought in NRF's fresh engine (Kit 14).
2. Hosting is solved as NRF does it: CDP, basic auth on, the password a CDP secret. The first plan ran the real frontends in stub mode inside the prototype's own container; snapshots replaced that on 15 December.
3. `backlog.json` started with 14 rows to build, on `feat/NO_JIRA-design-prototype`, with no Jira tickets and no gates. Later rulings added rows for snapshots and for converting every Heroku version, to 62 built in all. `tim backlog check` passes.
4. Order of the first 14: the factory row in the workspace; the light tool, hardened; then fresh from main (the base, taking a page, reality back with the ledger, live-data pages); then the Heroku lift, the work around the journey and realistic data; then walkthroughs and the trace-based handoff; then page types, words back and adopt. `plan.md` "Increments" says which of these the later rows replaced.
5. Gone: both pilots and the second spike. What is lost: no evidence from designers before building, and no hosted-shaped security settings beyond the password.
6. Moved to `deferred.md`, for people or other teams: retiring Heroku, retiring or repairing the plants prototype, pull requests to NRF and a shared package with NRF.

## Summary of the study

Points 10 to 21 describe the plan before the build-now ruling. Where they mention pilots or the second spike, the ruling supersedes them.

1. NRF's tool lets designers change words and flow in plain files: one markdown file per page, one `journey.yaml` per journey.
2. Their content designer made 141 copy-only commits with no developer, and their handoff is a date per page, a git tag and a frozen URL.
3. Their tool builds any page the Prototype Kit can, three ways:
   - content pages, in markdown and `journey.yaml`
   - custom pages: a hand-written template and hooks, with words still in markdown
   - plain Kit pages, as in any Kit prototype
4. Dates, reveals, add-another, task list and search pages are custom pages, not content pages. Their interaction designer builds them with Claude Code.
5. It is the same GOV.UK Prototype Kit as our Heroku prototype (13.20.7; their fresh repo is on 14.0.1), so designers keep familiar commands, Nunjucks, routes and macros.
6. Our designers work in the Heroku prototype, not the plants prototype: 86 commits against 5 since 1 October.
7. They use three tools, Claude Code on the web, Claude Code desktop and Cursor; two of three work on a daily branch and pull request.
8. Engineering already carries designs into the real services, by tracing a pinned Heroku commit and distilling it into a build-loop backlog.
9. Only words can cross back from a light tool into the real frontends mechanically. Exporting the real journey is lossy: germinal products would export only 2 of 13 flow pages cleanly; plants 6 of 13.
10. Recommendation: the bridge plan, parity first, by Sam's ruling. A new repo, `DEFRA/trade-imports-prototype`, from NRF's fresh repo with their fixes ported in, `links:` included.
11. Heroku is lifted in before Pilot A, as plain Kit pages and custom pages, so designers lose nothing. The work around the journey follows, at medium risk.
12. Also before Pilot A, by Sam's rulings: the real services' stub data, kept in step with main by a sync, and Playwright walkthroughs with a video, a picture per page, a trace and a demo page.
13. Pilot A tests whether the UCD team chooses it, on the next germinal products round after Design release 2.1, before any bridge work. Heroku freezes when it starts, and retires once Pilot A has a verdict.
14. New engine page types (date, reveal, task list, add-another) come after Pilot A, as improvements that let the content designer edit those pages without code.
15. Fresh from main is core, by Sam's ruling. After Pilot A the real frontend runs in stub mode underneath the light tool, pinned to a main commit. A designer takes only the pages they change; taken pages write their answers through to the real app.
16. The spike ran this on the published plants image with no change to the real app. 8 of 9 checks passed; one passed in part, because dashboards are separated by the session cookie, not the organisation. No fallback was needed; the base increment's scope changed.
17. Both judges scored the combination 6.5 of 10, above plants prototype lite (4 and 5.5) and the earlier as-built export (5 and 5). Their support was conditional, and none of the conditions they set before the plan changed has run. The plan adopts it anyway: those conditions now gate the base, and the engineering score stays 6.5 until a hosted-shaped start passes.
18. The base waits for a second spike run: germinal products, a designer running it in their own tool, a hosted-shaped start and the CDP platform's answer on hosting. Fresh from main is built only if Pilot A passes, so a failed Pilot A loses it.
19. Hosting the base works against a security guard: both frontends refuse stub mode in production. So the base runs in development mode, with secure cookies, secure context headers, log redaction and ECS logging set back by env var, reachable only through the light tool's password.
20. The bridge to engineering is trace-based: the light tool's walkthrough traces against the real app's, distilled by the requirements pipeline. Handoff dates and tags stay the "ready" signal. Words come back as a patch.
21. The plants prototype retires only once the light tool has realistic data, walkthroughs and fresh from main, after Pilot B.

## Files

| File | What it is |
|---|---|
| `plan.md` | The final plan, led by Sam's ruling to build now: the increments table generated from `backlog.json`, with every row's status, then the earlier reasoning, with superseded sections marked |
| `backlog.json` | Every row as JSON state the build loop ran, on `feat/NO_JIRA-design-prototype`: 62 done, 4 deferred, 4 merged into others, 2 dropped. `tim backlog check shared/prototype-tooling-comparison` passes |
| `deferred.md` | What moved out of the backlog because a person decides it or another team owns the repo, Sam's hooks file for the prototype, and the follow-ups still open |
| `their-setup.md` | NRF's setup in depth: the content format, engine, tools, handoff, AI tooling and how the team works |
| `our-setup.md` | Our Heroku prototype, plants prototype, real plants and germinal products frontends, the route a design takes into them, and our workspace tooling |
| `feature-comparison.md` | Feature by feature across five columns: Heroku, plants prototype, real app, NRF's fresh repo and NRF's project |
| `snapshot-design.md` | The design that replaced running the real frontends with snapshots, and turned the Heroku lift into a one-off conversion |
| `cut-map.md` | What was cut, kept or reworked when snapshots replaced the real frontends and the Heroku lift went |
| `first-snapshots-check.md` | The check of the first three snapshots: high-risk plants, live animals and germinal products |
| `plans/bridge.md` | Candidate plan: a light tool with a narrow bridge to the real service. Chosen, with changes |
| `plans/fork.md` | Candidate plan: a light tool with no link to the real service |
| `plans/graft.md` | Candidate plan: NRF's ideas built into the plants prototype |
| `plans/judge-ucd.md` | The UCD judge's scores and reasons for the three plans |
| `plans/judge-engineering.md` | The engineering judge's scores and reasons for the three plans |
| `fresh-from-main/README.md` | Index of the fresh-from-main study: how a designer starts from the real service's main, and how engineering reality comes back |
| `fresh-from-main/options.md` | The options paper: five options probed, and the recommended combination the plan adopts |
| `fresh-from-main/spike.md` | The first spike, on plants: 8 of 9 checks passed, one in part |
| `fresh-from-main/judgements/` | Both judges' scores of the combination, and the record of the five options' scores |
| `fresh-from-main/backlog-changes.json` | The paper's proposed rows, now folded into `backlog.json` with changes for the spike and judges |
| `fresh-from-main/options/`, `fresh-from-main/ground/` | Each option's write-up, and the ground notes they were built on |
| `notes/theirs-engine.md` | Working notes: NRF's engine and content format |
| `notes/theirs-tools.md` | Working notes: NRF's tools, research aids and handoff |
| `notes/nrf-diff.md` | Working notes: what NRF's project has that the fresh repo lacks |
| `notes/nrf-ai.md` | Working notes: NRF's agent instructions, hooks and skills |
| `notes/nrf-history.md` | Working notes: how NRF's prototype and team practice grew |
| `notes/ours-heroku.md` | Working notes: the Heroku prototype and how designers use it |
| `notes/ours-plants-prototype.md` | Working notes: the plants prototype and its designer suite |
| `notes/ours-real-app.md` | Working notes: the real plants frontend as a source for a content-driven tool |
| `notes/ours-tooling.md` | Working notes: the workspace prototype skill, its workflows and tim commands |

Paths in this table are under `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/`.

## Rules for the prototype branch

- **Node pins (bdb14ad):** keep `.nvmrc` at `v26.15.1`, the Dockerfile's `PARENT_VERSION` at `3.2.13-node26.15.1` and the README's Node line at `>= v26`. Pull `feat/NO_JIRA-design-prototype` before every push.
- **Merging `main` after PR #13 lands:** take this branch's side of the frontend-runtime files #13 touched (the Dockerfile `FRONTEND_*` args, `overlays/`, `app/lib/real-journeys/`). This branch removes that runtime. Keep the Node pins above either way.
- **Reporting to Sam:** don't list the merge go for the prototype and workspace pull requests, the CDP deploy, or telling the design lead that Heroku stops changing. Sam does those once the loop has finished.
