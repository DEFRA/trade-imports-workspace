# Plan: our own version of the NRF content-driven prototype

What this is: the final plan for giving the trade imports user-centred design (UCD) team its own version of the Nature Restoration Fund (NRF) team's content-driven prototype, a new repo called the design prototype (`DEFRA/trade-imports-prototype`).

## Sam's ruling: build now

10 December 2026. It overrides everything below wherever they differ.

**Build the combined proposal now.** Building is cheap; waiting on people is the slow part. A possibly wrong thing built is fine. The UCD team plays with what is built.

What changed:

| Change | What it means |
|---|---|
| **No pilots, no gates** | Pilot A, Pilot B, the second spike and every judge's condition are gone as gates. No row waits for a person or another team |
| **Hosting is solved** | NRF hosts on CDP from the CDP prototype template, with basic auth on by default, the password a CDP secret and `USE_HTTPS=false`. The real frontends run in stub mode inside the design prototype's own container, behind that password. One criterion stays: the real app is reachable only through the prototype's password |
| **The repo** | `DEFRA/trade-imports-prototype` at `repos/trade-imports-prototype`. Sam creates it from the CDP Portal with the prototype template; the first design prototype row brings in NRF's fresh engine (Kit 14) |
| **One branch, no tickets** | The build loop runs under the branch lifecycle on `feat/NO_JIRA-design-prototype` in every repo it builds |
| **Fresh from main comes early** | Straight after the light tool: the real-journey base, taking a page, reality back with the ledger, then live-data pages. The Heroku lift and the rest follow |
| **A workspace row first** | The factory row registers the repo in `repos.json`, gives it gate rungs and a doc page. Like every row, it waits for Sam to create the repo in the CDP Portal and clone it: the branch must be open in every envelope repo before anything launches |
| **Designers get it mid-run** | The design prototype's pull request merges after the light tool (`inc-002`) and after the real-journey base (`inc-008`), so the hosted copy shows each before the run ends. A new pull request on the same branch opens before the next launch. Sam merges, or the session on green under his own-PR rule (`deferred.md`) |
| **People's and other teams' work moves out** | Into `deferred.md`: retiring Heroku, retiring the plants prototype, repairing it, pull requests to NRF, a shared package with NRF, and germinal products' own smoke and fixture |

What is lost:

| What | Lost to whom |
|---|---|
| Evidence from pilots before building: whether designers choose the tool, whether the bridge pays | Everyone. We find out from use, after building |
| The second spike's proof on germinal products before the base | Engineering. Its checks are now the base row's tests, so a failure shows as a red row, not a stopped plan |
| A designer trial of the two-process start, and the CDP platform's answer | Designers and engineering. The one-container image on CDP replaces both |
| The hosted-shaped security settings: secure cookies, secure context headers, log redaction and ECS logging set back by env var | Security. The password is the one guard; stub data is fictional |
| Retiring Heroku and the plants prototype on a schedule | Everyone. People decide when; both stay live until then |
| Our fixes offered to NRF as we build | NRF. They wait in `deferred.md` for Sam |

Where the detail is: `backlog.json` holds every row (the run has finished: 62 done, 4 deferred), `deferred.md` what moved out and what people still do. The increments table below is generated from `backlog.json`. Sections marked **Superseded** keep their reasoning for the record.

## How this plan was made

It picks one of three candidate plans, grafts in the best of the other two, adds a way to start fresh from the real service's main, and sets the increments and what happens to our two current prototypes.

Written 10 December 2026. Revised the same day, three times:

- for Sam's ruling on parity
- for the fresh-from-main spike, both judges' scores of its recommended combination, and Sam's rulings on realistic data, walkthroughs, a trace-based bridge and fresh from main
- for Sam's ruling to build now (above)

It builds on this folder:

- the three candidate plans: `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/bridge.md`, `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/fork.md` and `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/graft.md`
- the analysis behind them: `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/their-setup.md`, `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/feature-comparison.md` and `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/`
- two judgements of the plans: `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/judge-ucd.md` and `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/judge-engineering.md`
- the fresh-from-main study: the options paper `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/fresh-from-main/options.md`, its spike `fresh-from-main/spike.md`, and both judges of its combination, `fresh-from-main/judgements/combination-ucd.md` and `fresh-from-main/judgements/combination-engineering.md`

The increments are also kept as JSON state the build loop can run, in `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/backlog.json`. The increments table below is generated from it.

Path prefixes name the repo:

| Prefix | Repo |
|---|---|
| `content-driven-prototype/` | NRF's "fresh", generic version (DEFRA/content-driven-prototype) |
| `nrf-prototypes/` | NRF's live project prototype (DEFRA/nrf-prototypes) |
| `GB-notification-service/` | Our Heroku prototype, where the designers work today |
| `trade-imports-plants-prototype/` | Our engineering-aligned prototype: a copy of the real plants frontend on stubs |
| `trade-imports-plants-frontend/`, `trade-imports-animals-frontend/` | The real services |
| `trade-imports-workspace/` | This workspace |
| `fresh-from-main/` | Short for `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/fresh-from-main/` |

## Decisions that change scope

**Superseded in part** by "Sam's ruling: build now". Every row below that gates on Pilot A, Pilot B, the second spike (increment 10), a judge's condition or the CDP platform's answer no longer holds. The rest still does.

These lead because each one changes what is covered or what is lost. The newest come first.

### New in this revision

| Decision | What it changes | What is lost |
|---|---|---|
| **The combination is in the plan before either judge's pre-plan conditions have run** | Both judges backed the combination only on conditions. The UCD judge set hers "before any row moves into plan.md". The engineering judge set conditions 1, 2, 3, 6 and 9 "before inc-008", and condition 1 before that row is rewritten. None has run: no designer has used it, no hosted-shaped start has run, and the CDP platform has not answered. These conditions now gate the base (increment 14) through the second spike run (increment 10), not the plan | The plan commits to rows the judges wanted proven first. The engineering score stays 6.5, not 7.5, until the hosted-shaped start passes. If increment 10 fails, rows written into this plan come out again |
| **Fresh from main is core: the real journey runs underneath the light tool** (Sam's ruling; the options paper's combination) | A designer starts from today's real journey with one command. All 44 screens are real until a designer takes one. This replaces the as-built export: no full-journey exporter is built | A self-contained prototype with no real app running. Designers need the real frontend running beside the light tool: two processes, the setup blamed for the plants prototype's low uptake. On a machine with no Docker, they also need Node 26 and a webpack build of the frontend beside the light tool's Node 24 |
| **Fresh from main is built only if Pilot A passes** | The base, taking a page, reality back, the ledger, live-data pages and adopt (increments 14 to 19) sit behind Pilot A with the rest of the bridge | If the UCD team does not choose the light tool, fresh from main is never built, though Sam ruled it core. Only the germinal journey smoke and the second spike run (increments 9 and 10) survive |
| **The spike did not strictly meet its pass rule, and no fallback applies** | 8 of 9 checks passed on plants; check 4 passed in part. `organisationId` does not separate dashboards: the session cookie does. The base seeds examples into each participant's own browser session instead | Organisation per participant. A participant who opens a new browser or clears cookies loses their dashboard. Anyone with a notification reference can open it in stub mode, so the real app is reachable only behind the Kit password |
| **The base waits for a second spike run** | Germinal products, a designer running it in their own tool, a hosted-shaped start and the platform's answer on hosting must pass before the base is built | Building the base straight after Pilot A. If a check fails, the paper's fallback for that check applies |
| **A taken page writes its answers through to the real app** | The real journey after a taken page keeps working, and real validation still runs on its answers | Answers the real form has no field for: they stay in the Kit session, listed as "not built yet". Rules the copy does not name and the real app does not check on submit. A removed question a branching rule reads: that page needs a person, not a placeholder |
| **Live-data pages wait for a data source, and so does research on the base** | Check answers, the hub, the dashboard and the pickers become takeable through a stub-mode view-model read in each frontend, or the answers mirror. No research round runs on the base until every answered question shows on check answers | Redesigning those 19 of 44 screens until then. Both plants design rounds rebuilt the dashboard. Each frontend carries a small prototype-only endpoint, on in stub mode only |
| **Realistic data comes from the real services' stubs, by a sync** (Sam's ruling) | Addresses, countries, ports, transporters, document types and commodities match the real service. Example notifications come from each set's `flow/fixtures/happy-path.json`, synced as data: the real stub store holds no fixture records. A weekly sync keeps them in step with main | Heroku's own example data on lifted pages, wherever the real stubs cover the same thing. Heroku's postcode lookup stays: neither real frontend has one |
| **Walkthroughs and the demo page come before Pilot A** (Sam's ruling) | Videos, a picture per page and traces for every scenario prove parity and feed the pilot's demos | Pilot A waits for one more increment |
| **The bridge to requirements is trace-based** (Sam's ruling) | A handoff is two trace sets DISTIL compares: the light tool's walkthrough and the real app's `tim capture`. Handoff dates and tags stay the "this page is ready" signal. "As built" differences come from the diff of the two | The planned `tim prototype flow-diff` command: DISTIL's comparison does that job. The handoff no longer waits for Pilot B |
| **The plants prototype retires only once the light tool has realistic data, walkthroughs and fresh from main** (Sam's ruling) | Retirement waits for Pilot B and for a designer starting a prototype from main. Its weekly sync runs until it is archived | The earlier saving of retiring it after Pilot B whichever way. If no designer uses fresh from main, it stays |
| **Hosting the base meets a security guard** | Both frontends refuse stub mode in production. The base runs `NODE_ENV=development`, so secure cookies, secure context headers, log redaction and ECS logging are set back by env var. The CDP platform answers on hosting before the base is built | A hosted base if the platform will not host two processes or stub sign-in behind a password. If it refuses two processes, the real image runs inside the light tool's container, which the engineering judge warns is close to a second product. If it refuses stub sign-in behind a password, there is no hosted base (see "Increment 10's fallbacks") |
| **Moving a content journey onto the base (`adopt`) is its own row, after Pilot A's round** | Matching pages by heading and fields is untested, so it gets its own checks: nothing dropped silently, and a designer confirms the list | Nothing: it moves later |
| **Research rounds pin a commit** | A round runs on one real image tag or commit. Untouched pages do not change mid-round | Fresh from main during a round. The pin moves between rounds |
| **Germinal products pins its branch until its pull request merges** | Designers can start germinal prototypes before the merge | "From main" means "from the open pull request's branch" for germinal products, until it merges |

### Kept from the parity revision

| Decision | What it changes | What is lost |
|---|---|---|
| **Parity first: Heroku is lifted in before Pilot A** (Sam's ruling) | Heroku's views and routes run as plain Kit pages in the new repo. Custom pages cover what the engine cannot express | The content designer cannot change a custom page's fields or rows without the interaction designer until it is converted |
| **Engine page types (date, reveal, task list, add-another) come after Pilot A** | Each one converts custom pages to content pages, so the content designer can edit them without code | The pilot does not test the engine's own page types |
| **The work around the journey moves before Pilot A** | Dashboards, address book, templates and sign-in are converted from lifted pages, not built from scratch. Risk drops from high to medium | Nothing: they already work as plain Kit pages after the lift |
| **Heroku freezes when Pilot A starts** | Designers do all their work in the new repo during the pilot, after a last lift from Heroku's `main` | Heroku as a fallback during the pilot. If it fails, they can unfreeze it and copy their changes back: the same Kit makes that a file copy |
| Designers move to a separate light tool, not the real code | Designers edit markdown, YAML and Nunjucks, not the real service's JavaScript | Real validation on rules the copy does not name, on pages a designer has taken. Untouched pages keep everything through the real-journey base: real validation, Back links, Welsh and obligation-driven flow |
| Only words cross back mechanically | Words return as a patch. Flow and new pages reach engineers through the trace-based handoff DISTIL reads | A drop-in patch of a whole page or a flow change |
| Pilot A runs before any bridge work | The bridge is never built if designers do not choose the tool | Nothing, if it fails: the lift keeps its value either way |
| Pilot A's port of Design release 2.1 germinal products is for comparing fidelity, not for new design | Engineering is already building that design for real. The pilot's research round is the next germinal design work after it | A pilot on a design nobody is still deciding |
| Designers' content goes through a daily branch and a pull request they merge themselves | Two of three designers already work this way. A red check stops a merge, not the hosted copy | One designer's straight-to-`main` habit |
| The new repo gets a written exemption from the workspace's branch and merge rules for content | Designers keep their own branch names and self-merge content. Engine changes stay under the workspace rules | Nothing: engine changes are still reviewed |
| The page export for taken pages lives in tim. The base runs the frontend's published image. Sam owns both, with the proxy contract | tim reads each frontend in-process, so it needs no engine sync between frontends | Nothing for designers; engineering carries a tim command, the proxy contract and one contract test per frontend |

## The spike and the judges

### The spike

What it is: the first spike from the options paper, run on the plants frontend only, on 10 December 2026, in the scratchpad (`fresh-from-main/spike.md`). Nothing was merged, pushed or changed in `repos/`.

**The base, taking a page and the pin bump all ran on the published image with no change to the real app.**

| # | Check | Result | What it changes in this plan |
|---|---|---|---|
| 1 | The published image serves stub mode | Pass | `STUB_MODE=true` is needed as well as `NODE_ENV=development`, `NUNJUCKS_WATCH=false` and `NUNJUCKS_NO_CACHE=false` (increment 14) |
| 2 | Kit 14 passes the real paths through; the journey completes; the `/public` clash is settled | Pass, no upload: plants has none | The Kit re-serialises form bodies it already parsed; a local Kit needs `USE_HTTPS=false`. The Kit serves 5 files under `/public`, the real app 19, none shared at either pin. The upload moves to the germinal run (increment 10) |
| 3 | The Kit's session and password cookies coexist with the real app's | Pass | None. Every run, the real FIT smoke included, went through the Kit password |
| 4 | Replaying `happy-path.json` seeds examples; `organisationId` separates dashboards | **Partial** | Replay seeded all 5 shapes. Separation comes from the `highRiskPlantsKnownJourneys` cookie. The same organisation in a new browser saw an empty dashboard; another organisation opened a notification by URL (200) and it joined their dashboard. The base drops "organisation per participant" and seeds into each browser session (increment 14) |
| 5 | Taken pages write through | Pass | Proved for radios, a confirmation page, a refusal and a removed question. Free text, dates and type-ahead are not tried yet (increments 10 and 15) |
| 6 | A pin bump from an older main (`2f2b07f`) to today (`05cad0c`) | Pass | Untouched pages showed the new amend page and the delete changes. A taken cancel amendment page listed 4 key changes and a template change, and kept the designer's "Yes, cancel my changes" |
| 7 | The real FIT journey smoke passes through the proxy; traces pair by URL | Pass | 9 of 9 through the Kit, 9 of 9 direct. One extra `GET /high-risk-plants` in direct runs, because stub sign-in redirects to `/`, which the Kit owns. The base sends `/` on to the dashboard (increment 14) |
| 8 | A refused answer and a guard redirect on untouched pages reach the ledger | Pass, noisy | 10 of 11 "sent back" entries were the empty commodities list's normal redirect on GET. The ledger needs a list of normal GET branches (increment 17) |
| 9 | A taken check answers page renders real answers from a view-model read | Pass, in a scratch copy of the real app | A 20-line `onPreResponse` extension returned 7 cards and 18 rows. It needs a small pull request in each frontend; it is not in the published image (increment 18) |

**Strictly, the spike did not meet its pass rule.** The paper's rule is "passes on 1, 2, 4, 5, 6 and 7", and check 4 passed only in part.

- The paper names no fallback for check 4.
- None is needed: the outcome held, by a different mechanism. Seeding into each participant's own browser session gave two browsers separate dashboards.
- So the base increment's scope changes, and no row falls back.
- No other check failed, so no other fallback applies.

| Check | Result | The paper's fallback | Applied |
|---|---|---|---|
| 1 or 2 | Pass | Stop the base; the as-built exporter stands | No |
| 4 | Partial | None named | No fallback. The base increment's scope changes instead |
| 5 | Pass | The base stays for untouched pages; taking pages falls back to an exporter and words back | No |
| 6 | Pass | Re-take from the new base, with Claude carrying the designer's words across | No |
| 9 | Pass, with a real-app change | The answers mirror | Only if a frontend does not take the extension. The Kit already keeps the mirror |

The fallbacks stay written into the second spike run's gate (increment 10), so they apply if germinal products fails a check.

Still to run, in increment 10:

- the same checks on germinal products, pinned to its branch, with the accompanying documents upload
- a designer using it: nothing in the plants run tests whether designers will run two processes
- a hosted-shaped start, and the platform's answer on hosting

Surprises the spike found, each now in a row or a risk:

- Stub sign-in redirects to `/`, which is the Kit's home page through the proxy.
- `govuk-prototype-kit serve` runs in production mode and redirects to https.
- The Kit stores every relayed answer in its session (`useAutoStoreData`): a free answers mirror.
- The real app's seeder with its own cookie jar seeded 5 notifications no browser's dashboard showed.
- No words on commodity type or arrival status changed between the two pins, so the copy-change test used a taken cancel amendment page.
- `latest` carried `git.hash` = `origin/main` exactly. Older pins came from `git archive`, because listing image tags needs a Docker Hub API call.
- Taken pages show the Kit's header ("Service name goes here"), so the mixed-styles risk shows on every taken page.
- Running the real FIT smoke through the proxy needed a scratch Playwright config with no `webServer`, a base URL pointed at the Kit and the Kit password cookie as storage state (`fresh-from-main/spike.md`, "What had to change").
- `tim capture` cannot do that today. It runs the repo's own FIT script with that config's `webServer`, at the current checkout, and has no base URL, storage state or commit option (`trade-imports-workspace/tim/src/capture/fit-run.js`). Extending it is new tim work (increments 13 and 21).

### The judges of the combination

Both judges scored the combination before any of its rows went into this plan.

| Option | UCD | Engineering |
|---|---|---|
| **The combination: the real journey under the light tool, taken pages writing through** | 6.5 of 10 | 6.5 of 10. The judge said about 7.5 if the spike passes with the added checks; the hosted-shaped start has not run, so 6.5 stands |
| Plants prototype lite: sparse design releases over the real set | 4 of 10 | 5.5 of 10 |
| This plan's earlier bridge: as-built export, words back, handoff (then increments 9 to 11, and Pilot B) | 5 of 10 | 5 of 10 |

- **UCD** (`fresh-from-main/judgements/combination-ucd.md`): the right direction for designers. Strongest because untouched pages are the real pages at a pinned commit, a designer starts fresh with one sentence to Claude, and it lives inside the light tool Pilot A asks designers to choose. Weakest on live-data pages, research seams, two processes, and that none of it had run live.
- **Engineering** (`fresh-from-main/judgements/combination-engineering.md`): the right shape. It keeps all 44 screens real, real validation still runs through write-through, and germinal products needs no second prototype. Its hosting works against a deliberate security guard in both frontends' `mode.js`.
- Lite drops for UCD because every change is real JavaScript, it covers plants only, it has no freeze for research, and designers have left that tool (5 commits there against 86 in Heroku). It drops for engineering because germinal products needs an animals twin.
- The earlier bridge's export is lossy and frozen: only 2 of 13 germinal flow pages export cleanly, it drifts the day it is written, and impossible designs show up only at DISTIL.

**Superseded as gates.** Under Sam's build-now ruling the judges' conditions gate nothing. The ones that can be tested are acceptance criteria in `backlog.json`; the ones that need a person or the platform are dropped or in `deferred.md`.

Both judges' support was conditional, and their conditions were meant to run before the plan changed:

- The UCD judge titled hers "Conditions before the combination goes into the plan" (`fresh-from-main/judgements/combination-ucd.md`).
- The engineering judge set condition 1 before `inc-008` is rewritten, and conditions 2, 3, 6 and 9 before `inc-008` (`fresh-from-main/judgements/combination-engineering.md`).
- None of the pre-plan conditions has run. The plan adopts the combination anyway, and they now gate the base through increment 10 (see "Decisions that change scope").

Every condition either judge set is now an acceptance criterion, which is not the same as having met it:

| Condition | Judge | Where |
|---|---|---|
| A designer, not Sam, runs the fresh start from their own tool, Claude Code on the web included. If the real image cannot run there, a hosted base per designer joins the base increment | UCD | Increments 10 and 14 |
| The view-model read or the answers mirror is in place before any research round on the base | UCD | Increment 18 |
| No research participant sees a placeholder or a missing answer. During a round, check answers hides or marks every placeholder row the ledger lists | UCD | Increment 18, Pilot B |
| Pilot B includes a real research round on the base | UCD | Pilot B |
| Setup is measured: one command, no Docker install asked of a designer, the hosted copy runs both processes behind one password | UCD | Pilot A, increment 14, Pilot B |
| A designer reads the pin bump report and the ledger and says what to do next without help | UCD | Increment 10, Pilot B |
| A designer adds a new page between two real pages without taking a live-data page | UCD | Increment 15 |
| Taken pages match the real app's chrome and govuk-frontend version | UCD | Increment 15 |
| The spike passes on checks 1 to 7, check 3 included | Engineering | Increment 10, with check 4 restated as the spike found |
| One hosted-shaped start: secure cookies, secure context, log redaction and ECS set back by env var, the real app reachable only through the Kit password | Engineering | Increments 10 and 14 |
| The CDP platform confirms how a two-process or bundled service is hosted, and accepts stub sign-in behind a password, before the base | Engineering | Increment 10 |
| A placeholder is refused for any field an `applyTo` gate reads; that page is listed "needs a person" | Engineering | Increment 15 |
| The view-model read is a separate decision: only under `isStubMode()`, with a test that it is absent in production, under the workspace merge rule | Engineering | Increment 18 |
| The contract test lands in both frontends, and the animals frontend second owner is named, before the base | Engineering | Increment 14 |
| `adopt` gets its own row, after Pilot A's research round | Engineering | Increment 19 |
| The germinal branch publishes a tagged image, or the base runs from a checkout, before the germinal canary | Engineering | Increment 10 |
| Every prototype runs on a pinned image tag. No floating `latest` | Engineering | Increment 14 |

## Sam's rulings

| Ruling, 10 December 2026 | Where it lands |
|---|---|
| **Full feature parity with our existing prototypes is key.** Heroku comes first, then what the plants prototype gives | The lift and the work around the journey before Pilot A (increments 3 to 7) |
| **Realistic data.** The light tool uses the real frontends' stub data, kept in step with main by a sync, not a hand copy. Heroku's postcode data only where the real stubs have nothing | Increment 5 |
| **Playwright walkthroughs that drive and document the journey**: video, a picture per page, trace, demo page, over the light tool's scenarios and examples. Before Pilot A | Increment 8 |
| **The bridge to requirements is trace-based.** Prototype walkthrough traces against real-app traces, distilled by DISTIL. Handoff dates and tags stay the "this page is ready" signal | Increment 13 |
| **Fresh from main is a core feature for designers.** Adopt the options paper's combination if the spike passed and the judges support it, replacing the as-built export. The plants prototype's retirement waits on realistic data, walkthroughs and fresh from main | Increments 9, 10 and 14 to 21; the plants retirement in increment 22 |

The stub data paths, checked on `origin/main` of both frontends:

| Data | Plants | Animals |
|---|---|---|
| Address book | `trade-imports-plants-frontend/src/server/app/services/address-book/stub/index.js` | `trade-imports-animals-frontend/src/server/app/services/address-book/stub/index.js` |
| Countries and origin countries | `services/countries/stub.js`, over `services/_capture/fixtures/countries.json` and `countries-origin.json` | The same |
| Ports of entry | `services/ports/stub.js`, over `services/_capture/fixtures/ports-of-entry.json` | The same |
| Example notifications | Not synced from the stub store. `services/persistence/records/stub/` is an in-memory store and a reference-number generator, and `services/persistence/session/stub.js` reads the known-journeys cookie: neither holds fixture records. Examples come from `sets/high-risk-plants/journeys/linear/flow/fixtures/happy-path.json`, synced as data | `sets/live-animals/journeys/linear/flow/fixtures/happy-path.json`; germinal products once increment 9 adds one |
| Transporters, document types and uploads, certification purposes, import reason purpose, transport reference | None | `services/transporters/stub/`, `services/document-types/stub.js`, `services/document-uploads/stub.js`, `services/cdp-uploader/stub.js`, `services/certification-purposes/stub.js`, `services/import-reason-purpose/stub.js`, `services/transport-reference/stub.js` |
| Commodities | `sets/high-risk-plants/services/commodities/index.js`: values only; labels are copy leaves | `services/_capture/fixtures/commodities.json`; `sets/live-animals/services/commodities/stub.js`; `sets/germinal-products/services/commodities/stub.js` on the germinal products branch only |
| Postcode lookup | None | None |

Paths after the first row are under `src/server/app/`.

## Recommendation

**Take the bridge plan, with changes from the fork and graft plans, parity first, and the real journey running underneath.**

Changed by Sam's ruling: the pilots that gated the bridge are gone, and fresh from main is built straight after the light tool. The bullets below that mention Pilot A describe the earlier order.

- Designers get NRF's light tool: one markdown file per page, a `journey.yaml` for flow, a screen wall, a flow diagram, scenarios and handoff dates.
- It lives in a new repo, `DEFRA/trade-imports-prototype`, started from `content-driven-prototype` (Prototype Kit 14) with named NRF fixes ported in, `links:` included.
- **Heroku is lifted in before Pilot A.** Its views and routes run as plain Kit pages. The pages designers work on now become custom pages with `links:`, so they show on the flow diagram and screen wall.
- **Before Pilot A, the light tool shows the real services' data and makes its own walkthroughs.** Data comes from the real stubs by a sync. Walkthroughs give a video, a picture per page, a trace and a demo page.
- **After Pilot A, fresh from main.** The real frontend runs in stub mode underneath the light tool, pinned to a main commit. A designer takes only the pages they change, as Kit pages that write their answers through to the real app. Reality comes back by pin bump, a "changed since you took it" list, a key-by-key word merge and a ledger of what the real service refused.
- **The bridge to engineering is trace-based.** A handoff is the light tool's walkthrough traces against the real app's, distilled by the requirements pipeline we already run. Words come back as a patch.
- Every piece of bridge work sits behind a pilot the designers can fail. If they do not choose the tool, the bridge is never built.

| Judge | Bridge | Fork | Graft | File |
|---|---|---|---|---|
| UCD | 8 of 10 | 7 of 10 | 4 of 10 | `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/judge-ucd.md` |
| Engineering | 7.5 of 10 | 5 of 10 | 6 of 10 | `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/judge-engineering.md` |

Both judges picked bridge, for different reasons. They scored before the parity ruling, which changes the order of work, not the choice:

- **UCD:** the same light tool as the fork, built on our real journey shape, piloted on germinal products by all three designers, and "start from today's real journey" with no code.
- **Engineering:** the only plan that is honest to the real service, hands work over into systems we already run, and stops cheaply if designers reject it.

The fresh-from-main combination then replaced the bridge's export. Both judges scored it 6.5, above the earlier bridge's 5 and plants prototype lite (see "The judges of the combination").

### Three ways to build a page

| Way | Who | What they write | Shows on the flow diagram and screen wall |
|---|---|---|---|
| Content page | Content designer | One markdown file per page and the journey's `journey.yaml` | Yes |
| Custom page | Interaction designer, with their agent | `type: custom` in the page's `.md` plus `template:` in `journey.yaml`: a hand-written Nunjucks view. Behaviour goes in `app/lib/<journey>/hooks.js`. Words still come from the markdown (`hint`, `errors`, `text:`) | Yes, once `links:` lists the pages its template links to |
| Plain Kit page | Interaction designer, with their agent | A view in `app/views` and routes, as in any Kit prototype. Hand-built routes win a clash with a content journey | No |

On the real-journey base, a fourth kind of page is there without anyone writing it: **an untouched real page**, served by the real frontend at its real URL. A designer takes one when they want to change it, and it becomes a content page or a custom page.

Sources, checked:

- `custom` is a page type in the fresh repo (`content-driven-prototype/content/README.md`, "Settings by page type"; `content-driven-prototype/app/lib/journey-engine/loader.js` refuses a custom page with no `template`).
- Any page type can also take its own `template:`, keeping the engine's validation for its type (`template = entry.template || TEMPLATE_BY_TYPE[type]` in the same loader).
- `links:` is NRF-only:
  - it is in `nrf-prototypes/app/lib/journey-engine/loader.js` (`buildLinks`) and `flow.js` (`getEdges`)
  - it is missing from the fresh repo's loader and `flow.js`
  - increment 2 ports it
- In NRF, 24 `template:` entries across 5 content journeys render a hand-written view. 14 page files are `type: custom`; the rest keep a standard type, such as radios or checkboxes, with their own view.
- Hooks run to 642 to 2,321 lines per journey in NRF (`nrf-prototypes/app/lib/lpa-manage-1/hooks.js` is the largest). The fresh examples are 11 to 36 lines.
- NRF mounts 19 older hand-built journeys beside its content journeys. The fresh repo keeps the same mount: hand-coded journeys listed in `content-driven-prototype/app/config/shared/journeys.yaml` mount first, so they win a clash (`content-driven-prototype/app/routes.js`).

### Who does what

- **Content designer:** words and flow, in markdown and `journey.yaml`, by hand or with an agent.
- **Interaction designer:** custom templates, hooks and plain Kit pages, with their agent.
- That is how NRF works.
  - Since 1 September 2026, all 150 non-merge commits to NRF's per-journey hooks and its content journeys' custom views are by Henry Neves-Charge, their interaction designer (`git log` in `nrf-prototypes`).
  - He works through Claude Code.
  - Their content designer made 141 copy-only commits.
- Which of our three designers takes which role is the UCD team's call. Our most active designer already works like NRF's interaction designer, through Claude Code on the web.

## Familiar to designers

The new repo is the GOV.UK Prototype Kit our designers already use. The content engine sits inside it.

| | Heroku today | The new repo |
|---|---|---|
| Prototype Kit | 13.20.7 (`GB-notification-service/package.json`) | 14.0.1, from the fresh repo |
| govuk-frontend | 6.3.0 | 6.6.0, checked in the lift. The real plants frontend is on 6.6.0 too (`trade-imports-plants-frontend/package.json`) |
| MoJ Frontend | 9, as a Kit plugin | 9, as a Kit plugin, checked in the lift |
| Start it | `npm run dev` | `npm run dev`. On the real-journey base, the same command starts the real frontend too |
| Editor preview | `.claude/launch.json`, port 3000 | The same launch config |
| Hosting | Heroku, every push to `main` | CDP behind a password, every green merge to `main` |
| Data | Hand-written modules plus real commodity and postcode data | The real services' stub data, by a sync, plus Heroku's postcode lookup |

### What stays the same

- The commands: `npm run dev`, `npm run serve`, `npm start`.
- Nunjucks views in `app/views`, with the Kit's own layouts.
- Express routes, and `req.session.data`.
- Design System macros from govuk-frontend, and MoJ macros.
- The Kit's automatic routes for a view with no route.
- Claude Code on the web, Claude Code desktop and Cursor, as each designer uses now.

### What is new

- A `content/` folder: one markdown file per page and a `journey.yaml` per journey.
- A loader that refuses a broken journey and says why in plain words.
- Heroku's 16,925-line `app/routes.js` moves across as it is.
- Pages designers work on move into custom pages and per-journey hooks as they are converted.
- The tools page per journey: screen wall, flow diagram and scenarios.
- Preview links, errors off, participant details and handoff dates.
- Walkthrough videos and a demo page, made by one command.
- After Pilot A: a prototype that starts as today's real journey, with "take", "let go", a pin and a ledger.
- A daily branch and a pull request with checks, in place of straight to `main` for the one designer who still does that.

### The Kit 13 to 14 gap

Heroku is on Kit 13.20.7; the new repo starts from Kit 14.0.1.

Kit 14 brings Express 5. Checked in the source:

| Change | What it means for the lift | Source |
|---|---|---|
| Express 5 needs named wildcards | Heroku has 3 bare `'*'` routes, at lines 13447, 13448 and 13454 of `GB-notification-service/app/routes.js`. Each becomes the named form | NRF pull request 43 made the same change in its own route files |
| Express 5's router | Heroku's version mount copies routes by reading the router's internals (`copyRouterStack` in `GB-notification-service/app/lib/version-mount.js`). Not yet checked on Express 5; the lift's smoke test proves it | — |
| The `rebrand` setting goes | `app/config.json` drops it; Kit 14 no longer needs it | `content-driven-prototype/ISSUES.md` |
| Kit 14 bundles its own dependencies | Code that `require`s `express` needs its own dependency. Heroku requires none directly | `content-driven-prototype/ISSUES.md` |
| The lockfile | It must start from the one Kit 14's `create` wrote, and be updated, not deleted and regenerated. A regenerated one fails `npm ci` | `content-driven-prototype/ISSUES.md` |
| Node | Kit 14 needs Node 22 or later; the fresh repo uses 24. Heroku pins none. CI and hosting both read `.nvmrc` | `content-driven-prototype/.nvmrc`, `content-driven-prototype/ISSUES.md` |
| govuk-frontend 6.3.0 to 6.6.0 | Lifted views move up three minor versions. Each changelog item between them is checked against the lifted views | `GB-notification-service/package.json`, `content-driven-prototype/package.json` |

**What NRF's attempt shows.** NRF pull request 43, "fix: clear Dependabot alerts" (`gh pr view 43 --repo DEFRA/nrf-prototypes`):

- Opened by Engin Gem on 17 November 2026. It moved Kit 13.17.0 to 14.0.2.
- Its code change was 6 lines in 3 route files: two `/*` wildcards to `/*splat`, reading `req.params.splat`, and archiver 8's `ZipArchive`.
- Its one check, "Run E2E Tests", failed. It was closed unmerged the same day, with no comment.
- The check failed on Node, the gap table's Node row. NRF's CI set up Node 20.20.2 (`nrf-prototypes/.github/workflows/test.yml`; `content-driven-prototype/ISSUES.md` records it).
- The Kit's web server then refused to start: "The GOV.UK Prototype Kit only supports Node v22 or later". It failed 41 seconds in, and no test ran (run 44133868834).
- So the attempt tells us nothing about which routes break. The lift's smoke test is where we find out.
- The same day Henry committed the non-Kit bumps straight to `main`, so archiver 8 landed and Kit 14 did not. He says he plans to upgrade over Christmas.

## What parity covers

| What designers have now | Where | How the new repo gives it | When |
|---|---|---|---|
| Every Heroku version and page | Heroku | Lifted as live plain Kit pages, at the same paths. Designers edit the latest version of each journey; older versions are frozen by the latest-version guard hook | Increment 3 |
| Commodity search and the postcode-to-address lookup | Heroku | Moved with the lift: the commodity data and the full Companies House lookup, kept out of every clone. Commodity search then reads the real services' data; the postcode lookup stays Heroku's | Increments 3 and 5 |
| Realistic data that real rules accept | Plants prototype and real app | The real services' stub data, synced from main | Increment 5 |
| Dashboard, address book, templates, sign-in | Heroku | Custom pages with words in markdown and `links:` | Increment 6 |
| Germinal products journey | Heroku | A content journey, with custom pages for the hard pages | Increment 7 |
| Index grouped by status, "Last updated", "Design changes" | Heroku | Heroku's own index, lifted to `/heroku`, then the generated homepage | Increments 3 and 7 |
| URL switches for two designs, demo start routes | Heroku | Lifted as they are; later copy variants, the compare page and live scenarios | Increment 3 |
| Walkthrough videos and the demo page | Plants prototype | Ported to the light tool's scenarios and examples: a video, a picture per page and a trace, before Pilot A | Increment 8 |
| "As built" differences per page | Heroku | Lifted as they are; then generated from the diff of the walkthrough traces and the real app's | Increments 3 and 13 |
| Page maturity and signed-off checks | Plants prototype and real app | Read into handoff state | Increment 13 |
| Real code on stubs | Plants prototype | The real frontend in stub mode underneath the light tool. The spike ran the published plants image this way, and the real FIT smoke passed through it | Increment 14 |
| Starting a design release from today's real journey | Plants prototype | An empty overlay pinned to main: every page real until taken | Increments 14 and 15 |
| Catching a release up with the real service | Plants prototype | A pin bump, a key-by-key word merge and a "changed since you took it" list | Increment 16 |
| Examples made by replaying the real pages | Plants prototype | Content journeys: `preview.data` and live scenarios. On the base: `happy-path.json` replayed against the real routes at the pin, into each participant's browser | Increments 7 and 14 |
| Service map | Plants prototype | The flow diagram for designers, on content journeys. The service map's navigation reading feeds the page export, and the screen wall and flow diagram of an overlay's untouched real pages | Increments 2, 6 and 7 for content journeys; 14 and 15 for untouched real pages |

The plants prototype stays live until increment 22, so nothing it gives is lost while these land.

## Why bridge wins, and what the others give that we take

### Why bridge

- **Proven by non-developers.** NRF's content designer made 141 copy-only commits with no developer (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/their-setup.md`, "Who does what now"). Their interaction designer builds the custom pages and hooks with Claude Code.
- **Built where designers work.** Our designers made 86 commits in Heroku against 5 in the plants prototype since 1 October (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, Summary). Bridge lifts Heroku in first, then pilots on germinal products, where that work is now.
- **Same Kit as Heroku.** Designers keep the commands, Nunjucks, routes and Design System macros they know.
- **Starts from today's real service.** The real journey runs underneath the light tool, pinned to a main commit. A designer copies only the pages they take. Heroku never gives designers that.
- **Feeds the route engineering already runs.** Today engineering traces a pinned Heroku commit and distils it into a build-loop backlog (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, section 3b). A handoff from the light tool becomes a pair of trace sets for the same route.
- **Cheap to stop.** Two pilot gates, each with a stop rule. The lift is worth keeping even if Pilot A fails.

### What we take from fork

| Taken | Why |
|---|---|
| The work around the journey as its own increment, now converted from lifted pages and before Pilot A | It is most of what designers change now (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/ours-heroku.md`, section 5) |
| Designers never lose a working tool | The lift gives every Heroku page before Pilot A; Heroku stays live until the pilot starts |
| A short `CLAUDE.md`, a launch config for the preview and a session-start hook | 25 of 31 recent Heroku commits by the most active designer are co-authored by Claude (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, "How designers work in it now") |
| Pilot measures: the same change in both tools, a log of every developer wait, a handoff a developer reads | Measures speed and dependency, not just liking |
| One live version per content journey; old versions are handoff tags and frozen copies. Lifted Heroku versions are the exception: live, with only the latest edited | NRF's two versions of one journey differ by 23 pages and 373 lines of hooks; Heroku has 9 copies |
| A fidelity table for each page ported from Heroku | Shows what moved and what did not |
| Both NRF agent guard hooks | Ask before changing shared copy; ask before editing an old version (`nrf-prototypes/.claude/hooks/`) |
| Fix `answerLabels` and make condition typos fail closed, then send both upstream | One broken journey takes down all content pages today (`content-driven-prototype/app/lib/journey-engine/loader.js`) |
| axe in the smoke test, and an "as built" note per page from a front-matter field | Accessibility in CI; build differences shown per page |
| Heroku's index ideas: status groups, "Last updated", "Design changes" | Designers already communicate this way (`GB-notification-service/app/views/index.html`) |
| NRF's Defra ID mock pages | Our service signs in with Defra ID (`nrf-prototypes/content/shared/defra-id/`) |
| Talk to Henry's team before building page types | So our page types match what upstream would accept |
| Heroku retired in stages, with "moves first" and "does not move" lists | No cliff edge for designers |

Not taken, since the parity ruling: fork's sampled postcode dataset. Parity needs the full Companies House lookup (122 MB in `GB-notification-service/app/data/generated/postcode-addresses/`), kept out of every clone. Neither real frontend has a postcode lookup, so the data ruling keeps it too.

### What we take from graft

| Taken | Why |
|---|---|
| Repair the plants prototype now | It stays live until increment 22, and it is visibly broken (see increment 1) |
| Preview through a throwaway session | A shared preview link overwrites the visitor's answers today (`keepSampleAnswers` in `content-driven-prototype/app/lib/journey-engine/router.js`). Fix it and send it upstream |
| Error states made by submitting blank through the engine's validation | No hand-written error states |
| "Changed since handoff" that also watches the page's `journey.yaml` rules and its copy variants, comparing contents | Theirs watches one markdown file (`gitHistory` in `content-driven-prototype/app/lib/journey-engine/history.js`) |
| Errors off as a session switch, with a test | The fresh repo has errors off but no test (`errorsOff` in `content-driven-prototype/app/lib/journey-engine/router.js`, footer link in `content-driven-prototype/app/views/layouts/main.html`). NRF has a test to port (`nrf-prototypes/tests/e2e/nrf-request-to-use-1-1.spec.js`, "with errors switched off") |
| Handoff dates wired into the real app's maturity and signed-off promotion | The build loop then notices later changes (`trade-imports-workspace/.claude/rules/signed-off-pages.md`) |
| Lazy loading on the screen wall and no CDN, from the start | NRF's wall needed a troubleshooting guide (`nrf-prototypes/docs/troubleshooting-screen-wall.md`); their flow diagram loads ELK from jsDelivr |
| A "Ready for development" table on the wall, with frozen pictures | One place to see what is handed over |
| A second named owner for any code in the real platform | No single-person dependency |
| A one-page designer guide in the shape of their content guide | `content-driven-prototype/content/README.md` |
| A monthly check of their repos, with credit in each copied file's header | The licences ask for credit (`content-driven-prototype/LICENSES/`) |
| A shared package of engine-agnostic tools, each engine supplying an adapter | Their `content-driven-prototype/PLAN.md` already plans a package; their `toFlowJson` fits the adapter |

### What we take from the fresh-from-main options

Five options were probed in the scratchpad and judged; the combination takes a part from four of them (`fresh-from-main/options.md`, "What we keep and drop from each option").

| Option | Kept | Dropped |
|---|---|---|
| Proxy overlay | The base, write-through, the ledger, walkthroughs through the proxy | Patch by CSS selector and HTML eject as designer tools |
| Shared definitions | The words, fields and options export for taken pages; per-page base commit and hash; the key-by-key merge; obligation checks worded "needs engineering" | Recorded view models, the production view recorder, the generated full journey |
| Trace crawl | The page-model diff, as a "changed since you took it" list; the prototype-against-real walk check | The HTML-to-NRF classifier; frozen HTML pages |
| Static export | The prototype-only list; leaving volatile comments out of generated files | The full-journey exporter, the vendor branch of exports, the ported real chrome |
| Plants prototype lite | Its finding that real pages are set-agnostic; per-page three-way merge for taken templates | Sparse releases inside the plants prototype; the animals twin |

### Kept from bridge and fork, not NRF

- **Publish waits for tests.** NRF publishes even when tests fail (`nrf-prototypes/.github/workflows/test.yml`, `publish.yml`).
- **The cost:** a red test now holds a designer's change back.
  - NRF keeps the two apart so its content designer sees a change live at once.
  - Copy edits caused some of NRF's 7 red runs on 9 October 2026 (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/their-setup.md`, "Straight to main, published on every push").
  - Increment 2 says what happens when a check blocks, and Pilot A measures it.

### Considered later, not planned

- **Words as markdown in the real frontend** (graft's increment 4). It would make words-back a file copy. It changes the real service's copy format, so consider it only after Pilot B passes.
- **Flow rules that reorder real pages.** High risk, because the real guards fight them. A taken page can link anywhere, and increment 15 lets a new page sit between two real pages.

## Increments

The build loop has finished. `backlog.json` holds 72 rows: 62 done, 4 deferred, 4 merged into others and 2 dropped. All on `feat/NO_JIRA-design-prototype`, with no pilots and no gates.

Generated from `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/backlog.json`, in backlog order:

| # | Row | Increment | Status | Repos | Waits for |
|---|---|---|---|---|---|
| 1 | `inc-025` | The workspace knows the design prototype: its roster entry, gate rungs and doc page | done | workspace | — |
| 2 | `inc-002` | Stand up the design prototype on the CDP template with the content engine, hardened | done | design prototype, workspace | 1 |
| 3 | `inc-008` | Real-journey base: the real plants and animals frontends in stub mode under the design prototype, pinned, behind its password | done | plants frontend, animals frontend, design prototype | 2 |
| 4 | `inc-018` | Take a page: a designer changes one real page and walks on through the real journey | done | design prototype, workspace | 3 |
| 5 | `inc-019` | Reality back and the ledger: a designer moves to a newer main and reads what changed and what the real service refused | done | design prototype, workspace | 4 |
| 6 | `inc-022` | Taking a live-data page: check answers, the hub, the dashboard and the pickers show the participant's own answers | done | plants frontend, animals frontend, design prototype | 4, 5 |
| 7 | `inc-014` | Lift the Heroku prototype: everything designers do in Heroku today, in the design prototype | done | design prototype | 2 |
| 8 | `inc-007` | Around the journey: dashboards, address book, templates and sign-in as custom pages with words in markdown | done | design prototype | 7 |
| 9 | `inc-023` | Realistic data from the real services, kept in step with main by a sync | done | design prototype | 3, 7, 8 |
| 10 | `inc-011` | Walkthroughs and the demo page, on content journeys, lifted Heroku journeys and the base | done | design prototype | 3, 7 |
| 11 | `inc-010` | Handoff as a trace-based source for the requirements pipeline | done | design prototype, workspace | 5, 10 |
| 12 | `inc-004` | Date, reveal, task list and add-another page types for the content designer | done | design prototype | 8 |
| 13 | `inc-009` | Words back: changed words on taken pages become a copy patch for the real frontend | done | workspace | 4, 11 |
| 14 | `inc-024` | Adopt a content journey onto the base | done | design prototype | 4, 8 |
| 15 | `inc-026` | Cut running the real frontends behind the design prototype, and the tim commands that ask a running prototype | done | design prototype, workspace | — |
| 16 | `inc-027` | Take a snapshot: a real journey at a commit becomes a content journey designers build on | done | design prototype, workspace | 15 |
| 17 | `inc-028` | Snapshots show the real pages as rendered: the capture traces joined to the source | done | design prototype, workspace | 16 |
| 18 | `inc-044` | Snapshots lay out the real pages as rendered, with their error states, custom pages and a hub worked out from the answers | done | design prototype, workspace | 16, 17 |
| 19 | `inc-045` | A snapshot keeps the error states the traces show, with their pictures on the page's card | done | design prototype | 16, 17, 18 |
| 20 | `inc-046` | A snapshot writes the pages its content files cannot say as custom pages that list their links | done | design prototype | 16, 17, 18, 19 |
| 21 | `inc-047` | A snapshot's hub, dashboard and check answers are worked out from the participant's own answers | done | design prototype | 16, 17, 18, 20 |
| 22 | `inc-029` | Snapshots carry their reference data and the frontend's own styles and images | done | design prototype, workspace | 16 |
| 23 | `inc-030` | The first snapshots: high-risk plants, live animals and germinal products | done | design prototype, workspace | 17, 18, 19, 20, 21, 22 |
| 24 | `inc-031` | Copy a journey, Not built yet, and handoff and words back from the comparison with the real source | done | design prototype, workspace | 16 |
| 25 | `inc-032` | Move a journey onto a newer snapshot, and see the real changes since its snapshot | done | design prototype, workspace | 23, 24 |
| 26 | `inc-048` | A move lists the clashes and what engineering removed, and keeps the designer's added pages | done | design prototype | 23, 24, 25 |
| 27 | `inc-049` | After a move, the Not built yet list shows what is now built, and each copy moves on its own | done | design prototype | 23, 24, 25, 26 |
| 28 | `inc-050` | Each move's report is kept and shown on the journey's move page, with old, new and designer pictures side by side | done | design prototype | 23, 24, 25, 26, 27 |
| 29 | `inc-051` | A journey's real changes since its snapshot, and how far behind the frontend's main it is | done | design prototype | 23, 24, 25, 26, 27, 28 |
| 30 | `inc-033` | Catch up with Heroku once, and check conversions side by side | done | design prototype | 15 |
| 31 | `inc-034` | The prototype's own layout, includes and data for converted Heroku pages, with the full UK postcode lookup | done | design prototype | 30 |
| 32 | `inc-035` | Heroku's intro and checker pages, and its index of versions, as content journeys | done | design prototype | 31 |
| 33 | `inc-052` | Heroku's root notification flow to consignment details, as a content journey | done | design prototype | 32 |
| 34 | `inc-056` | Heroku's root notification flow from animal identification to the transporter, as content journey pages | done | design prototype | 33 |
| 35 | `inc-057` | The walkthroughs choose an answer in a type-ahead search | done | design prototype | 34 |
| 36 | `inc-054` | Heroku's root notification flow from documents to the submitted page, as content journey pages | done | design prototype | 35 |
| 37 | `inc-055` | Heroku's root notification overview and dashboard, as content journey pages | done | design prototype | 36 |
| 38 | `inc-053` | The pages around Heroku's root notification flow, as content journey pages | done | design prototype | 37 |
| 39 | `inc-036` | Sign-in to dashboard: the 19 pages converted before, and its dashboard, on the prototype's own code | done | design prototype | 31 |
| 40 | `inc-058` | Sign-in to dashboard: the notification from its type to the transporter, on the prototype's own code | done | design prototype | 39 |
| 41 | `inc-059` | Sign-in to dashboard: documents to the submitted page and the address pages, on the prototype's own code | done | design prototype | 40 |
| 42 | `inc-037` | Cross-journey dashboard: all 36 pages on the prototype's own code | done | design prototype | 31 |
| 43 | `inc-038` | Heroku's newest version, the notification: its question pages, check answers and submit as a content journey | done | design prototype | 31 |
| 44 | `inc-039` | Heroku's newest version, around the notification: every other page, with the dashboard, address book and postcode lookup, templates and hub | done | design prototype | 31 |
| 45 | `inc-072` | Converted journeys link to no lifted page: amend, copy as new, make template and the template actions in sign-in to dashboard and the cross-journey dashboard | done | design prototype | 44 |
| 46 | `inc-073` | Heroku's newest version: the address book without tabs and with a transporters tab, and address types added as you use them, in its content journey | done | design prototype | 44 |
| 47 | `inc-040` | Heroku's /testing3 version (Round 2, live animals) from the notification type to additional animal details, as a content journey | done | design prototype | 43, 44 |
| 48 | `inc-060` | Heroku's /testing3 version (Round 2, live animals) from arrival details to the documents, as content journey pages | done | design prototype | 47 |
| 49 | `inc-061` | Heroku's /testing3 version (Round 2, live animals) from roles and addresses to the submitted page, with the overview, as content journey pages | done | design prototype | 48 |
| 50 | `inc-062` | Heroku's /testing3 version (Round 2, live animals): its dashboards and notification actions, as content journey pages | done | design prototype | 49 |
| 51 | `inc-063` | Heroku's /testing3 version (Round 2, live animals): its templates and address book, as content journey pages | done | design prototype | 50 |
| 52 | `inc-041` | Heroku's /testing4 version (Round 1, germinal products) from the notification type to additional animal details, as a content journey | done | design prototype | 51 |
| 53 | `inc-064` | Heroku's /testing4 version (Round 1, germinal products) from arrival details to the documents, as content journey pages | done | design prototype | 52 |
| 54 | `inc-065` | Heroku's /testing4 version (Round 1, germinal products) from roles and addresses to the submitted page, with the overview, as content journey pages | done | design prototype | 53 |
| 55 | `inc-066` | Heroku's /testing4 version (Round 1, germinal products): its dashboards and notification actions, as content journey pages | done | design prototype | 54 |
| 56 | `inc-067` | Heroku's /testing4 version (Round 1, germinal products): its templates and address book, as content journey pages | done | design prototype | 55 |
| 57 | `inc-042` | Heroku's as-built version (Design release 1, as built) from its start to the transporter, with its notes on how each page was built, as a content journey | done | design prototype | 31 |
| 58 | `inc-068` | Heroku's as-built version (Design release 1, as built) from the documents to the submitted page, with the overview and dashboard, as content journey pages | done | design prototype | 57 |
| 59 | `inc-069` | Heroku's as-built version (Design release 1, as built): its own address book and postcode lookup, as content journey pages | done | design prototype | 58 |
| 60 | `inc-070` | Heroku's /testing version (Round 1, live animals) from its start to the transporter, as a content journey | done | design prototype | 31 |
| 61 | `inc-071` | Heroku's /testing version (Round 1, live animals) from the documents to the submitted page, with the overview and its dashboard, as content journey pages | done | design prototype | 60 |
| 62 | `inc-043` | Delete the Heroku lift: every lifted file and the lift machinery | done | design prototype, workspace | 32, 33, 34, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61 |

The first 14 rows were ordered to build the combined proposal early:

- the factory, then the light tool on the CDP template
- fresh from main straight after: the base, taking a page, reality back with the ledger, live-data pages
- then parity: the Heroku lift and the work around the journey, realistic data
- then the bridge: walkthroughs, the demo page and the trace-based handoff
- then improvements: page types, words back, adopt

Combined rows: the old stand-up and hardening rows are one (inc-002); reality back and the ledger are one (inc-019); the four page types are one (inc-004); walkthroughs through the base split between inc-011 and inc-010.

Two parts of the 15 December snapshot design undid some of what the first 14 rows built:

| Ruling | Row that did it | What went |
|---|---|---|
| 15 December: snapshots replace running the real frontends behind the prototype | `inc-026` | The real-journey base, taking a page, reality back with the ledger, live-data pages, adopt and the data sync (`inc-008`, `inc-018`, `inc-019`, `inc-022`, `inc-024`, and the base parts of `inc-023`, `inc-011`, `inc-010` and `inc-009`). Snapshots (`inc-027` onwards) took their place |
| 15 December, in the snapshot design: convert every Heroku version once, then delete the lift | `inc-043` | The Heroku lift (`inc-014`). inc-007's pages around the journey were redone on the prototype's own code (`inc-036`, `inc-037`, `inc-058`, `inc-059`). Every Heroku version is now a content journey (`inc-033` to `inc-042` and `inc-052` to `inc-073`) |

Those rows stay `done` in `backlog.json`: they were built, and the later rows record what replaced them.

Rows not built keep their ids in `backlog.json`, so no id is reused:

| Row | Was | Now |
|---|---|---|
| `inc-003` | Harden the engine | Merged into `inc-002` |
| `inc-020` | Ledger | Merged into `inc-019` |
| `inc-021` | Walkthroughs and traces through the base | Merged: walkthroughs into `inc-011`, `tim capture` into `inc-010` |
| `inc-006` | Add-another page type | Merged into `inc-004` |
| `inc-005` | The germinal products pilot slice | Dropped: it was Pilot A's slice |
| `inc-016` | Germinal journey smoke and `happy-path.json` | Dropped by the snapshot design: nothing walks a running real frontend any more |
| `inc-001` | Repair the plants prototype | Deferred (`deferred.md`) |
| `inc-012` | Retire the plants prototype and slim down | Deferred (`deferred.md`) |
| `inc-015` | Retire the Heroku prototype | Deferred (`deferred.md`) |
| `inc-013` | A shared tools package with NRF | Deferred (`deferred.md`) |
| `inc-017`, Pilot A, Pilot B | The second spike and the two pilots | Removed |

The numbered sections below ("1. Repair the plants prototype" to "24. Retire the Heroku prototype") are the earlier revision's detail, numbered by the superseded table that follows. Their reasoning still holds wherever it does not gate on a pilot, the second spike or the platform's answer.

### Superseded: the earlier order, with two pilots

| # | Row | Increment | A designer can, at the end | Risk | Waits for |
|---|---|---|---|---|---|
| 1 | `inc-001` | Repair the plants prototype | Open a deployed plants prototype that matches today's real service, with a current demo page, at an address kept out of the public repo | Low | — |
| 2 | `inc-002` | Stand up the light tool | Change words and flow in markdown and journey.yaml, by hand or with their own agent, and see it live on a password-protected URL | Low | — |
| 3 | `inc-014` | Lift the Heroku prototype | Do everything they do in Heroku today, in the new repo, on its hosted copy | Medium | 2 |
| 4 | `inc-003` | Harden the engine | Share a preview link that never overwrites anyone's answers, run research with errors off, and see error states without writing them | Medium | 2 |
| 5 | `inc-023` | Realistic data from the real services | See the same commodities, countries, ports, addresses and transporters as the real service on their pages, and get changes on main without anyone copying them | Medium | 2, 3 |
| 6 | `inc-007` | Around the journey | Change dashboard, address book, templates and sign-in words alone in markdown, see those pages on the flow diagram and screen wall, and change their layout through their agent | Medium | 3, 4, 5 |
| 7 | `inc-005` | The germinal products pilot slice | Run a crit and a research round on germinal products in the new repo | Medium | 3, 4, 5 |
| 8 | `inc-011` | Walkthroughs and the demo page | Run one command and get, for every scenario, a video, a picture of each page, a trace and a demo page to send stakeholders | Low | 3, 7 |
| 9 | `inc-016` | Germinal journey smoke and happy-path.json | Seed and walk a germinal products prototype end to end | Low | — |
| 10 | `inc-017` | Real-journey base spike: germinal products, a designer and a hosted-shaped start | — (a checkpoint, no merges) | Medium | 9 |
| **Pilot A** | `inc-pilot-a` | **Pilot A: does the UCD team choose the light tool?** | — | Medium | 5, 6, 7, 8 |
| 11 | `inc-004` | Date, reveal and task list page types | Build and change date pages, conditional reveals and a task list hub without code (content designer) | Medium | Pilot A |
| 12 | `inc-006` | Add-another page type | Build repeating items, such as commodities, without code (content designer) | High | Pilot A |
| 13 | `inc-010` | Handoff as a trace-based source for the requirements pipeline | Hand pages over and see engineering build from the comparison of their walkthrough with the real app | Medium | 8, Pilot A |
| 14 | `inc-008` | Real-journey base | Start a prototype from today's real germinal products, live animals or plants journey with one command | Medium | 9, 10, Pilot A |
| 15 | `inc-018` | Take a page | Change a page in markdown or GOV.UK macros, or add a new page between two real pages, and walk on through the real journey | High | 5, 14 |
| 16 | `inc-019` | Reality back | Move their prototype to a newer main and read, in plain words, what changed under it | Medium | 15 |
| 17 | `inc-020` | Ledger | Read, with a researcher, what the real service refused and what is not built yet | Low | 15 |
| 18 | `inc-022` | Taking a live-data page | Take check answers, the hub, the dashboard or a picker and still see the participant's own answers, and run research on the base | Medium | 10, 15 |
| 19 | `inc-024` | Adopt a content journey onto the base | Run an earlier journey on today's real journey, keeping their changes | Medium | 15, Pilot A |
| 20 | `inc-009` | Words back | Change words and see them reach the real service through a pull request they did not write | Low | 15 |
| 21 | `inc-021` | Walkthroughs and traces through the base | Send a walkthrough video of a prototype on the base, and see engineering distil its traces beside the real app's | Low | 8, 14 |
| **Pilot B** | `inc-pilot-b` | **Pilot B: does the bridge pay?** | — | Medium | 16, 17, 18, 20 |
| 22 | `inc-012` | Retire the plants prototype and slim down | Work in one place, from one short guide | Low technically, medium for people | 5, 8, Pilot B |
| 23 | `inc-013` | A shared tools package with NRF | Get NRF's wall and export fixes without us copying them by hand | High: depends on another team | Pilot A |
| 24 | `inc-015` | Retire the Heroku prototype | Stop keeping two prototypes: Heroku is archived read-only, with past research rounds still at their URLs | Low technically, medium for people | Pilot A |

Increments 1, 9 and 10 are independent of Pilot A and can run at any point before it. Increment 10 must pass before increment 14 starts.

Increments 3 to 8 are the parity work, with Sam's data and walkthrough rulings. They all land before Pilot A.

Increments 11 and 12 are content-designer improvements:

- each converts custom pages to content pages
- nothing waits on them

Increments 13 to 21 are the bridge. They start only after Pilot A passes:

- 13 is the trace-based handoff
- 14 to 19 are fresh from main: the base, taking a page, reality back, the ledger, live-data pages and moving an older journey onto the base
- 20 and 21 carry words and traces from the base to engineering

Row ids are stable. The display numbers in the first column do not match them:

- `inc-014` is the lift and `inc-015` the Heroku retirement, from the parity revision
- `inc-016` to `inc-022` are the options paper's rows (`fresh-from-main/backlog-changes.json`), adjusted for the spike and the judges
- `inc-023` (realistic data) and `inc-024` (adopt) are new in this revision
- `inc-008` keeps its id, rewritten from the as-built import to the real-journey base

### Which rows survive a failed pilot

**Superseded.** There are no pilots and no second spike: every row builds.

| Gate | If it passes | If it fails, dropped | If it fails, still built |
|---|---|---|---|
| Increment 10, the second spike run | Increment 14 starts | Depends on the check: see "Increment 10's fallbacks" | Everything before Pilot A |
| Pilot A | Every later row | Increments 11 to 23, and Pilot B. The plants prototype stays live with its sync | Increments 9 and 10. Increment 24, if the designers stay in the new repo. If they unfreeze Heroku, it is dropped too |
| Pilot B | Every later row | Nothing at once. Words back stops being used on the real service, and words go through the trace-based handoff. If no designer starts prototypes from the base, increment 22 is dropped and the plants prototype stays | Increments 13 to 21 while designers use them; 23 and 24 |

### 1. Repair the plants prototype

**Deferred** (`deferred.md`): the design prototype does not need it, and the plants prototype is not a repo the backlog builds.

It stays live until the light tool has realistic data, walkthroughs and fresh from main (increment 22), so it must work.

- Stop the silent GitHub Pages failure: remove `continue-on-error: true` from the publish steps in `trade-imports-plants-prototype/.github/workflows/check-pull-request.yml` (4 uses on `main`). Pages publishing has failed since 28 October.
- Merge or close the open weekly sync pull request 42 ("Sync upstream/main - sync/upstream-2026-12-07"). Merge with a merge commit, never a squash (`trade-imports-workspace/docs/repos/trade-imports-plants-prototype.md`).
- **Merge the designer's pull request 26**, "a push to main can skip the walkthrough videos, and the deployed address stays private", with its workspace twin, `DEFRA/trade-imports-workspace` pull request 181. Fix its red "Design release canary" check first.
  - Why merge: it is the only open request from a real designer, open since 28 October, and it is 4 files.
  - It takes the deployed address out of the public repo (`trade-imports-plants-prototype/PROTOTYPE.md`, `trade-imports-plants-prototype/README.md`). The new tool needs the same rule.
  - It stops most pushes to `main` making videos. A 2,115-file push of videos and pictures is the likely, unmeasured, cause of the Pages failure (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, "What is broken").
- Remove the deleted Sonar hooks from the prototype's `.claude/settings.json`.
- Correct "It is not deployed yet" in `trade-imports-plants-prototype/PROTOTYPE.md`, without writing the address in.

| | |
|---|---|
| Repos | `trade-imports-plants-prototype`, `trade-imports-workspace` |
| Cost and risk | Small. Low |

### 2. Stand up the light tool

Now `inc-025` (the workspace half: `repos.json`, gate rungs, the doc page, the rule-2 exemption and the nightly line) and `inc-002` (the repo, with the hardening of increment 4 folded in).

#### The repo

- **Changed by Sam's ruling:** Sam creates `DEFRA/trade-imports-prototype` from the CDP Portal with the CDP prototype template (`DEFRA/cdp-node-prototype-template`, Kit 14.0.4), and `inc-002` brings in `content-driven-prototype`'s engine at a recorded commit. `inc-002` also requires a way to merge NRF's later engine changes from that commit, such as an `upstream` remote or a sync command like the plants prototype's `sync:upstream`. Offering ours upstream is in `deferred.md`.
- Superseded: create `DEFRA/trade-imports-prototype` from `content-driven-prototype`, kept as a git remote called `upstream`, not a one-off copy.
- It supports all three ways to build a page from day one: content pages, custom pages and plain Kit pages.
- Port the NRF fixes the fresh repo lacks. It is 32 engine commits behind (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/nrf-diff.md`):

| Fix | NRF source |
|---|---|
| `links:` on a page entry, so custom pages join the flow diagram and screen wall. The fresh repo has none | `nrf-prototypes/app/lib/journey-engine/loader.js` (`buildLinks`), `flow.js` (`getEdges`) |
| Background git snapshot for handoff history (one homepage spawned 276 git processes) | `nrf-prototypes/app/lib/journey-engine/history.js` |
| "Changed since handoff" compares contents; hand over again on the same day | same |
| UK postcode checking and email format | `nrf-prototypes/app/lib/journey-engine/validation.js` |
| `includes` condition, `:::each`, `\| list` filter | `nrf-prototypes/app/lib/journey-engine/expressions.js`, `markdown.js` |
| Screen wall: aligned branch rows, lazy loading | `nrf-prototypes/app/assets/javascripts/tools/screen-wall.js` |
| JPG export waits and clears cookies per screen | `nrf-prototypes/app/lib/journey-engine/screenshots.js` |
| Latest-version and shared-copy guard hooks | `nrf-prototypes/.claude/hooks/` |
| Survey links and journey-wide research links | `nrf-prototypes/app/views/layouts/main.html` |

- Vendor the flow diagram's layout library, so there is no CDN.

#### Hosting

Settled by Sam's ruling, as NRF does it: the CDP prototype template, basic auth on by default for prototypes in CDP, the password a `PASSWORD` secret in the CDP Portal, `USE_HTTPS=false` (`content-driven-prototype/README.md`, "Hosting on CDP"). Sam sets the secret (`deferred.md`). The image sets `USE_HTTPS=false` itself (`inc-002`), so no CDP variable is needed.

- Host on CDP with basic auth. Sam creates the service in the CDP Portal; we write nothing to CDP platform repos.
- **The address stays private.** Neither the hosted address nor the password is written into the public repo; Sam gives both to each designer directly, as pull request 26 does for the plants prototype.
- Publish on every merge to `main`, and only once its checks pass.
- **Handoff tagging is proven in CI.** The fresh repo's CI has never created a tag: its Publish workflow skips run 1 (`if: github.run_number != 1` in `content-driven-prototype/.github/workflows/publish.yml`), failed on run 2 (run 39936269882), and its one tag was pushed by hand. NRF's tags work (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/their-setup.md`, "Handoff: git as the database").
- Criterion: a test handoff date merged to `main` creates `handoff/<journey>/<date>` in CI, and the hosted copy serves `/handoffs/<journey>/latest/<page>`.

#### When a check blocks a change

| Question | Answer |
|---|---|
| What runs on a copy-only change | A change to `content/**/*.md` alone, with no `journey.yaml`, runs a smaller check: the loader, the smoke spec and axe. Every other change runs the full suite |
| What a red check stops | The designer's merge. The hosted copy keeps the last green version |
| Who is told | The designer, on their pull request. The check's message says in plain words whether the content or the engine is at fault, and names the engine owner |
| Who fixes it | A content fault, such as a broken `next` target: the designer, with their agent. A test that breaks on a copy-only change: the engine owner, because tests read copy from content. Fixed before the designer's next session: a standing promise listed in `deferred.md`, not a row |
| How we watch it | Pilot A counts blocked merges and how long each lasted |

#### Designers' tools and branches

Our three designers work three ways (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, "How designers work in it now"):

| Designer | Tool | Habit |
|---|---|---|
| Most active | Claude Code on the web | A branch and pull request a day, self-merged |
| Original | Cursor and Claude Code desktop | A branch and pull request, self-merged |
| Second | Not recorded | Straight to `main` |

- **Decision: a daily branch and a pull request each designer merges themselves once the check is green.** No review. Two of three already work this way. It puts the check before `main`, so a red test never hides a change already live.
- NRF goes straight to `main` because its content designer reads `main` (`nrf-prototypes/CLAUDE.md`). Here the hosted copy shows every merge within minutes, so the same need is met.
- The designer who pushes to `main` moves to the same habit. `main` requires the check to pass before a merge.

Set-up for Claude Code, on the web and desktop:

- A short `CLAUDE.md` in the style of their 72-line one. It says which files belong to the content designer (`content/`) and which to the interaction designer (custom templates, hooks, plain Kit pages).
- `.claude/launch.json` starts the dev server for the editor's preview, as `GB-notification-service/.claude/launch.json` does today (`npm run dev`, port 3000). A launch config only starts a preview; it cannot run anything else.
- A `SessionStart` hook in the repo's `.claude/settings.json` runs `git pull --rebase origin main`, so each session starts from the latest content. NRF's content designer made 39 `git pull` merges.
- `CLAUDE.md` tells the agent to cut the day's branch, pull before every push, and stop and ask when two people changed the same page.
- Both are shown working in a Claude Code on the web session by a designer, with Sam, once `inc-002` merges: a person's check in `deferred.md`. (Superseded: "before Pilot A".)

Set-up for Cursor:

- Claude Code hooks do not run in Cursor. So Cursor gets no enforced guard: no session-start pull and no guard hooks.
- Two Cursor rules in `.cursor/rules/` ask the same questions in prose: ask before changing shared copy; pull before every push.
- The pull request check is the backstop for every tool: it lists any change to `content/shared/` in its summary.

For everyone:

- A one-page designer guide in the shape of `content-driven-prototype/content/README.md`. It says who does what: the content designer in markdown and `journey.yaml`, the interaction designer in custom templates, hooks and plain Kit pages with their agent.
- One live version per content journey. Old content versions become handoff tags and frozen copies, not copied folders.
- Lifted Heroku versions are the exception (increment 3). They stay live as plain Kit pages, and only the latest of each journey is edited.

#### Workspace rules

Adding the repo to `trade-imports-workspace/repos.json` brings it under rules written for service repos. It needs a written exemption, as the plants prototype's design branches have in `trade-imports-workspace/CLAUDE.md`, rule 2.

- Add it to `repos.json` with `dockerStack: null` and `workspaceBranchSync: false`, as the plants prototype is, so the nightly dependency jobs cover it.
- Write the exemption in `trade-imports-workspace/CLAUDE.md`, rule 2, and in a new `trade-imports-workspace/docs/repos/trade-imports-prototype.md`:

| Change | Branch | Merge |
|---|---|---|
| Content: `content/**`, words and `journey.yaml` | The designer's own daily branch name; no ticket key, no same-name rule | The designer merges their own pull request on a green check, with no go needed (rule 3 does not apply) |
| Engine: `app/lib/journey-engine/`, tools, tests, CI, dependencies | `feat/EUDPA-N-<slug>` under rule 2 | A reviewed pull request under the workspace merge rule |

- **Custom templates, hooks and plain Kit pages** for one journey are the interaction designer's work, not engine work.
  - They follow the content row: the designer's own daily branch and a self-merge on a green check.
  - This is a call I made. NRF's interaction designer builds them daily, and a review on each would bring back the developer wait the tool removes.
- **Overlays on the real-journey base** (increments 14 and 15) follow the content row too: a taken page is a content or custom page. The proxy, the page export and the sync are engine work.
- **Nightly jobs.**
  - The repo deploys on merge, so the nightly jobs merge their own Dependabot and nightly pull requests there one at a time, as `trade-imports-workspace/.claude/rules/nightly.md` says.
  - No CDP test suite runs after its deployment, so it skips the 20-minute wait, as the plants prototype does.
  - A nightly job never changes `content/`.
  - Designers' merges are not nightly merges; a nightly job waits on them as on any recent commit to `main`.

| | |
|---|---|
| Repos | `trade-imports-prototype` (new), `trade-imports-workspace` |
| Cost and risk | Medium scope. Low risk: their repo is built to be copied |

### 3. Lift the Heroku prototype

Now `inc-014`, after fresh from main. Changed by Sam's ruling: there is no pilot, so no freeze and no last lift "just before Pilot A". Running the lift again from Heroku's `main` stays, for whenever it is needed. Designers checking their own latest work is a person's step in `deferred.md`.

New with the parity ruling. It gives designers everything Heroku gives, before Pilot A.

- Move Heroku's `app/routes.js` (16,925 lines), its views, the version mount, example data, client JavaScript and Sass into the new repo.

**How it mounts.** The fresh repo expects one route file per hand-coded journey (`content-driven-prototype/app/config/shared/journeys.yaml` header; `content-driven-prototype/app/routes.js`, lines 43 to 58). Heroku has one routes file and no `app/routes/` folder.

- Heroku becomes one hand-coded journey: a single `heroku` entry in `app/config/shared/journeys.yaml`.
- Its route file, `app/routes/heroku.js`, holds Heroku's `app/routes.js` as it is. Only its `require` paths change, and it exports its router.
- That file calls the version mount, as Heroku's does today (`GB-notification-service/app/routes.js`, lines 16910 to 16916). So every version keeps its path.
- The fresh repo mounts every route file at `/`. The entry's `basePath`, `/heroku`, only sets its homepage card.

**Where Heroku's index lives.** The fresh repo's own homepage, tools and research routes mount before any hand-coded journey (`content-driven-prototype/app/routes.js`). Its `router.get('/')` would hide Heroku's index at `/` (`GB-notification-service/app/routes.js`, line 14005).

- Heroku's index moves to `/heroku`, where the homepage card opens it. Its status groups, "Last updated" and "Design changes" stay as they are.
- Increment 7's generated homepage takes these on. Heroku's index stays at `/heroku` after that.

**Who wins a clash.**

- Heroku's routes win a clash with a content journey, because hand-coded journeys mount before content journeys.
- The fresh repo's homepage, tools and research routes win a clash with Heroku's.
- The fidelity table lists every clash, either way.

**Old versions.** Every lifted version is a live plain Kit page in the new repo.

- Designers edit only the latest version of each Heroku journey, as Heroku's index lists it.
- The latest-version guard hook from increment 2 is extended to lifted version folders. It asks before an agent edits an older one.

**Closing the Kit 13 to 14 gap** (see "Familiar to designers"):

- the 3 bare `'*'` routes become the named form
- the `rebrand` setting goes
- MoJ Frontend 9 loads as a Kit 14 plugin
- CI and hosting run Node 22 or later, read from `.nvmrc`
- the lockfile is the one Kit 14's `create` wrote, updated, not regenerated
- each govuk-frontend changelog item from 6.3.0 to 6.6.0 is checked against the lifted views

**Checks.**

- A smoke test opens every GET route Heroku registers (133 route registrations in `app/routes.js`), in every mounted version, and fails on a server error. It proves the version mount still works on Express 5.
- A fidelity table lists each lifted version, Heroku's index and anything that differs from Heroku.
- Each of the three designers opens their own latest work on the hosted copy. Every difference is fixed or written in with why.

**What else moves.**

- Commodity data and the full Companies House postcode lookup. The 122 MB of postcode files stay out of every clone.
- Increment 5 then points the commodity search at the real services' data. The postcode lookup stays Heroku's, because neither real frontend has one.
- Words stay where Heroku keeps them, inline in the Nunjucks views. Moving them into markdown is part of converting each page (increments 6 and 7).
- `GB-notification-service/journey-demo/` does not move. Its tests were red on 65 of 74 runs.

**The last lift.** The lift records the Heroku commit it came from, and runs again from Heroku's `main` just before Pilot A.

- A page not yet converted is copied again.
- A page converted in increment 6 or 7 is not copied again. The re-lift never puts back a plain Kit copy a conversion removed.
- Instead, the re-lift diffs Heroku's views and `app/routes.js` since the recorded commit. Each change to a converted page is applied by hand to its page file, template or hooks, and listed in the fidelity table.
- So nothing designers change in Heroku before the freeze is left behind, converted pages included.

| | |
|---|---|
| Repos | `trade-imports-prototype`, `GB-notification-service` (read only) |
| Cost and risk | Medium scope: it is mostly a copy. Medium risk: the version mount reads Express router internals, untested on Express 5. NRF's failed Kit 14 check is not a risk signal: it failed on Node 20 before any test ran |

### 4. Harden the engine

Merged into `inc-002`. Offering each fix upstream is in `deferred.md`.

Each fix goes upstream to `content-driven-prototype` as its own pull request.

- Fix `answerLabels` so each journey loads on its own, and one broken file no longer takes down every content page.
- Add shape checks so a typo in an `:::if` or row condition fails closed, not open.
- Preview through a throwaway session: a shared link never overwrites the visitor's answers.
- Error states made by submitting blank through the engine's validation.
- Errors off as a session switch. Port NRF's errors-off test (`nrf-prototypes/tests/e2e/nrf-request-to-use-1-1.spec.js`, "with errors switched off", line 920) and make it work for any journey, rather than writing one from scratch.
- axe in the smoke test.

| | |
|---|---|
| Repos | `trade-imports-prototype` |
| Cost and risk | Medium. A loader mistake breaks every journey, so each fix ships with tests |

### 5. Realistic data from the real services

Now `inc-023`, after the base, the lift and the work around the journey, so it repoints all three and joins the pin bump.

New with Sam's data ruling. The light tool shows the real frontends' stub data, kept in step with main by a sync, not a hand copy.

What the sync reads is in "Sam's rulings", checked on `origin/main` of both frontends.

- `npm run data:sync` in the light tool reads each real frontend's stub modules and `_capture` fixtures at a named commit.
- It writes them as data files under `app/data/<frontend>/`, with the commit recorded beside them. Nothing there is edited by hand.
- It covers the address book, countries, origin countries, ports of entry, transporters, document types and each set's commodities.
- It does not cover stored notifications, sessions or reference numbers. The stub store is in memory and starts empty, and the session stub reads a cookie: neither holds fixture records.
- Where the light tool needs example notifications, they come from each set's `flow/fixtures/happy-path.json`, synced as data.
- Where a stub holds values only, as the plants commodity vocabulary does, each label comes from the English copy module of the page that shows it. The vocabulary's own header says the service holds values, never the words a page shows (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/services/commodities/index.js`).
- Germinal products syncs from its branch until its pull request merges, then from main.
- A scheduled workflow in the light tool runs the sync against each frontend's main every week, and opens a pull request when anything changed. The pin bump in increment 14 runs it at the pin.
- The sync runs on the Node version the frontend's `.nvmrc` names: `v26.13.1` for plants. The light tool itself runs on 24.

Where Heroku's data stays:

- Lifted Heroku pages, the work around the journey and the germinal products slice read the synced data wherever it covers the same thing.
- Heroku's data stays only where the real stubs have nothing. The postcode lookup is the known case: neither real frontend has one.
- Every place Heroku's data stays is listed in the fidelity table.

| | |
|---|---|
| Repos | `trade-imports-prototype`; the real frontends read only |
| Cost and risk | Medium scope. Medium risk: the sync imports the real stub modules, so a refactor on main can break it. A test fails when a page cannot read the sync's output, and the weekly pull request shows the break |

### 6. Around the journey

Now `inc-007`. It also takes the homepage grouped by status from the dropped germinal slice. Reading the real stub addresses and transporters moved to `inc-023`. "A designer has made a change before Pilot A" is gone with the pilot.

Most of what designers change now is around the journey (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/ours-heroku.md`, section 5).

After the lift these pages already work. This increment converts them; it does not build them.

- The dashboard, address book, templates, transporters and Defra ID sign-in become custom pages in content journeys.
- Each template is the lifted Heroku view. Sources: `GB-notification-service/app/views/cross-journey/`, `entry/`, and the address book views in `GB-notification-service/app/views/`.
- Their words move into each page file's `text:`, `hint` and `errors`, so the content designer owns them.
- Their behaviour moves from Heroku's `routes.js` into `app/lib/<journey>/hooks.js`, not a second copy of `routes.js`.
- The address book and transporter pages list the real stub addresses and transporters from increment 5, not Heroku's own examples.
- Each custom page lists `links:`, so the flow diagram and screen wall show it.
- Defra ID sign-in starts from NRF's mock pages (`nrf-prototypes/content/shared/defra-id/`, 21 files).
- The plain Kit copy of each converted page is removed in the same change, so each page has one live version.
- Any Heroku change to a converted page since the lift's recorded commit is applied by hand to the custom page and listed in the fidelity table (see "The last lift" in increment 3).
- A designer makes a dashboard or address book change here before Pilot A starts.

| | |
|---|---|
| Repos | `trade-imports-prototype` |
| Cost and risk | Large scope. Medium risk, down from high: the views and behaviour already work on the same Kit. The risk left is splitting Heroku's routes into per-journey hooks; NRF's equivalent hooks run to 642 to 2,321 lines per journey (`nrf-prototypes/app/lib/lpa-manage-1/hooks.js`) |

### 7. The germinal products pilot slice

**Superseded: dropped** (`inc-005`). It was Pilot A's hard slice. The real-journey base gives germinal products as the real journey, every page takeable, and the lift keeps Heroku's germinal pages as plain Kit pages.

**What this port is for.**

- Engineering is building Design release 2.1's germinal products path for real now: the germinal products theme, on `feat/EUDPA-854-design-release-2-1-germinal-products` (`trade-imports-workspace/workareas/shared/design-release-2-1/themes/germinal-products/backlog.json`).
- That design is settled. So this port is for comparing fidelity, not for new design.
- Pilot A's research round is the next germinal design work after Design release 2.1, made on top of the port.

- Port the germinal products path of Design release 2.1 (`GB-notification-service/app/views/design-release-2.1/`), with Round 1 Germinals (`GB-notification-service/app/views/testing4/`) as reference, as a content journey.
- If the germinal products theme has merged by then, check the port against the as-built pages as well as Heroku.
- Cover the hard pages, not only simple questions: the task list hub, date pages, reveals, a commodity search and list, and an address finder.
- Question pages the engine can express become content pages.
- The hard pages become custom pages, their templates from the lifted Heroku views, their words in their page files, with `links:`. Nothing waits on new engine page types.
- Search and lookup pages are the main reason for custom pages: their engine has only fixed `select` options (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/feature-comparison.md`, "Search and lookup pages").
- Commodity search reads germinal products' real commodity stub, synced by increment 5 from its branch. The address finder uses the postcode lookup the lift moved.
- A fidelity table for each ported page: what moved and what did not.
- Homepage cards grouped by status, with "Last updated" and "Design changes".

| | |
|---|---|
| Repos | `trade-imports-prototype` |
| Cost and risk | Medium. The port is agent work from views that already run, so the fidelity table is the check |

### 8. Walkthroughs and the demo page

Now `inc-011`, which also walks prototypes on the base (from increment 21).

New place, with Sam's walkthrough ruling: before Pilot A, because walkthroughs prove parity and feed demos.

The plants prototype already makes them:

- `npm run designer:walkthrough` walks every example in a set page by page, in a Playwright report with a picture of each page, a video and a trace (`trade-imports-plants-prototype/scripts/designer/walkthrough/cli.js`).
- The report is generated each run from the set's own examples, so nothing is checked in per release (`trade-imports-plants-prototype/fit/walkthroughs/walkthroughs.walkthrough.spec.js`).
- A story fails only when a page refuses its answers: it is documentation, not a gate.
- Pacing and planning sit beside it: `pace.js`, `human-pace.js`, `plan.js`, `run.js` and `verdict.js` in `trade-imports-plants-prototype/scripts/designer/walkthrough/`.
- The demo page is built by `trade-imports-plants-prototype/scripts/reports/demo/`.

This increment ports both to the light tool:

- One command walks every scenario and example in the light tool, at the existing human pace.
- The latest version of each lifted Heroku journey is walked from its demo start route, and the germinal products slice from its scenarios. Each walk is cited in the fidelity table as parity evidence.
- Each run keeps its trace set in a folder named for the journey and the commit, readable by `tim distil trace`, so increment 13 can name it as a DISTIL source.
- The demo page, leading with featured journeys and their videos, is served by the hosted copy, not GitHub Pages.
- A push to `main` makes no videos unless asked, as the plants prototype's pull request 26 does, so videos never block a publish.

| | |
|---|---|
| Repos | `trade-imports-prototype`; the plants prototype read only |
| Cost and risk | Low. Reuses proven code |

### 9. Germinal journey smoke and `happy-path.json`

**Deferred** (`inc-016`, `deferred.md`). Germinal products is not on the animals frontend's `main` yet (pull request 529 is open), so these belong on its own branch, not `feat/NO_JIRA-design-prototype`. The base seeds germinal products from a scenario of its own in the same shape, and walks it with its upload in a test, until the frontend has one.

An engineering ask, from the options paper. Independent of Pilot A.

- The real-journey base seeds examples and drives walkthroughs by replaying `happy-path.json`.
- Germinal products has neither a journey smoke nor that fixture: its 317 feature tests seed state and jump (`fresh-from-main/options/trace-crawl.md`).
- Checked on its branch: live animals has `flow/fixtures/happy-path.json`; germinal products has none.
- Add a germinal products journey smoke FIT spec to `trade-imports-animals-frontend`, walking from sign-in to confirmation through the real routes, an accompanying documents upload included.
- Add a germinal products `flow/fixtures/happy-path.json` with at least one scenario per commodity branch, in the shape plants uses (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/flow/fixtures/happy-path.json`).
- Engineering gains a journey-level check too.

| | |
|---|---|
| Repos | `trade-imports-animals-frontend` |
| Cost and risk | Small. Low |

### 10. Real-journey base spike: germinal products, a designer and a hosted-shaped start

**Superseded: removed** (`inc-017`) by Sam's ruling. No spike gates the base. What was worth building is now tested in `inc-008` (the germinal products walk with its upload) and `inc-018` (write-through on free text, dates and type-ahead). The hosted-shaped start, the designer trial and the platform's answer are dropped: the base runs in the design prototype's own container on CDP, behind its password. The fallbacks below no longer apply.

A checkpoint in scratch, no merges. Independent of Pilot A; it must pass before increment 14 starts.

The plants run is done (see "The spike"). This run does what it left:

- **Germinal products**, pinned to its branch: checks 1 to 9 as on plants. Check 3 is in the pass list. Check 4 is restated: seeding into each participant's own browser session gives two browsers separate dashboards. The walk includes an accompanying documents upload.
- **The germinal image:** the base runs from a branch-tagged image of the germinal products branch, or from a checkout.
- **Write-through on the page kinds not yet tried:** a free-text page, a date page and a type-ahead page.
- **A hosted-shaped start:** secure session and CSRF cookies, secure context headers, log redaction and ECS logging set back by env var, with the real app reachable only through the Kit password. Any setting with no env var is listed.
- **A designer, not Sam,** starts a fresh prototype from their own tool, Claude Code on the web included, and says whether it ran. The run shows which route the real frontend took: an image, or a checkout. A checkout needs Node 26 (both frontends' `package.json` ask for `>=26.13.1`) and a webpack build, beside the light tool's Node 24. The run records whether both ran in that tool.
- **A designer reads** the plants run's pin bump report and ledger, and says what to do next without help.
- **The CDP platform answers:** how a two-process or bundled service is hosted, and whether it accepts stub sign-in behind a password.

It passes when all of these hold:

- checks 1 to 7 pass on germinal products, check 4 as restated
- the hosted-shaped start ran: every development default is set back by env var, or listed as having no env var
- a designer has run the fresh start from their own tool, and the run shows how the real frontend ran there, Node 26 and the frontend build included
- a designer read the pin bump report and the ledger and said what to do next without help
- the platform has answered

This run is where both judges' pre-plan conditions are met. Until it passes, the engineering judge's score stays 6.5.

#### Increment 10's fallbacks

From the options paper, kept for any check this run fails:

| If this fails | Then |
|---|---|
| Check 1 or 2, with no fix in the real app's own config | Increment 14 reverts to an as-built exporter in tim. Increments 15 to 19 and 21 are dropped |
| Check 5 | Increment 14 stays for untouched pages, demos and traces. Write-through is dropped: taken pages come from an exporter, and words come back through increment 20 |
| Check 6 | Increment 16 re-takes pages from the new base, with Claude carrying the designer's words across. Pilot B's pin-bump pass becomes "a re-take kept every designer change" |
| Check 9 | Increment 18 uses the answers mirror only |
| A designer cannot run the base in their own tool | A hosted base per designer joins increment 14, as part of it, not a fallback |
| The platform refuses two processes | The real image runs inside the light tool's container. The engineering judge warns that this bundles a pinned Node 26 and webpack frontend build inside the light tool's image, which is close to a second product. Take it only with a named owner for that build |
| The platform refuses stub sign-in behind a password | No hosted base. Research rounds on the base run locally, from a designer's machine. Pilot B's research round changes to a local round, or Pilot B runs its round on a content journey instead and the base is judged on the rest of its pass rule |

| | |
|---|---|
| Repos | None: scratch only. The plants run's write-up is `fresh-from-main/spike.md` |
| Cost and risk | Medium. Germinal products adds an upload and 4 add-another lists the plants run did not meet |

### 11. Date, reveal and task list page types

Now `inc-004`, with add-another. No pilot to wait for. Asking Henry's team first is in `deferred.md` and nothing waits on it. Call made: the page file chooses `govukDateInput` or the MoJ date picker, so nothing waits for the designers to choose.

A content-designer improvement after Pilot A. Each converts custom pages to content pages.

Before it, these pages are custom pages: the content designer edits their words in markdown, but changing their fields, bounds or rows needs the interaction designer.

Before building: talk to Henry's team, so the page types match what upstream would accept. Nothing waits on their answer.

| Type | What it renders | What the loader checks |
|---|---|---|
| `date` | `govukDateInput`; `min` and `max` as dates or "today" | Valid bounds; error keys `required`, `invalid`, `before`, `after` |
| Conditional reveal | `reveal:` under a radio or checkbox option, holding fields | Revealed fields have session keys; branch values exist |
| `task-list` | `govukTaskList`, rows from `journey.yaml`, status from session keys | Every row points at a known page |

- Each lives in its own file beside their engine, so upstream merges stay small.
- Each has Playwright tests that read copy from content, under their meta-test (`content-driven-prototype/tests/e2e/test-conventions.spec.js`).
- Each is offered upstream.
- Every custom date, reveal and task list page from increments 6 and 7 is converted, and its template and hooks removed.
- Germinal products uses MoJ date pickers, not `govukDateInput` (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, section 3a). Ask the designers which the light tool should render before building.

| | |
|---|---|
| Repos | `trade-imports-prototype` |
| Cost and risk | Medium. Task list is the simplest; it reads status from answers already stored |

### 12. Add-another page type

Merged into `inc-004`.

A content-designer improvement after Pilot A.

- An `add-another` page type: a list page and an item page, items stored as an array, with `minItems` and `maxItems`.
- Move every custom list page onto it, and remove each one's template and hooks. Germinal products has four lists: commodity lines, transit countries, transporters and documents (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, section 3a).
- That covers the lists in increment 7's pilot slice and increment 6's transporters.
- Offer it upstream.

| | |
|---|---|
| Repos | `trade-imports-prototype` |
| Cost and risk | Medium scope. High risk: it is the first list concept in their engine. Nothing waits on it: the lists work as custom pages until it lands |

### 13. Handoff as a trace-based source for the requirements pipeline

Now `inc-010`, after the walkthroughs and the ledger, with every `tim capture` option from increment 21. No pilot to wait for.

New shape, with Sam's trace ruling.

Engineering already turns a design into built work (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, section 3b):

- Playwright specs walk a pinned Heroku commit and save its traces: 157 for Design release 2.1.
- DISTIL reads them, the rulings and the real repos, and writes one backlog. Then themes, the build loop and snagging.
- DISTIL takes Playwright trace sets as sources, and comparing two built things is in its scope (`trade-imports-workspace/.claude/skills/requirements-pipeline/SKILL.md`).

So a handoff becomes two trace sets DISTIL compares. It replaces the pinned Heroku commit and builds no new story path beside it.

- **"This page is ready" stays a handoff date and tag.** A handoff date tags and freezes the pages, as increment 2 proved in CI.
- **The design's traces:** at a handoff tag, the walkthrough from increment 8 runs on the handed-over journey. Its trace set is named as a DISTIL trace source in the design release's `sources.json`, with the tag and frozen URLs as its provenance.
- **The real app's traces:** `tim capture` runs the real app's FIT suite with tracing at a recorded commit. That trace set is the second source.
- **New tim work:** `tim capture` runs only the current checkout today (`trade-imports-workspace/tim/src/capture/fit-run.js`). It gains a pinned commit or image option, with `--help` and tests, as workspace rule 8 asks.
- **Pairing:** where a journey runs on the base, its traces pair with the real app's by URL. Otherwise the handoff writes a map from the journey's pages to real URLs.
- **Beside them, once they exist:** the words patch from increment 20, the ledger from increment 17 and the prototype-only list from increment 16. So words are not distilled twice.
- Stories come from the built theme through `theme-ticket`, as they do today.
- "Changed since handoff" watches the page's markdown, its `journey.yaml` rules and its copy variants, comparing contents.
- A "Ready for development" table on the wall: page, date, tag, changed or not, frozen pictures.
- Maturity and signed-off dates from the real app are read into handoff state. A built page then goes through the existing promotion, so the build loop's signed-off check notices later changes.
- **"As built" differences per page are generated** from the page-model diff of the two trace sets. Heroku writes these by hand (`GB-notification-service/app/views/design-release-1-built/_build-differences.html`); the lift carries those across until then.

It waits for Pilot A and increment 8, not for Pilot B or the base: walkthrough traces exist from increment 8, on any journey.

| | |
|---|---|
| Repos | `trade-imports-prototype`, `trade-imports-workspace` |
| Cost and risk | Medium. DISTIL's comparison must read well to engineers, and traces from a journey not on the base need a page-to-URL map |

### 14. Real-journey base

Now `inc-008`, the third row, straight after the light tool. Changed by Sam's ruling: no spike or pilot before it, and it runs inside the design prototype's own container on CDP (see "Hosting" below).

Rewritten from the as-built import, with Sam's fresh-from-main ruling.

Designers start a prototype from what the real service does today by running the real frontend in stub mode underneath the light tool, pinned to a main commit, instead of exporting it. Every page they have not taken is the real page.

#### How it works for a designer

1. In a Claude session, the designer says "a new germinal products prototype from today's main".
2. Claude writes an overlay folder with a manifest: the frontend, the set, and the pinned image tag or commit.
3. `npm run dev` starts the real frontend in stub mode, then the light tool in front of it.
4. The whole real journey works at once, at real URLs, seeded by replaying `happy-path.json` against the real routes into the participant's own browser.
5. On the screen wall, the designer takes a page (increment 15).

#### What it does

- **The pin is never a floating `latest`.** The manifest names an image tag or a commit. `latest` carried `git.hash` = `origin/main` in the spike, but an older pin had to come from `git archive`.
- **One command, no Docker install asked of a designer.** Where Docker is absent, the real frontend runs from a checkout.
- **The checkout route needs Node 26 and a frontend build.** Both frontends' `package.json` ask for node `>=26.13.1` and build their assets with webpack; the light tool runs on Node 24. The one command sets up and runs both Node versions and the build, on a designer's machine and in Claude Code on the web, or that tool gets a hosted base.
- **The screen wall and flow diagram list the real journey's pages at the pin,** read from the real navigation as the service map does, each with a "take" action. The light tool's own wall reads only content journeys.
- **The real frontend's settings:** `NODE_ENV=development`, `STUB_MODE=true`, `NUNJUCKS_WATCH=false` and `NUNJUCKS_NO_CACHE=false`. A local light tool runs with `USE_HTTPS=false`.
- **Pass-through:** every path the overlay does not own passes through unchanged, `/auth/*`, `/public/*` and `/health` included. The light tool re-serialises form bodies the Kit has already parsed.
- **Sign-in:** stub sign-in's redirect to `/` is sent on to the real dashboard.
- **Examples:** replayed from `happy-path.json` into each participant's own browser session, so their dashboard lists them. The real app's own seeder drives any base URL (`trade-imports-plants-frontend/scripts/lighthouse/seed-notification.js`), through a client that shares the browser's cookies.
- **Not organisation per participant.** The dashboard lists the journeys in the `highRiskPlantsKnownJourneys` cookie (`listKnownJourneys`, `trade-imports-plants-frontend/src/server/app/engine/journey.js`), so organisations separate nothing.
- **A pin bump** is a manifest change, a data sync (increment 5) and a restart.
- **Canary:** germinal products, pinned to its branch until it merges; then plants; then live animals.

#### Hosting

**Superseded by Sam's ruling.** The real frontends run in stub mode inside the design prototype's own container, built from its Dockerfile and deployed from the CDP Portal, behind the prototype's basic-auth password. They listen on loopback only. The one criterion kept: the real app is reachable only through the prototype's password. The hosted-shaped settings, the platform's answer and a hosted base per designer are dropped. The reasoning below stays for the record.

- A hosted copy runs both processes behind one password. The real app is reachable only through it.
- Secure cookies, secure context headers, log redaction and ECS logging are set as increment 10's hosted-shaped start set them, and hosted as the platform answered there.
- If increment 10 found a designer cannot run the base in their own tool, each designer gets a hosted base.

**Why this needs care.** Both frontends refuse stub mode when `NODE_ENV=production`, because stub mode hands a session to any caller (`trade-imports-plants-frontend/src/server/common/services/mode.js`; the animals frontend's `mode.js` has the same guard). The plants prototype gets round it only by overriding `mode.js` in its own copy. Running with `NODE_ENV=development` also turns off, by default (`trade-imports-plants-frontend/src/config/config.js`):

- the session cookie's and the CSRF cookie's `secure` flag
- secure context headers
- log redaction of `authorization` and `cookie` headers
- ECS logging, in favour of `pino-pretty`

#### Before work starts

- A contract test in each frontend checks the request contract the proxy relies on: URL shape, crumb, concurrency token, `from=`, stub sign-in, and the `/public` and `/auth` root paths.
- Sam owns the proxy contract. An animals frontend engineer is named second owner.

| | |
|---|---|
| Repos | `trade-imports-workspace` (tim), `trade-imports-prototype`, `trade-imports-plants-frontend` and `trade-imports-animals-frontend` (contract tests) |
| Cost and risk | Medium. The request contract moves about twice a week on plants main |

### 15. Take a page

Now `inc-018`. Lists a taken page needs, such as origin countries, come from the real frontend at the pin, so it no longer waits for the data sync.

A designer takes one real page into the light tool and changes it the Kit way, while the real journey after it keeps working.

Why write-through is part of taking a page:

- `entry-guard.js` sends every page after commodity type back to the first page until the notification has a committed answer (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/flow/entry-guard.js`).
- `nextStepLanding` sends the user to the page that asks for a missing answer (`trade-imports-plants-frontend/src/server/app/flow/navigation.js`).
- Without write-through, a taken commodity type page blocks the whole journey, and any taken required question loops back to itself.

#### Taking

- tim exports one page's words, fields, options and errors: copy as data, function leaves as Nunjucks strings with argument names (`fresh-from-main/options/shared-definitions.md`).
- The light tool writes a markdown page or a GOV.UK-macro custom page at the real URL, once, with Claude.
- It records the base commit and a hash of what the page came from.
- Data a taken page needs, such as the origin country list, comes from increment 5's sync at the pin.
- Taken pages render in the real app's header, service name, phase banner and footer, on the real app's govuk-frontend version, so a participant cannot tell them from real pages. In the spike they showed the Kit's "Service name goes here".
- `let go` returns the real page.

#### Write-through

1. The light tool reads the crumb from the participant's cookie, and a fresh concurrency token from a background GET of the real page.
2. It posts every answer whose field name the real form has to the real URL.
3. It relays the real 302 and any cookies the real app set. The Back link comes from the background GET.

| When | What happens |
|---|---|
| The real app refuses an answer | The taken page shows the real error messages in its own error summary and against its own fields |
| The design removed a required answer | A stated placeholder is committed under the real field name, so the journey goes on |
| That removed answer is a field an `applyTo` gate reads | Refused. The page is listed "needs a person", so a placeholder never picks a branch |
| An answer has no real field | It stays in the Kit session |

- Proved in the spike for radios, a confirmation page, a refusal and a removed question. Tests cover free-text, date and type-ahead pages too.

#### A new page between two real pages

- A designer can add a new page without taking a live-data page around it.
- The overlay sends one real redirect to the new page first, then on to the real target.
- Reordering real pages is not planned.

#### Not yet

- Live-data pages (check answers, the hub, the dashboard, the pickers) are refused with a plain reason until increment 18 lands.

| | |
|---|---|
| Repos | `trade-imports-workspace` (tim), `trade-imports-prototype` |
| Cost and risk | Large scope. High risk: write-through is a small integration engine. If it fails, increment 10's fallback for check 5 applies |

### 16. Reality back

Now `inc-019`, with the ledger (increment 17) folded in.

Engineering changes reach a prototype already in progress, and a design engineering built differently is put back in front of the designer.

- A pin bump command moves an overlay to a newer image or commit, runs the data sync, and writes a plain-words report.
- Taken pages get a key-by-key merge of words and options against their recorded base. The designer's own words are kept.
- A page-model diff lists each taken page's shape changes, template changes included, as "changed since you took it".
- When a taken page's handed-over design has been built differently, the report offers `let go` or re-take. The ledger moves the item from "not built yet" to "built differently".
- A prototype-only list names every page, field and option the real service lacks. It is a DISTIL source beside the trace sets (increment 13).

What the spike showed, bumping from `2f2b07f` to `05cad0c`:

| Page | Older pin | After the bump |
|---|---|---|
| Amend, from the dashboard (untouched) | A button that posts straight into the amendment | A link to the new amend page, "Amend notification", with "Yes, continue" |
| Delete (untouched) | "This cannot be undone." "Yes, delete notification" | A summary of the notification, "This action cannot be undone.", "Yes, delete" and "No, cancel" |
| Cancel amendment (taken) | — | 4 key changes listed: title reworded, `body` and `noLink` removed, `goBackLink` added. The template change flagged. The designer's "Yes, cancel my changes" kept |

| | |
|---|---|
| Repos | `trade-imports-workspace` (tim), `trade-imports-prototype` |
| Cost and risk | Medium |

### 17. Ledger

Merged into `inc-019`.

The proxy sees every request, taken pages' relayed posts included, so it can say where a design asks for something the real service will not do.

- It lists refused answers, guard redirects, placeholders and answers with no real field.
- Four headings: "refused by the real service", "not built yet", "answered by the prototype" and "built differently". Only the first is a finding.
- Each set has a list of its normal GET branches. In the spike, 10 of 11 "sent back" entries were the empty commodities list's normal redirect to commodity details.
- Obligation checks on taken pages cite openspec requirement ids and are worded "needs engineering".
- The ledger page says it cannot see backend, PIMS or IPAFFS rules the stub accepts.
- It is a DISTIL source beside the trace sets (increment 13).

| | |
|---|---|
| Repos | `trade-imports-prototype` |
| Cost and risk | Low |

### 18. Taking a live-data page

Now `inc-022`. "No research round runs until" is now behaviour its tests check, not a gate.

19 of 44 screens show live answers or lists: check answers, the task list hub, the dashboard and the pickers (`fresh-from-main/ground/real-app-shape.md`). Both real plants design rounds rebuilt the dashboard. A Kit page cannot read the real app's in-memory store.

| Source | How | Status |
|---|---|---|
| A stub-mode view-model read | An `onPreResponse` extension in each frontend, only under `isStubMode()`, returns a page's view context as JSON when the request carries `x-prototype-view-model: 1`. Pages render through `@hapi/vision`, so the context is there to read | Proved in the spike, in a scratch copy of main: 7 cards and 18 real rows from check answers. Needs a pull request in each frontend |
| The answers mirror | The Kit already stores every relayed answer in its session, by field name | Free. Shows the participant's answers without the real formatting, labels or computed values |

- Build the view-model read. Each pull request has a test that it is absent when `NODE_ENV=production`, and follows the workspace merge rule.
- If a frontend does not take it, the light tool uses the answers mirror.
- A taken check answers page renders the participant's real answers, passing the real rows to `govukSummaryList`.
- **No research round runs on the base until** every question a participant answered, on taken pages included, appears on check answers. That alone stops a missing answer, not a placeholder.
- **During a research round, check answers hides or marks every placeholder row** the ledger lists as "answered by the prototype". A placeholder committed for a removed required answer otherwise shows on the real check answers page as an answer the participant never gave. Failing that, no round runs on an overlay that commits placeholders.

| | |
|---|---|
| Repos | `trade-imports-plants-frontend`, `trade-imports-animals-frontend`, `trade-imports-prototype` |
| Cost and risk | Medium. It puts a prototype-only endpoint into two production frontends, behind stub mode |

### 19. Adopt a content journey onto the base

Now `inc-024`. With no Pilot A round, it refuses a journey marked as in a research round, and removes nothing until it is run again to confirm its list.

A content journey made before the base, such as Pilot A's germinal journey, moves onto an overlay once its research round has ended. Its own row, because matching pages by heading and fields is untested and could drop designer work silently.

- `adopt` matches each content page to a real URL by heading and fields.
- Matched pages become taken pages that keep the designer's words. Unmatched pages become new pages. Pages with no designer change since the port return to the real page.
- It writes a list of every page and what happened to it, and never drops a page silently. A designer confirms the list before the old journey is removed.
- It runs only after the journey's research round has ended, because the round's data is pinned.

| | |
|---|---|
| Repos | `trade-imports-prototype` |
| Cost and risk | Medium |

### 20. Words back

Now `inc-009`, in tim only. A patch reaches a real frontend later, through `frontend-change`, as its own increment.

- `tim prototype words --release <journey>` lists every string changed on taken pages against their recorded base, not an export.
- Words on untouched pages need no patch: they are already real.
- A changed string becomes a change to its English copy leaf.
- The Welsh leaf gets `[Welsh needed]`, so the copy parity test stays green (`trade-imports-plants-frontend/src/server/app/copy-parity.test.js`).
- Copy that is a function or keyed by state is listed for an engineer, not written.
- **Split or merged pages are flagged for a person, never guessed.** When a page has no single match, or one real page's words now sit across two pages, words-back writes no patch for it. It lists the page and why.
- The patch goes through `frontend-change` as one increment, so the full verification ladder runs.

| | |
|---|---|
| Repos | `trade-imports-workspace` (tim, skill), real frontends through `frontend-change` |
| Cost and risk | Low for plain strings |

### 21. Walkthroughs and traces through the base

Merged: walkthroughs through the base into `inc-011`, the `tim capture` options into `inc-010`.

Prototype walkthroughs and traces on the base keep the real URLs, so they pair with the real app's for demo videos and DISTIL.

- Increment 8's walkthroughs, the real FIT journey smoke and `happy-path.json` drive a prototype on the base through the proxy, at the existing human pace.
- The spike ran `trade-imports-plants-frontend/fit/journey-smoke.fit.spec.js` unchanged through the Kit: 9 of 9, with request sequences pairing by URL.
- `tim capture` runs through the proxy, and its trace set is a DISTIL source beside the real app's.
- **New tim work:** `tim capture` gains a base URL option, a way to run with no `webServer`, a storage-state option for the Kit password cookie, and a pinned commit or image, each with `--help` and tests (workspace rule 8). Today it runs the repo's own FIT script with that config's `webServer`, at the current checkout (`trade-imports-workspace/tim/src/capture/fit-run.js`).
- Overlay-only pages are marked reached through a small flow addendum.

| | |
|---|---|
| Repos | `trade-imports-workspace`, `trade-imports-prototype` |
| Cost and risk | Low |

### 22. Retire the plants prototype and slim down

**Deferred** (`inc-012`, `deferred.md`): a person's decision. Sam decides when the design prototype's data, walkthroughs and fresh from main are enough.

Sam ruled it retires only once the light tool has realistic data, walkthroughs and fresh from main.

- It waits for increment 5 (data), increment 8 (walkthroughs) and Pilot B, which comes after the base, taking a page and reality back.
- A designer has started a prototype from today's main in the light tool.
- Engineers' use of it is covered by the real plants frontend in stub mode: the spike ran the published image in stub mode with no change, and the real FIT journey smoke passed through it (`trade-imports-plants-frontend/src/server/common/services/mode.js`).
- Its weekly sync runs until now. Then it stops, the repo is archived, and Sam removes its CDP deployments in the Portal.
- Cut the workspace `prototype` skill to routing plus the light tool, the base and the bridge commands.
- Update `trade-imports-workspace/CLAUDE.md` and `trade-imports-workspace/docs/repos/trade-imports-plants-prototype.md`.
- Heroku retires on its own, in increment 24.

| | |
|---|---|
| Repos | `trade-imports-workspace`, `trade-imports-plants-prototype` |
| Cost and risk | Low technically. Medium for people: habits change |

### 23. A shared tools package with NRF

**Deferred** (`inc-013`, `deferred.md`): it needs NRF's team and their repo.

- Propose one package for the engine-agnostic tools: screen wall, compare page, picture export, research footer, handoff tags and history.
- Each engine supplies a small adapter: a list of pages, the flow as a graph, a preview URL per page and state (`toFlowJson` in `content-driven-prototype/app/lib/journey-engine/flow.js`).
- This would be the first part of the package their `content-driven-prototype/PLAN.md` plans. We offer to do the packaging.

| | |
|---|---|
| Repos | `content-driven-prototype` (upstream), `trade-imports-prototype` |
| Cost and risk | Large. High: depends on Henry's team agreeing |

It waits for Pilot A, not the bridge: the package holds tools the light tool already has.

### 24. Retire the Heroku prototype

**Deferred** (`inc-015`, `deferred.md`): a person's decision, in another organisation's repo. With no pilot, Heroku is not frozen; it stays the designers' tool until they move.

Its own row, so Heroku retires whether or not the bridge is built.

- It runs once Pilot A has a verdict, and the designers are working in the new repo.
- If Pilot A fails and the designers unfreeze Heroku, this row is dropped.
- Heroku, frozen since Pilot A started, is archived on GitHub. The Heroku app stays read-only while research notes link to it, so past research rounds stay at their URLs.
- `GB-notification-service/journey-demo/`'s CI is switched off when Heroku is archived.
- Engineering can still distil from a pinned Heroku commit: an archived repo is still readable.
- Heroku's postcode lookup lives on in the light tool, as the one Heroku data the real services lack.

| | |
|---|---|
| Repos | `GB-notification-service`, `trade-imports-workspace` |
| Cost and risk | Low technically. Medium for people: habits change |

## The pilots

**Superseded by Sam's ruling: build now.** No pilot gates any row. The UCD team plays with what is built. The measures below stay useful as things to watch once designers use it, not as gates.

### Pilot A: the new repo, for real work, after increments 5 to 8

| | |
|---|---|
| Who | All three designers working in the Heroku prototype, each in their own tool |
| What | The next real germinal products research round after Design release 2.1, run from the new repo on top of the increment 7 port, plus their work around the journey |
| Not | A re-run of Design release 2.1. That design is settled and being built; its port is only the fidelity check |
| Heroku | Frozen when the round starts, after a last lift from its `main`. Designers do all their work in the new repo |
| Support | Sam or an agent fixes engine problems before the next session |

What "it worked" means:

| Question | Passes when |
|---|---|
| Do they want it? | They ran the round from it and want the next round there |
| Did they lose anything? | Every gap they hit is in the developer-wait log and was fixed or has a custom-page workaround |
| Can a designer change words alone? | At least one designer changed words with no agent and no developer, on a content page or in a custom page's page file |
| Can a designer change flow? | They add a page and a branch with their own tool (Claude Code on the web, Claude Code desktop or Cursor), and it loads first time or the loader says why |
| Is it faster than Heroku? | The same change, done in both tools, is faster in the new repo, by the designers' own account |
| Does research run on it? | A round runs on the hosted copy, with participant details and errors off |
| Does it make our outputs? | The round's walkthrough videos and demo page came from the light tool |
| Is it easy to start? | One command starts it, and no designer was asked to install Docker |
| Does handoff mean something? | A page is handed over and a developer reads it from the frozen URL |
| Did the tool get in the way? | Every time a designer needed a developer is logged, with why |

How we watch: commits by person and tool, commits with no agent co-author, sessions run, the developer-wait log, setup, and the number of merges a red check blocked with how long each lasted.

If it fails:

- The designers choose: stay on the lifted plain Kit pages in the new repo, or unfreeze Heroku and copy their pilot changes back. The same Kit makes that a file copy.
- If they stay, increment 24 still retires Heroku. Increments 11 to 23 and Pilot B are dropped (see "Which rows survive a failed pilot").
- The plants prototype stays live with its sync, as it is today.
- Increments 2 to 8 are the cost. Increment 1 is worth doing anyway, and the lift puts Heroku on CDP with checks either way. Increments 9 and 10 stand: engineering keeps the germinal journey smoke.
- The engine fixes and `links:` still go upstream, so the work helps NRF and other teams.
- We write down why and share it with Henry's team.

### Pilot B: the bridge, after increments 16 to 18 and 20

| | |
|---|---|
| What | One design release started from the live germinal products base, with one taken page, one words change taken into the real service, and a real research round on the base |
| Expect | 44 of 44 screens real on day one. Taken pages: 13 to 15 as markdown, the rest custom. Live-data pages takeable through the view-model read or the answers mirror |
| Pass | A real research round ran on the base, and no participant saw a placeholder or a missing answer: check answers hid or marked every placeholder row the ledger listed. A taken page's answer showed on the real check answers page. A pin bump reached the in-progress prototype, and a designer read its report and the ledger and said what to do next without help. One command starts both processes, no designer was asked to install Docker, and the hosted copy runs both behind one password. One words patch on a taken page applied and passed the frontend's checks, and designers did not need to know the real app's files |
| Stop | Keep the light tool. Stop using words back on the real service, and hand words over through the trace-based handoff. Keep the base, taking a page, reality back, the ledger and live-data pages while designers start prototypes from them, because fresh from main is core. If no designer does, increment 22 is dropped and the plants prototype stays live with its sync |

## What happens to our prototypes

**Superseded in part.** Repairing and retiring the plants prototype and retiring Heroku are now people's decisions, in `deferred.md`. With no pilot, Heroku is not frozen. Both stay live until people decide. The tables below keep the earlier timing for the record.

### The Heroku prototype

| When | What happens |
|---|---|
| Until the lift (increment 3) lands | Unchanged. Designers keep working in it |
| From the lift to Pilot A | Still the designers' main tool. The new repo runs a lifted copy, checked against it in the fidelity table and by walkthroughs |
| When Pilot A starts | A last lift from its `main`, then frozen. Past research rounds stay reachable at their URLs. No new versions |
| If Pilot A fails | The designers may unfreeze it and copy their pilot changes back |
| After increment 13 | Engineering stops tracing pinned Heroku commits; the trace-based handoff replaces them |
| Once Pilot A has a verdict (increment 24) | Archived on GitHub, unless the designers chose to unfreeze it. The Heroku app stays read-only while research notes link to it |

Moves out first, in the lift:

- Every version and page, as live plain Kit pages. Designers edit the latest version of each journey; the latest-version guard hook asks before an agent edits an older one.
- Heroku's index, at `/heroku`.
- The commodity list build and its check (`GB-notification-service/scripts/build-commodities/`), until increment 5 points commodity search at the real services' data.
- The full postcode look-up and its build (`GB-notification-service/scripts/build-postcode-addresses/`), kept out of every clone. It stays, because the real services have none.
- Its communication ideas: status index, "as built" notes, two designs side by side, demo start routes. Lifted as they are; later their copy variants, compare page and live scenarios.

Does not move:

- `GB-notification-service/journey-demo/`. Its tests were red on 65 of 74 runs. Its CI is switched off when Heroku is archived (increment 24).
- Old versions as content journeys. They stay lifted plain Kit pages, live but frozen, as NRF did with its hand-built journeys. Only the pages designers work on now are converted.

### The plants prototype and its designer suite

| When | What happens |
|---|---|
| Now | Repaired (increment 1). No new designer features |
| Until increment 22 | The weekly upstream sync keeps running |
| If Pilot A fails | It stays live, with its sync, as it is today. Increment 22 is dropped |
| If Pilot B fails and no designer starts prototypes from the base | It stays live, with its sync. Increment 22 is dropped |
| After increment 22 | The sync stops and it is archived, once the light tool has realistic data, walkthroughs and fresh from main, and a designer has used them. Sam removes its CDP deployments in the Portal |

What happens to its parts:

| Part | Fate |
|---|---|
| Service map, the part that installs a set and asks the real navigation | Its navigation reading feeds the page export for taken pages and the flow diagram of untouched pages (increments 14 and 15). It no longer becomes an exporter |
| Service map drawing | Kept for engineers' "as built" map. Designers use the light tool's flow diagram |
| Walkthrough videos, pacing and the demo page | Ported to the light tool's scenarios before Pilot A (increment 8), then run through the base (increment 21) |
| Replayed examples | Replaced by replaying `happy-path.json` through the proxy at the pin (increment 14) |
| Prototype data and prototype-owned stub services | Replaced by the real services' stub data, synced (increment 5) |
| Design releases as 163-file copies | Replaced by an overlay of taken pages on a pinned real journey, one live version per content journey, and handoff tags |
| `designer:release drift` and the weekly sync's catch-up | Replaced by the pin bump, the key-by-key merge and the "changed since you took it" list (increment 16) |
| `designer:handoff` brief and patch | Replaced by the words patch and the trace-based handoff |
| The other `designer:*` commands, mandates and design-gaps log | Retired in increment 22 |
| Page maturity and signed-off checks in the real app | Unchanged, and read into handoff state |

## Maintenance and Henry's team

### Our side

| Who | Owns |
|---|---|
| Content designer, on the UCD team | Every markdown page and `journey.yaml`, handoff dates, research scenarios. Merges their own content pull requests |
| Interaction designer, on the UCD team, with their agent | Custom templates, per-journey hooks, plain Kit pages and taken pages. Merges their own pull requests on a green check |
| Sam, or an engineer he names | The engine fork, the tools, the data sync, walkthroughs, tests, CI, Kit and dependency upgrades. Engine changes go through reviewed pull requests |
| Sam, with a named animals frontend second owner | The page export in tim, the proxy contract (URL shape, crumb, concurrency token, `from=`, stub sign-in, `/public` and `/auth` root paths), the view-model read, and a contract test in each frontend |

- Our extensions sit in their own files, so an `upstream` merge touches little.
- A content format version: the page export writes one content format version and refuses another.
- Publish waits for tests.
- Dependabot and the nightly jobs cover the new repo through `repos.json`. They keep its govuk-frontend in step with the real frontends'.
- Upkeep for the base sits in one place: the real app's request contract. When it breaks, every overlay breaks at once, and one fix mends them all.

### With Henry's team: contribute, do not drift

Henry said the fresh repo has no process to stay current and that other teams are interested. Sam said he would not add to Henry's load. So we lead and offer; nothing waits on them.

| We offer | What it gives them |
|---|---|
| The NRF fixes we port, as pull requests to `content-driven-prototype`, `links:` included | Their fresh copy caught up with their own project |
| Engine fixes: `answerLabels`, fail-closed conditions, session-free preview, a journey-generic errors-off test | Fixes to known engine weaknesses |
| What the lift finds about Kit 13 to 14 | Help with NRF's own upgrade, planned for Christmas |
| Our page types: date, reveal, task list, add-another | Patterns every Defra team needs |
| Offline flow diagram and lazy wall | No CDN; faster walls |
| Walkthrough videos | Something they lack |
| The shared tools package (increment 23) | The npm package their plan already wants, with us doing the packaging |

- Talk to them before increment 11, so our page types match what they would accept.
- Offer every engine change upstream first. Keep it only in our copy when they decline.
- A scheduled agent run each month compares their tool and engine files with ours (`content-driven-prototype/app/`, `nrf-prototypes/app/`) and writes a short note in `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/`: what changed, and whether we want it.
- Credit their work in each copied file's header, as the licence asks.

## Risks

**Superseded in part.** Under Sam's build-now ruling:

- "Hosting two processes on CDP behind one password" is settled: one container, deployed from the CDP Portal, behind the prototype's password.
- "Stub mode on a hosted copy is a security hole" keeps one mitigation: the real app is reachable only through the prototype's password. The settings set back by env var are dropped.
- "Germinal products fails a spike check plants passed" and "Write-through cannot carry a taken page's answers" now show as a red row in the build, not a failed spike.
- "Designers will not run two processes" is now watched in use, not tested first. Locally, one command starts both; the hosted copy needs nothing on a designer's machine.
- "Designers stay in Heroku", "Two copies drift between the lift and Pilot A" and "The pilot passes on easy pages" lose their pilot mitigations: Heroku is not frozen, and drift is caught by running the lift again.
- New: **we build the wrong thing.** Accepted by the ruling: building is cheap, and the UCD team's use tells us.

| Risk | How likely | What we do |
|---|---|---|
| Designers stay in Heroku | Medium, lower than before: the same Kit, and nothing is left behind | The lift first, then Pilot A on real germinal work, before any bridge work |
| The lift breaks on Kit 14 | Medium: Heroku's version mount reads Express router internals, untested on Express 5. NRF's failed attempt tells us nothing here: its CI ran Node 20, so no test ran | A smoke test of every route in every version; Node 22 or later in CI; the fidelity table; walkthroughs; each designer checks their own latest work |
| Two copies drift between the lift and Pilot A | Medium: designers keep working in Heroku until the pilot, and the pages they change most are converted in that time | Record the Heroku commit. Just before Pilot A, copy unconverted pages again from Heroku's `main`, and diff Heroku since the recorded commit: each change to a converted page is applied by hand and listed in the fidelity table. Freeze Heroku when the pilot starts |
| The data sync breaks when a stub moves on main | Medium: it imports the real stub modules | A test that fails when a page cannot read the sync's output; a weekly sync pull request shows the break |
| Custom pages pile up and the content designer cannot change them | Medium | Words in page files from the start; increments 11 and 12 convert dates, reveals, task lists and lists |
| The pilot re-tests a settled design | High if unplanned: Design release 2.1's germinal path is being built now | Pilot A runs the next germinal round; the 2.1 port is only for fidelity |
| The pilot passes on easy pages | Medium | The slice includes the hub, dates, reveals, a commodity search and list, and an address finder; the pilot covers the work around the journey too |
| The work around the journey is too heavy in their engine | Medium, down from high: it already runs after the lift | Converted from working pages, one at a time; plain Kit pages stay until each is converted |
| Hooks grow large, as at NRF | High: NRF's run to 642 to 2,321 lines per journey | One hooks file per journey; no second copy of Heroku's `routes.js` |
| Add-another breaks the engine | Medium | After Pilot A, with loader checks and tests; the lists run as custom pages until then |
| Designers clash on the same page | Medium: NRF's content designer made 39 `git pull` merges | A session-start pull with rebase; daily branches; the agent stops and asks on a same-page clash |
| Cursor users get no guard hooks | Certain for one designer | Cursor rules in prose; the pull request check lists shared-copy changes |
| A red check holds a designer's change | Medium: copy edits caused some of NRF's red runs | A smaller check on copy-only changes; the engine owner fixes engine faults before the next session; Pilot A counts blocked merges |
| Workspace rules clash with designers' self-merges | Certain without an exemption | A written exemption in `trade-imports-workspace/CLAUDE.md` and the repo's doc page (increment 2) |
| Handoff tagging fails in CI | Medium: the fresh repo's never worked | Proven in increment 2, before Pilot A needs it |
| One broken journey takes down every page | Known engine bug | Fixed in increment 4 and sent upstream |
| Our fork drifts from NRF | High: the fresh repo already drifted 32 commits | `upstream` remote, separate extension files, pull requests back, monthly check |
| One person holds the engine | High, as at NRF | Reviewed engine pull requests; second owner for the page export and the proxy contract |
| Germinal products fails a spike check plants passed | Medium: it adds an upload and 4 add-another lists | Increment 10 runs it before the base; each check has a named fallback |
| Designers will not run two processes | Medium: blamed for the plants prototype's low uptake. Nothing yet shows it running in Claude Code on the web, where the most active designer works | A designer runs it in increment 10. One command starts both. A hosted base per designer if they cannot. Pilots A and B measure setup. Without Docker the checkout route needs Node 26 beside the light tool's Node 24, and a webpack build of the frontend (the engineering judge's concern 8). Increment 10's designer run shows whether that works in their tool |
| Hosting two processes on CDP behind one password | Unknown | The platform answers in increment 10. Fallback: the real image runs inside the light tool's container, which the engineering judge warns is close to a second product. If the platform refuses stub sign-in behind a password, there is no hosted base and rounds run locally |
| Stub mode on a hosted copy is a security hole | High without care: stub mode hands a session to any caller, and `NODE_ENV=development` turns off secure cookies, secure context, log redaction and ECS logging | The real app is reachable only through the Kit password. Those settings are set back by env var, shown in increment 10's hosted-shaped start |
| The real app's request contract changes under the proxy | High: about twice a week on plants main. The paper counted 16 of 151 plants commits since 10 October; the engineering judge counted 19 touching a wider file set | A contract test in each frontend fails where the change was made. One fix mends every overlay. Pinned image tags |
| Write-through cannot carry a taken page's answers | Medium: proved for radios, a confirmation, a refusal and a removed question only | Increment 10 tries free text, dates and type-ahead. If it fails, increment 10's fallback for check 5 applies |
| A placeholder hides a removed question, or picks a branch | Medium | The ledger lists every placeholder as "answered by the prototype, not the participant". A field a gate reads is never answered by a placeholder |
| Research data lost on restart, or with the browser | Medium: stub data is in memory, and a participant's dashboard lives in their cookies | Re-seed per session from `happy-path.json` into the participant's browser; pin the image for the round; a new browser means a new seed |
| Anyone with a notification reference opens it in stub mode | Certain: another organisation opened one by URL in the spike, and it joined their dashboard | Hosted copies are reachable only through the Kit password. Stub data is fictional |
| Research seams: placeholders, and new questions missing from check answers | High until live-data pages can be taken | No research round on the base until every answered question shows on check answers, and check answers hides or marks every placeholder row during a round (increment 18) |
| Live-data pages, the ones designers redesign, stay untakeable | Medium: the view-model read needs a pull request in each frontend | The view-model read, proved in the spike; the answers mirror if a frontend declines |
| Mixed styles: Kit pages and real pages on one origin | Medium: in the spike taken pages showed the Kit's header | Taken pages render in the real app's chrome, on its govuk-frontend version; the nightly jobs keep the versions in step |
| `/public` clashes on one origin | Low now: no shared name at either pin, and the real app's names carry a content hash | The Kit's own files win at their exact path; every other `/public` path goes to the real app |
| Flow changes are what designers most want, and they fight the real guards | High | A new page between two real pages through one redirect; a taken page can link anywhere. Reordering real pages is not planned |
| The ledger cries wolf | Medium: every new question is "not built yet", and normal GET branches looked like guards in the spike | Separate headings; only "refused by the real service" is a finding. A list of normal GET branches per set |
| Backend, PIMS and IPAFFS rules stay invisible | Certain | Say so on the ledger page. DISTIL and engineering review catch them, as today |
| `adopt` drops designer work silently | Medium: matching by heading and fields is untested | A list of every page and its fate, confirmed by a designer before the old journey goes |
| New ideas to learn: pin, take, let go, adopt, the ledger's headings | Medium: Heroku never asked designers to hold that model | A designer reads the pin bump report and ledger unaided in increment 10 and Pilot B |
| DISTIL's trace comparison reads badly to engineers | Medium | Traces pair by URL on the base; a page-to-URL map otherwise; the words patch and the ledger go in beside them |
| A designer splits or merges pages, breaking the words match | Medium | Words-back flags the page for a person and writes no patch |
| Designers design flows that cannot be obligations | Medium | The ledger and DISTIL say so; DISTIL turns it into a requirement an engineer can build |
| Welsh falls behind | Certain for designers' words | `[Welsh needed]` markers and the parity test in the real app |

## What is lost

Lost to Sam's build-now ruling is listed at the top, under "Sam's ruling: build now". The table below is the earlier revision's; rows that name a pilot or increment 10 now hold without the pilot.

| What | Lost to whom | Why we accept it |
|---|---|---|
| Real behaviour on taken pages that write-through cannot carry | Designers | Untouched pages keep real code on stubs through the base. Taken pages still get real validation on submit |
| A self-contained prototype with no real app running | Designers who want one | A designer who wants one starts a plain light-tool journey, as at NRF |
| Redesigning live-data pages: check answers, the hub, the dashboard, the pickers | Designers, until increment 18 | They stay real until a data source lands; a designer describes a change in the handoff until then |
| Organisation per participant | Researchers | It separates nothing: dashboards come from cookies. Seeding into each browser does the job |
| Fresh from main during a research round | Designers | Rounds pin a commit so untouched pages do not change mid-round |
| Heroku's own example data, where the real stubs cover it | Designers | The ruling: real data, kept in step with main. Heroku's postcode lookup stays |
| A plain-words flow diff of our own | Engineers | DISTIL's trace comparison does that job, on the route engineering already runs |
| Welsh in the designer's view | Content designers | Welsh is a machine draft in the real app today |
| A flow model that matches the real one, on content journeys | Designers | `next` rules are easier to think in; engineers translate. On the base, untouched pages keep the real flow |
| A drop-in patch of a whole page or flow | Engineers | Only words patch mechanically. Pages and flow arrive through DISTIL |
| Changing a custom page's fields, bounds or rows without code | Content designers, until increments 11 and 12 convert them | Parity first; the interaction designer changes them with their agent, as in Heroku today |
| Words in markdown on lifted pages | Content designers, until each page is converted | Lifted pages keep Heroku's inline words; increments 6 and 7 move the ones designers work on |
| Plain Kit pages on the flow diagram and screen wall | Everyone, until each becomes a custom page with `links:` | Heroku has no flow diagram or wall today, so nothing is lost against it |
| Heroku as a fallback during Pilot A | Designers | It freezes when the pilot starts, so two copies never drift. If the pilot fails it can be unfrozen |
| The engine's own page types in the pilot | Pilot A | They are improvements after it, not a gate |
| Per-change review of content and custom pages in the prototype | Everyone | As at NRF. Engine changes and the real app keep full review |
| A change live the moment it is pushed | Designers | A red check holds it until fixed. NRF accepts red tests to avoid this; we accept the wait, and measure it |
| Straight-to-`main` for content | One designer | The other two already use a daily branch |
| Enforced guards in Cursor | The designer who uses Cursor | Claude Code hooks do not run there; prose rules and the pull request check stand in |
| About 59,200 lines of plants prototype tooling | Sam, once increment 22 lands | The useful parts move: set install, walkthroughs, pacing, the demo page. Real code on stubs comes back through the base |
| Heroku's old versions as content journeys | Designers | They stay live as lifted plain Kit pages. The latest-version guard hook asks before an agent edits an older one; only the latest of each journey is converted |

No longer lost, since the parity ruling: bespoke styles outside GOV.UK. Heroku's 202 bespoke `.app-*` selectors (of 240) move across with the lift, and custom pages keep using them.

No longer lost, since the fresh-from-main ruling: real code on stubs, real validation, Back links and obligation flow on every page a designer has not taken.

## Alternatives considered

| Plan | What it is | Why not chosen |
|---|---|---|
| Fork (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/fork.md`) | NRF's light tool for designers, with no link to the real service | No real-journey start, no drift measure, no handoff into DISTIL; developers rebuild everything, as from Heroku today |
| Graft (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/graft.md`) | NRF's tool ideas built into the plants prototype, which runs the real code | See below |
| This plan's earlier bridge: an as-built exporter in tim | Export today's real journey as markdown and YAML | Lossy and frozen: 2 of 13 germinal flow pages export cleanly, 3 more with date and reveal types, 8 custom; plants 6 of 13; live animals not measured. It drifts the day it is written. Both judges scored it 5 |
| Plants prototype lite (`fresh-from-main/options/plants-prototype-lite.md`) | Sparse design releases over the real set, inside the plants prototype | Every change is real JavaScript; plants only; no freeze for research; germinal products needs an animals twin. UCD 4, engineering 5.5 |
| Any single fresh-from-main option (`fresh-from-main/options.md`) | Static export, trace crawl, proxy overlay or shared definitions alone | The copy-based ones hit 13 to 15 of 44 screens editable and 27 frozen. The proxy alone edits by CSS selector and HTML dump. The combination takes a part from each |
| Take `nrf-prototypes` whole | Their live project | Kit 13, 19 NRF journeys, three generations of map code |
| Lift Heroku alone, with no content engine | Heroku moved onto Kit 14 and CDP, with checks | It keeps the 16,925-line routes file and 9 copies for good, and a content designer still needs code for every word. This plan keeps that file too at first, but moves pages out of it as they are converted. It is the fallback if Pilot A fails, not the goal |
| Do nothing | Keep Heroku and the plants prototype | Heroku has 9 near-identical copies and red demo tests; the plants prototype is unused by designers |

Why graft was not chosen:

- It keeps designers on a base that needs Claude and about 9 files for a new page.
- It covers plants only, so animals and germinal products stay on Heroku.
- It changes the real frontend's copy format for a prototype goal.
- Its claim that about 100 files call `copyFor` is wrong: 39 do.

What we lose by not taking each:

| Plan | What we lose |
|---|---|
| Fork | Nothing designers need: its best parts are grafted in. We take on the bridge's engineering cost instead |
| Graft | Designers editing the real code itself. Real validation, Welsh and obligation flow come back on untouched pages through the base |
| The earlier exporter | An offline copy of the real journey |
| Plants prototype lite | Taking a page as real JavaScript, with the real template |
| `nrf-prototypes` whole | Nothing: we port its named fixes |
| Lift Heroku alone | Nothing: the lift is increment 3 of this plan |
| Do nothing | — |

## Calls I made

New with Sam's build-now ruling:

- **A factory row comes first** (`inc-025`), in the workspace only, so the gate has rungs for the design prototype before any row builds in it. It also takes the rule-2 exemption and the nightly line that were in the stand-up row.
- **Removed rows keep their ids.** Merged rows are `merged-into`, the germinal pilot slice is `dropped`, and the rows for people or other teams are `deferred`, so no id is reused. The second spike and both pilots are removed outright.
- **The germinal journey smoke and `happy-path.json` are deferred, not built here.** Germinal products is not on the animals frontend's `main`, so they belong on its own branch. The base seeds germinal products from a scenario of its own until then. What is lost: engineering's journey-level germinal check waits for that theme.
- **The germinal products pilot slice is dropped.** The base gives the real germinal journey; a hand-ported content version would be a second copy.
- **Fresh from main runs before the Heroku lift,** as Sam ordered. So taking a page reads lists from the real frontend at the pin, not from the data sync, which now lands after the lift.
- **Rows combined:** stand-up with hardening, reality back with the ledger, the four page types, and walkthroughs-through-the-base split between walkthroughs and the trace bridge. Every row that stands alone says why in its notes.
- **Words back changes tim only.** Applying a patch is a later `frontend-change` increment, so the row no longer lists the real frontends.
- **The date page's look is a per-page setting,** `govukDateInput` or the MoJ date picker, so nothing waits for the designers to choose.
- **Criteria a person had to judge became checks or moved out:** "a designer read it without help" and "each designer opened their latest work" moved to `deferred.md` or were dropped; "no research round runs until" became behaviour under test.
- **The image sets `USE_HTTPS=false` itself,** so Sam raises no `DEFRA/cdp-app-config` change before the first deploy. Only the `PASSWORD` secret is his, in the CDP Portal (`deferred.md`).
- **The whole run waits for the repo.** The branch lifecycle opens its branch in every envelope repo before any row, so even the workspace-only factory row waits for Sam to create and clone the design prototype. Landing the factory row first would mean editing the envelope twice for one row.
- **The design prototype's pull request merges after `inc-002` and after `inc-008`,** so designers get the light tool and then the real-journey base on the hosted copy mid-run. A new pull request on the same branch opens before the next launch.
- **The live-data row's tests pin each frontend on `feat/NO_JIRA-design-prototype`,** so the view-model read it adds is exercised before that branch merges. A manifest may pin a commit on any branch the frontend's origin has.
- **The repo keeps a way to take NRF's later engine changes** from the commit it recorded: an `upstream` remote or a sync command like the plants prototype's `sync:upstream`, the plan stage's choice.

From the fresh-from-main revision (several now superseded by the ruling above):

- **The combination goes into the plan before either judge's pre-plan conditions have run.** Both judges' support was conditional, and Sam's ruling adopts it only "if the spike passed and the judges support it". I read that as support on conditions, and moved those conditions from "before the plan" to "before the base": they gate increment 14 through increment 10. What is lost: the plan commits to rows the judges wanted proven first. The engineering score stays 6.5 until the hosted-shaped start passes.
- **Fresh from main stays behind Pilot A,** with the rest of the bridge, rather than being decoupled. A failed Pilot A loses it, although Sam ruled it core. The base needs the light tool designers chose; without that choice there is nothing for it to sit under.
- **No hosted base if the platform refuses stub sign-in behind a password.** Rounds run locally instead. The bundled-container fallback answers only a refusal of two processes.
- **Example notifications come from `happy-path.json`, not the stub store.** The stub store holds no fixture records, so the data sync does not claim them.
- **`tim capture` is extended, not worked round,** for a base URL, no `webServer`, storage state and a pinned commit or image (workspace rule 8).
- **The combination is adopted although the spike missed its pass rule on check 4.** The outcome held by a different mechanism, the paper names no fallback, and both judges back the combination on conditions. The base's scope changes instead, and the second spike run must pass check 4 as restated.
- **The second spike run is its own gate before the base,** carrying every judge's pre-base condition and the paper's fallbacks.
- **The data sync lives in the light tool,** as `npm run data:sync` and a weekly workflow, not in tim. It must run in Claude Code on the web and in CI without the workspace.
- **Heroku's commodity data gives way to the real services' wherever the real data covers the same thing.** The ruling names the postcode lookup as Heroku's one exception; any other gap the sync finds keeps Heroku's data and is listed in the fidelity table.
- **Walkthroughs reuse the plants prototype's code** rather than NRF's JPG export, because they are what Sam named and they already make videos, pictures and traces.
- **The trace-based handoff waits for Pilot A and the walkthroughs, not Pilot B.** Walkthrough traces exist on any journey, so it no longer needs the base.
- **The planned `tim prototype flow-diff` is dropped.** DISTIL's comparison of two trace sets does its job.
- **The plants prototype's sync runs until it is archived,** not only until the base is live as the paper proposed. Its retirement now waits for Pilot B, and a live prototype should not drift.
- **A failed Pilot B keeps the base rows while designers use them.** Fresh from main is core by ruling; only words back stops being used on the real service.
- **Pilot B waits for live-data pages.** It includes a research round on the base, and no round runs there until every answered question shows on check answers.
- **Build the view-model read, with the answers mirror as the fallback.** The spike proved the read gives the real formatting and labels; the mirror does not.
- **A new page between two real pages is one rewritten redirect,** not a flow rule. Reordering real pages stays unplanned.
- **`adopt` is its own row,** after the base and Pilot A, as the engineering judge asked.

From the parity revision, still holding:

- **The lift moves all of Heroku, not only the latest version.** Parity means every version Heroku's index lists keeps working. Only the pages designers work on now are converted to custom pages.
- **Old lifted versions are live but frozen.** Designers edit the latest version of each journey; the latest-version guard hook asks before an agent edits an older one.
- **Heroku's routes file is one hand-coded journey,** `heroku`, with its index at `/heroku`. The fresh repo's homepage keeps `/`.
- **The last lift diffs, not copies, for converted pages.** A copy would put back plain Kit pages a conversion removed, and miss Heroku changes to them.
- **Heroku freezes when Pilot A starts,** after a last lift. Not after the work around the journey.
  - Two live copies would drift.
  - Parity means nothing is left behind.
- **Heroku retires in its own row (increment 24),** once Pilot A has a verdict. Retiring it does not wait for the bridge.
- **"As built" differences are generated in the handoff (increment 13),** from the trace diff they need.
- **The shared tools package waits for Pilot A, not the bridge.** It packages tools the light tool already has.
- **The work around the journey (increment 6) comes before Pilot A, at medium risk.** It is conversion of working pages, and it is most of what designers change.
- **Engine page types come after Pilot A, as content-designer improvements.**
  - UCD first wanted all four before the pilot; engineering wanted the riskiest behind the gate.
  - The ruling settles it: custom pages give parity, so none gates the pilot.
- **The full postcode lookup moves, not a sample.** Parity needs it, and the real services have none. It is kept out of every clone; the lift picks how.
- **Custom templates, hooks, plain Kit pages and taken pages follow the content merge rule,** a self-merge on a green check. The engine itself keeps reviewed pull requests.
- **Port `links:` in increment 2,** because the fresh repo lacks it and the lift needs it. Offer it upstream.
- **Pilot A runs the next germinal round, on a port of Design release 2.1.** The 2.1 port checks fidelity, not new design: engineering is building 2.1 now.
- **A daily branch and self-merged pull request for content, not straight to `main`.** Two of three designers already chose it, and it keeps a red check from hiding a live change.
- **Cursor gets prose rules, not enforced guards.** Claude Code hooks cannot run there.
- **The page export lives in tim.** The engine sync between the two frontends is a manual port, and its only record is one range measured on 10 September 2026 (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/docs/README.md`, "Engine sync"). So code in one frontend would not reach the other; tim reads each frontend's own engine in-process, as the service map does.
- **Canary the base on germinal products, pinned to its branch,** the journey that needs the whole change. Then plants, then live animals.
- **Handoff feeds DISTIL**, in place of a pinned Heroku commit, rather than a new story path.
- **Merge the designer's pull request 26** in increment 1, and carry "the address stays private" into the new tool.
- **Germinal products and all three Heroku designers for Pilot A**, from bridge, with fork's pilot measures.
- **Plants prototype repair as increment 1.** It stays live until increment 22, so it must work.
- **Sam owns the page export and the proxy contract, with an animals frontend engineer as second owner,** named before increment 14.
- **Words as markdown in the real frontend is deferred,** not planned, until Pilot B passes.
- **New repo name `trade-imports-prototype`,** from the bridge and fork plans. Any name works.
- **Row ids stay stable.** Display numbers changed; ids did not, and `inc-008` keeps its id though its scope was rewritten.
- **Add-another converts every custom list page,** not only the commodity list: commodity lines, transit countries, transporters and documents.
