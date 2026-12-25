# Option: plants prototype lite

What this is: one option for "start a fresh prototype from the real service's main, and keep engineering reality flowing back into it".

It keeps the plants prototype's approach: a copy of the real frontend on stubs, a weekly upstream sync and design releases. It strips that down to what designers need, and adds the NRF team's tools on top, instead of building a separate light tool.

Written 10 December 2026. Read at `trade-imports-plants-frontend` `origin/main` `05cad0c` (8 December) and `trade-imports-plants-prototype` `origin/main` `96c3747` (6 December).

## Corrected after review

`../options.md` overturned these. Where the body below disagrees, this block is right.

- **"Take" as described renders the wrong template.** It rewrites the `config.js` import, which holds `TEMPLATES`, so a taken page renders the real template, not the designer's.
- **Germinal products is a cost question, not a timing one.** An animals twin could pin the germinal branch, as the proxy does. The cost is a second copy-of-frontend prototype (Large, high risk).
- **It has no freeze for a research round.**
- **Kept:** its finding that real pages are set-agnostic, and the per-page three-way merge for taken templates.

## Summary

1. **The big change: a design release holds only the pages a designer changes.** Every other page is the real page, served live from the synced copy of main.
2. **Today a release is a 161-file copy, and about 85% of it is dead weight.** In both real releases, 136 and 137 files are byte-for-byte the real set they were copied from. The designer owned about 25 files each.
3. **That dead weight is what broke.** Sync #35's port changed 87 release files. Only 3 of them were files a designer had changed.
4. **Fresh from main becomes free and permanent.** A new release starts with no pages of its own, so it is today's real journey at full fidelity. Untouched pages keep following main every week.
5. **Engineering reality reaches a changed page by a three-way merge per page.** On the one page the designer rebuilt, 6 of 9 files merged on their own. 3 needed a decision (12, 12 and 90 lines).
6. **Impossible designs are caught by checks against the real set, not by declarations.** A resolver found, with no app running, that the designer's dashboard imports a file engineering deleted on 10 November.
7. **NRF's tools sit on top:** screen wall, flow diagram, scenarios, compare, words files, research aids and handoff dates.
8. **The honest weakness stays.** Designers still change pages through Claude and real JavaScript. Plants is not where they work. Germinal products needs a second prototype and is not on main yet.
9. **9 increments.** 7 for plants, 1 for an animals twin, 1 to share the layer between the two.

## What this option is

| | Plants prototype today | Plants prototype lite |
|---|---|---|
| Base | A copy of the real plants frontend on stubs | The same |
| Upstream sync | Weekly pull request, overrides-aware | The same, with a check that every release still resolves |
| A new design release | Copies the whole set: 149 to 163 files | Starts with no pages of its own: `release.json` only |
| Pages the designer did not touch | Frozen at the day of the copy | The real page, live from the synced main |
| Pages the designer changed ("taken") | Inside the frozen copy | A copied page folder with its own base commit |
| Engineering changes to a taken page | `drift` lists them; `carry` was never used | Three-way merge per page on every sync |
| Words | JavaScript copy modules | A words file per page that overrides only the keys the designer changed |
| NRF tools | None | Screen wall, flow, scenarios, compare, research footer, handoff dates |
| Prototype-only work | `design-gaps.md` and `NEEDS_A_REAL_SERVICE`, written by hand | The same, plus generated "designed against built" checks |

## Half 1: a fresh prototype from main

### The mechanism

A release becomes a sparse overlay on the real set.

- **Start.** `designer:release new <name>` writes `release.json` with the real main commit, and mounts the release at `/<name>`. No page files are copied.
- **Mount.** The release's gateway registers the real set's route objects under its own set id and prefix. Its obligations, flow and task rows are the real ones, keyed by the release's id.
- **Take a page.** `designer:release take <page>` copies that one feature folder into the release. It records the real main commit it came from as the page's own base. It rewrites the page's imports of sibling pages to point at the real set.
- **Let a page go.** Deleting the folder puts the real page back.
- **Flow and obligations** are taken the same way, as units, when a designer changes page order or branching.

### Why it can work: the real pages are already set-agnostic

Checked in `trade-imports-plants-frontend` at `05cad0c`:

| What a page needs | Where it comes from | Bound to one set? |
|---|---|---|
| Its URL prefix | Hapi's plugin `routes.prefix` (`trade-imports-plants-prototype/src/server/router.js` line 30) | No |
| Its answers, flow and obligations | The per-request set context (`src/server/app/shared/set-context.js`, `routeWithSetContext`; `model/obligations/manifest.js`, `setKeyed`) | No |
| Its template | `TEMPLATES` from the set's `journeys/linear/config.js` | Yes: an untouched page renders the real template, which is what we want |
| Template includes | Literal `high-risk-plants/...` paths in 2 pages (`address-book-picker`, `commodities/list`) | Yes, only matters once a designer takes one of them |

- The real repo already guards this: `src/server/app/no-set-singletons.test.js` refuses set-level singletons, because a second set must co-reside with the first.
- So an untouched page's module can be used by reference from the release. Nothing needs copying or renaming.

### What the copy costs today

Probe: each release file compared with the real set at the release's base, after turning the set id and every UUID into placeholders.

| Release | Files | Same as the real set | Changed | New |
|---|---|---|---|---|
| `plants-working` (dashboard rebuilt, a filter page added) | 161 | 136 (84%) | 8 | 17 |
| `routing` ("find" questions, placeholder notifications) | 163 | 137 (84%) | 7 | 19 |

- Of the changed files, 3 per release are scaffolding: `config.js`, `features/index.js`, `docs/README.md`.
- So each designer round touched 1 existing page (the dashboard) and added 1 or 2 new pages.
- Sync #35 (`trade-imports-plants-prototype` `2a34ca0`) changed 87 release files to port them. 3 were designer-owned: the dashboard controller in both releases and the `find` controller.
- In a sparse release, the other 84 would never have existed.

### What a designer gets on day one

The whole real journey, at the real URLs under `/<release>`, with real validation, Back links, obligation-driven branching, Welsh and stub data. The existing CI canary already proves a copied release boots and can be walked (`trade-imports-plants-prototype/.github/workflows/check-pull-request.yml`, "Design release canary"). A sparse release is a smaller case of the same thing.

## Half 2: engineering reality back into a prototype in progress

### Untouched pages: nothing to do

They are the real pages. When the weekly sync lands, every untouched page in every release shows engineering's change.

### Taken pages: a three-way merge per page

On every sync, for each taken page:

- base: the real page at the page's own base commit
- ours: the designer's page
- theirs: the real page on today's main

Each file is merged with `git merge-file`. Then:

| Result | What happens |
|---|---|
| Only engineering changed the file | Take the real file. Silent |
| Only the designer changed it | Keep theirs. Silent |
| Both changed it and it merges cleanly | Commit the merge. The page gets an "engineering changed this page" badge on the wall |
| A conflict | The sync pull request leaves that page on its old version and lists it. The designer, with Claude, decides: keep, take engineering's, or blend |

Once merged, the page's base moves to today's commit, so the next sync only sees new changes.

### Probe: the dashboard the designer rebuilt, against today's main

`plants-working`'s dashboard (`ce34385`, 2 November), base `85d1eb8`, merged with real main `05cad0c`:

| File | Designer changed | Engineering changed | Result |
|---|---|---|---|
| `controller.js` | Yes | Yes | Conflict: 1 hunk, 12 lines (imports) |
| `template.njk` | Yes | Yes | Conflict: 1 hunk, 90 lines (engineering removed the post-action rows the designer had restyled) |
| `copy/copy.en.js` | Yes | Yes | Conflict: 1 hunk, 12 lines (engineering added a `body` paragraph) |
| `copy/copy.cy.js` | Yes | Yes | Clean merge |
| `notification-helper.js` | Yes | Yes | Clean merge |
| `page.js` | No | Yes | Take engineering's |
| `view-model/row/actions.js` | No | Yes | Take engineering's |
| `view-model/row/index.js` | No | Yes | Take engineering's |
| `view-model/sort-options.js` | No | No | Unchanged |

- 6 of 9 files need no person. 3 need a decision, all on the one page the designer cared about.
- A clean merge is not proof of a correct page. The wall's badge and a walk of the page are still needed.
- Today, the same catch-up means `drift`, a new release, `changes` and `carry` through UUID maps. No commit anywhere shows a carry.

### Catching the impossible

"Impossible" comes in four kinds. Each is checked against the real set, because the release runs on it:

| Kind of impossible | How it is caught | Exists today? |
|---|---|---|
| A taken page leans on something engineering removed | An import resolver on every sync pull request | No. Probe below |
| A page asks for something the real service does not store | Compare the release's `collects` and obligations with the real set's. New names are flagged "needs a real service" | No. Data is in-process (`dispatchPages`, `obligations/index.js`) |
| A page uses a fake service | `NEEDS_A_REAL_SERVICE` from `contract.json` (`trade-imports-plants-prototype/src/server/prototype-support/contracts.js`) | Yes |
| A page breaks a rule engineering will not copy | Lint for the DR2.1 invariants: no custom JavaScript, no pop-ups, no `app-dr2-*` styles (`trade-imports-workspace/workareas/shared/design-release-2-1/backlog.json`) | No |
| A page differs from what was built | Walk the release and the real set with the same `happy-path.json` scenario. Diff page models: headings, fields, hints, options, rows | Built once and retired (`git show a3529044^:tim/src/parity/capture/page-model.js`) |
| Words still pinned by real tests or `openspec/` | `trade-imports-plants-prototype/scripts/designer/handoff/impact.js` | Yes |

The page-model diff is cheap here and hard in a light tool: release URLs are the real URLs with a different prefix, so pages pair by slug.

Together these generate the "built against designed" list per page that the Heroku "as built" copy keeps by hand (`GB-notification-service/app/views/design-release-1-built/_build-differences.html`).

### Probe: does a sparse release still resolve against today's main?

I laid `plants-working`'s two pages (dashboard and the filter page, 16 files) over an extract of real main `05cad0c` as a sparse release. Then I resolved every relative import:

| Import lands | Count | What it means |
|---|---|---|
| Inside the sparse release | 18 | Fine |
| The shared platform | 18 | Fine |
| A real-set file the release does not hold (`config.js` twice, `commodity-type/page.js`) | 3 | Rewritten to the real set at take time |
| Nowhere | 2 | See below |

The 2 that resolve nowhere:

- `services/notification-search/index.js`: a prototype-only fake service (`overrides.json` `ours`). The resolver must also look in the prototype's own layer. A tooling gap, not a design problem.
- `flow/run-state.js`: real main deleted it on 10 November ("EUDPA-774: Save and continue always goes on through the rest of the journey", `trade-imports-plants-frontend` `04502b6`). This is the break that made sync #35 an engineering-sized port.

A resolver on the sync pull request would have named that one file on one page, on the day it landed.

## Fidelity across the whole journey

Screens are counted as in `fresh-from-main/ground/real-app-shape.md`: 42 screens and 2 handlers with no screen.

### On day one of a fresh release

| Fidelity | Plants | Germinal products | Total |
|---|---|---|---|
| Real code, live from main, stub data | 19 screens + 1 handler | 0 today | 19 + 1 |
| Same, once an animals twin exists and germinal is on main | — | 23 screens + 1 handler | 42 + 2 |
| Prototype-only (hand-built, not real) | 0 | 0 | 0 |

- Every service in both frontends has a `stub.js` beside `real.js`, `cdp-uploader` included. So germinal's accompanying documents page renders, but its virus scan status is faked.
- Option lists come from captured reference data (`src/server/app/services/_capture/`), so they are realistic and move with main.

### After one design round, using the two real releases as the sample

| Fidelity | `plants-working` | `routing` |
|---|---|---|
| Real page, live from main | 18 screens + 1 handler | 18 screens + 1 handler |
| Taken: real page plus design change, merged forward each sync | 1 (dashboard) | 1 (dashboard) |
| New, prototype-only | 1 (filter page) | 2 (`find`, placeholder notification), with a 741-line fake tariff service |

Against today, where the same rounds left all 19 screens frozen at 13 October.

### Words

- Plants has about 465 copy keys across its English copy modules. About 33 are functions with arguments, such as a date range.
- Words files would carry the plain-string keys. Function keys stay as `{{ placeholder }}` strings, as in the graft plan.
- A words file holds only the keys a designer changed. Untouched keys follow main, and a conflict is one key, not one file.
- The real frontend's copy format does not change. This removes the graft plan's riskiest increment.

## Playwright walkthroughs and traces

- Walkthroughs drive `happy-path.json` scenarios (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/flow/fixtures/happy-path.json`) through the release at real URLs. They already do this today (`trade-imports-plants-prototype/scripts/designer/walkthrough/`).
- A release has a JavaScript flow module, so `tim capture` can trace it as it is, unlike a `journey.yaml` light tool.
- Release traces and real traces pair page by page, so a trace set from a release is a clean DISTIL source with the differences already marked.

## What we strip, keep and add

| Area | Today | Lite |
|---|---|---|
| `designer:release` freeze, carry, remount, retire, changes | 2,847 lines with tests | Replaced by take, let go and per-page merge |
| `designer:kit` (Heroku page port) | 566 lines | Drop |
| `designer:research` (research mode as a commit) | 1,490 lines | Replace with a session switch in a research footer |
| 4 multi-agent workflows in the `prototype` skill | Never run for real | Drop |
| GitHub Pages publishing | Failing since 28 October behind `continue-on-error` | Drop: the wall replaces it |
| Pre-commit on every save | Format, lint and about 4,500 unit tests | Release checks only on the designer path |
| `designer:check`, `where`, `handoff`, `service`, walkthrough, service map | Kept | Kept, shorter docs |
| Screen wall, compare, scenarios, flow tab | None | Added, from NRF's tools and our service map |
| Research footer, handoff dates per taken page | None | Added |

## How a designer starts a fresh prototype from main

1. Open Claude Code at the workspace root (the `prototype` skill routes the request), or in the prototype repo once it no longer needs the workspace.
2. Say "start a new design release called `<name>` from the real service".
3. Claude runs `designer:release new <name>`. The chooser lists it, and `/<name>` opens today's real journey, filled from any example.
4. On the screen wall, pick the page to change and say what to change. Claude takes that page, or only its words.
5. Walk it in the browser. Record a walkthrough if wanted.
6. Each Monday the sync pull request updates every untouched page. Taken pages either merge silently or appear as "engineering changed this page" with a choice.
7. When a page is ready, mark it with a handoff date. The tag, pictures and the generated "built against designed" list go to engineering.

## Cost

| # | Increment | Scope | Risk |
|---|---|---|---|
| 1 | Repair the base: land sync #42, fix publishing, wire the edit guard | Small | Low |
| 2 | Sparse releases: mount by reference, `new`, `take`, `let go`, import resolver in CI; convert `plants-working` and `routing` | Medium | Medium: co-residency with shared obligation ids is not yet proven (see risks) |
| 3 | Per-page merge on sync, with badges and a conflict list; retire freeze and carry | Medium | Medium |
| 4 | Words files per page as key overrides | Medium | Medium |
| 5 | Tools hub: screen wall, flow, scenarios, compare | Large | Medium |
| 6 | Reality checks: collects and obligations diff, invariants lint, page-model diff of release against real | Medium | Medium |
| 7 | Research footer and handoff dates; slim the skill and commands | Medium | Low |
| 8 | Animals twin: `trade-imports-animals-prototype` from the animals frontend, once germinal is on main | Large | High: a second product, gated on pull request #529 |
| 9 | Share the designer layer between the two prototypes as one package | Medium | Medium |

Ongoing maintenance:

- 2 weekly syncs once the animals twin exists, each with about 26 `patched` seams.
- Main moves fast: plants changed screens about once a week, live animals about 5 times a week (ground notes). Sparse releases turn that from breakage into badges, but someone still lands each sync.
- Sam owns both prototypes. No second owner exists today.

## Why designers have not used it, and what lite does and does not fix

| Reason (evidence in `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/ours-plants-prototype.md`) | Lite fixes it? |
|---|---|
| Their work is animals and germinal products. DR2.1 is sourced from Heroku, and research ran on Heroku | Only with increment 8, which waits for germinal to reach main |
| Every change is real JavaScript, Nunjucks and obligations, so needs Claude | Partly: words files need no code. Layout and flow still do |
| Heavy set-up: the workspace at a fixed path, Node 26, `tim`, Playwright | No, unless the repo works on its own in Claude Code on the web |
| A sync broke both releases with no designer action, and needed an engineer | Yes: sparse releases shrink the port from 87 files to the taken ones, and the resolver names the break |
| Slow saves: about 4,500 tests on every commit | Yes: the designer path runs release checks only |
| Data resets on every deploy; the hosted password is unconfirmed | Partly: examples make a reset harmless. The password needs Sam in the CDP Portal |
| Real fidelity is a constraint when exploring. One mandate says "Use custom code if you need to in order to match it exactly" | No. Wild ideas stay costly; a new page is still about 9 files |
| It was built before designers asked for it: about 59,200 lines, tried by agents, used by one designer for 3 changes | Partly: lite deletes the unused parts, but the pilot is what proves demand |

## Risks

- **Designers still choose Heroku.** The structural pull (where they work, speed, freedom) is unchanged for plants. High.
- **Shared obligation ids are unproven.** Today's copy swaps every UUID "so two sets never share an obligation id" (`trade-imports-plants-prototype/scripts/new-set/transform.js`). The stores are keyed by set id, so sharing looks safe, but no test has run it. Medium.
- **I could not run the app.** `node` was refused in this session, so the mount-by-reference claim rests on the code and its co-residency tests, not a booted release.
- **A clean merge can still be a wrong page.** The badge and a walkthrough are the guard.
- **A release's base commit can be lost.** `routing`'s `fromCommit` `30a2537` is in neither local clone, so its drift cannot be measured here. Per-page bases must be commits on upstream `main`.
- **Germinal depends on engineering.** No animals twin is worth building until pull request #529 merges.
- **Two prototypes, one owner.** The animals twin doubles the sync work.

## Against the recommended bridge plan

| | Plants prototype lite | Bridge (light tool) |
|---|---|---|
| Fresh from main | Full fidelity, every page, permanently live | An export; about 15 of 42 screens as markdown, the rest ported templates |
| Engineering changes after the start | Untouched pages update; taken pages merge per page | Needs a re-export and a diff |
| Impossible designs | Checked against the real set it runs on | Only a page-model diff, with no shared URLs |
| Designer freedom and speed | Low: real code through Claude | High: markdown, YAML and Kit pages |
| Where designers work today | Not served until the animals twin | Served from the pilot |

## Calls I made

- I made a release sparse by reference rather than by a virtual-file loader. The real pages are already set-agnostic, so reference is simpler. A loader is the fallback if co-residency fails.
- I kept the real frontend's copy format and put words overrides in the prototype only, to avoid the graft plan's riskiest increment.
- I counted germinal at 0 for today: it is not on main and there is no animals prototype.
- I used `plants-working` and `routing` as the sample design rounds because they are the only real ones.

## Probe files

In `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/plants-prototype-lite/`:

- `merge/base`, `merge/ours`, `merge/theirs`, `merge/merged`: the dashboard's three-way merge, with conflict markers
- `overlay/real/src/server/app/sets/plants-lite/`: the sparse release laid over real main
- `port-35-files.txt`: the release files sync #35 changed
- `scripts/three-way.sh`: the merge probe as a script (the session refused to run scripts, so I ran the same steps as single commands)
