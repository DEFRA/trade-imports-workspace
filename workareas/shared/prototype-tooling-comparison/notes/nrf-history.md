# How the NRF prototype is used, and how it got here

Notes on `DEFRA/nrf-prototypes`, the Nature Restoration Fund (NRF) team's GOV.UK Prototype Kit repo, and on `DEFRA/content-driven-prototype`, the generic copy extracted from it.

Evidence is the git history (906 commits, 30 July 2025 to 10 December 2026), GitHub pull requests, issues and Actions runs, and CDP's deployment records in `DEFRA/cdp-app-deployments` (read only).

Paths are repo-relative and prefixed with the repo: `nrf:` for nrf-prototypes, `cdp-proto:` for content-driven-prototype.

## Summary

- Two designers now do almost all the work, straight on `main`, with Claude Code writing the code.
- Henry Neves-Charge (interaction designer) made 411 of the 615 commits since 7 September 2026 (67%). Helen Dickerson (content designer) made 202.
- Leaving out merge commits, that is 406 and 163 of 571. Most of Helen's 39 merges are `git pull` merges.
- 365 of Henry's 411 commits carry a `Co-Authored-By: Claude` trailer. Helen's carry none.
- The content-driven "journey engine" arrived in one spike, merged on 9 September 2026 (pull request 40: 144 files, +36,035 lines, 17 commits).
- Old journeys were not migrated. One journey (quote V6) was rebuilt as content (quote V7); every hand-coded journey was frozen where it stood.
- Every push to `main` builds and deploys to CDP's ext-test environment. That is 509 published versions and 451 ext-test deployments.
- Handoff to developers is a date in `journey.yaml`, per page. CI tags it `handoff/<journey>/<date>` (44 tags) and serves a frozen copy at `/handoffs/<journey>/latest/<page>`.
- Screenshots are no longer committed. They are rendered on demand as JPGs from the "screen wall" by Playwright, or drawn onto a Mural board.
- `content-driven-prototype` was extracted in one sitting on 23 October 2026 (3 commits by Henry). It has not been updated since, while NRF's engine has had 32 more commits.

## Three eras

| Era | Dates | Who | How a journey was built | Commits |
|---|---|---|---|---|
| 1. Prompt-to-prototype | Oct to Dec 2025 | Dan Voyce, Ali Salaman (developers) | A markdown spec in `prompts/implementation/` turned into Nunjucks views and Express routes by an AI command | 219 (Oct 72, Nov 96, Dec 51) |
| 2. Quiet, hand-offs between people | Feb to Aug 2026 | Michael Doran, Dave Buckley, Jonny Wyatt, Engin Gem, a Hyperact developer | Copy a journey folder, edit by hand or re-run the prompt commands | 61 across 7 months |
| 3. Content-driven engine | 7 Sep 2026 to now | Henry Neves-Charge, Helen Dickerson | Markdown page files plus a `journey.yaml` flow, rendered live by `nrf:app/lib/journey-engine/` | 615 (Sep 165, Oct 225, Nov 166, Dec to the 10th 59) |

Monthly counts come from `git log --format=%ad --date=format:%Y-%m | uniq -c`.

### Era 1: prompt-to-prototype (October to December 2025)

- The repo began as a CDP template (`nrf:` commits `3db573f`, `3372980`, 30 July 2025), then an import from an older `nrf-prototype` repo.
- Each journey version was a hand-coded trio: `nrf:app/config/<journey>/routes.js`, `nrf:app/routes/<journey>.js`, `nrf:app/views/<journey>/*.html`.
- The spec for each version was a markdown file in `nrf:prompts/implementation/` (27 files, `01-quote-journey-v4.md` to `quote-journey-v6.3.md`).
- AI slash commands in `nrf:.ai/commands/` (symlinked into `.claude/commands/` and `.cursor/commands/`) did the work:
  - `journey-updates.md` merges a new spec into routes and views
  - `fix-journey-prompt.md` tidies a spec so `journey-updates` succeeds
  - `sync-instructions.md` rewrites the spec to match what was built
  - `content-review.md` checks views against the spec
  - `screenshot-prototype.md` captures each page
- A new version meant duplicating the folder ("chore: duplocating nrf-estimate-1", `nrf:2d8e725`, 30 October 2025).
- Work went through pull requests: 27 of the 43 pull requests in the repo's life (numbers 1 to 27) are from this era, 23 of them by Dan Voyce and 4 by Ali Salaman.
- Dan added the first quality gates: Prettier with Husky and lint-staged (PRs 3 and 4), and a Playwright smoke test plus a `Test` workflow (PR 22, 2 December 2025).
- Most code effort went into the map: Leaflet, then MapLibre (PR 23), then vector tiles served from MBTiles (PRs 24, 26, 27).

### Era 2: quiet months (February to August 2026)

- Low and bursty: 7 commits in February, 28 in March, 4 in April, 2 in May, 10 in June, 5 in each of July and August.
- Michael Doran (`MrMister-88`, Equal Experts) added quote V4 and LPA V3 by duplicating folders (`nrf:c93a689`, `nrf:2a2884e`).
- Dave Buckley ran 11 small map pull requests in eight days (PRs 28 to 38, 5 to 13 March 2026), each merged the same day.
- Jonny Wyatt moved the AI commands into `.ai/commands` with symlinks (`nrf:60d1c9f`) and switched screenshots from Puppeteer to Playwright (`nrf:26d63ef`, 4 June 2026).
- Engin Gem edited quote V6 copy and refreshed its committed PNG screenshots, from `nrf:241b511` (1 July 2026) to `nrf:c3b42ee` (10 July 2026, 27 PNGs).
- A Hyperact developer added a `/figma-journey` skill that rebuilds a Figma flow as a journey (PR 39, merged 12 August 2026). `nrf:CLAUDE.md` now calls its docs "partly stale".

### Era 3: the content-driven engine (September 2026 onwards)

- Henry's first commit is the engine itself: `nrf:df667c8`, 7 September 2026, "content/logic split spike - journey engine, nrf-quote-7, journey tools".
- It rebuilt the quote V6 journey as `nrf:content/nrf-quote-7/` (18 page files plus `journey.yaml`; 19 page files today), with the engine (about 1,600 lines of JavaScript at first, plus `markdown.js`), generic templates in `nrf:app/views/journey-engine/`, the tools page, and a Playwright spec.
- 16 more commits on the `SPIKE-content-logic-flow` branch added the ELK flow diagram, the screen wall, JPG export, live reload, the journey registry homepage and the request-to-use journey.
- Pull request 40 merged the spike on 9 September 2026 ("now the team is happy with it", 94 Playwright tests passing).
- It was opened and merged 27 seconds apart, with no reviews or comments. The pull request recorded the merge; it was not a review step.
- Helen's first commit followed the next day (`nrf:db2a601`, 10 September 2026).
- On 5 October 2026 Henry wrote the working rule into `nrf:CLAUDE.md`: commit straight to `main`; only experiments get a branch (`nrf:0c17f9b`).

## How old journeys moved to the engine

They did not move. The engine was introduced beside them and new work started in it.

| Hand-coded journey | Last edited | By |
|---|---|---|
| `nrf-estimate-1`, `-2` | 4 Dec 2025 | Dan |
| `nrf-estimate-3` | 5 Dec 2025 | Dan |
| `nrf-quote-4` | 9 Dec 2025 | Dan |
| `lpa-approve-2` | 8 Dec 2025 | Dan |
| `nrf-estimate-5` | 10 Mar 2026 | Dave Buckley |
| `lpa-approve-3`, `nrf-estimate-4` | 26 Mar 2026 | Michael Doran |
| `lpa-approve-4` | 30 Apr 2026 | Jonny Wyatt |
| `nrf-estimate-6` | 5 May 2026 | Jonny Wyatt |
| `nrf-quote-6` | 10 Jul 2026 | Engin Gem |

Source: `git log -1 -- nrf:app/routes/<id>.js nrf:app/views/<id>`. None has changed since the engine arrived.

The table shows the main ones. Nine more hand-coded route files were last edited by Dan between 21 October and 5 December 2025: `applications`, `applications-1`, `applications-2`, `case-management`, `edp-search`, `lpa-approve-1`, `lpa-verify`, `nrf-estimate-2-map-layers-spike` and `user-journey-1`.

- 19 hand-coded journeys stay listed in `nrf:app/config/shared/journeys.yaml` and mounted by `nrf:app/routes.js`. They show as "Previous versions" on the homepage.
- A 20th, `nrf:app/routes/applications-2.js`, is mounted directly because it has no views folder.
- The one rebuild was quote V6 to quote V7, in the engine's first commit.
- Everything since is content-driven and new:

| Content journey | First commit | Commits touching it | Page files | `journey.yaml` lines | Hook code lines |
|---|---|---|---|---|---|
| `nrf-quote-7` | 7 Sep 2026 | 41 | 19 | 358 | 655 |
| `nrf-request-to-use-1` | 8 Sep 2026 | 80 | 31 | 946 | 642 |
| `lpa-manage-1` | 24 Sep 2026 | 107 | 24 | 729 | 2,321 |
| `nrf-quote-7-1` | 1 Oct 2026 | 26 | 20 | 371 | 795 |
| `nrf-request-to-use-1-1` | 1 Oct 2026 | 170 | 35 | 1,152 | 971 |
| `assume-liability-1` | 2 Nov 2026 | 71 | 31 | 836 | 1,248 |

Hook code is `nrf:app/lib/<journey>/hooks.js`. LPA and assume liability also have hand-written templates (`nrf:app/views/lpa-manage-1/`, 10 files; `nrf:app/views/assume-liability-1/`, 9 files).

The quote journeys have a few too: `nrf:app/views/nrf-quote-7/` and `nrf:app/views/nrf-quote-7-1/`, 3 files each, and `nrf:app/views/nrf-request-to-use-1-1/`, 1 file.

So "content-driven" does not mean "no code". The staff dashboard journey carries 2,321 lines of hook code for tables, records and statuses.

### Versions within the engine

- A new version is a copy of the content folder: quote V7 to V7.1 and request-to-use V1 to V1.1 on 1 October 2026 ("V7 and V1 kept as of Monday 28 Sept", `nrf:b378336`).
- Each `journey.yaml` has a `homepage:` block with `family` and `version`; the highest version is the main card.
- `nrf:.claude/hooks/guard-latest-version.sh` turns any Claude write under an older version's folder into a permission prompt (`nrf:f0b25da`, 4 November 2026).

## Who commits

| Person | Commits | Role (inferred from email, commits and the Slack chat) | Active |
|---|---|---|---|
| Henry Neves-Charge | 411 | Interaction designer | Sep to Dec 2026 |
| Helen Dickerson | 202 | Content designer (`helendickersoncopywriting@`) | Sep to Dec 2026 |
| Dan Voyce (two identities) | 200 | Developer | Oct to Dec 2025 |
| Ali Salaman (two identities) | 28 | Developer or tech lead | Jul to Nov 2025 |
| Dave Buckley (two identities) | 25 | Developer, maps | Mar 2026 |
| Jonny Wyatt | 15 | Unclear | Apr to Jun 2026 |
| Michael Doran (`MrMister-88`) | 10 | Unclear, Equal Experts | Feb to Mar 2026 |
| Engin Gem | 8 | Developer (security bumps, PR 42) | Jun to Nov 2026 |
| Hyperact developer (`matha31`, `fabs-hyperact`) | 5 | Developer, Figma skill | Aug 2026 |
| Bots | 2 | CDP template | Jul 2025 |

Source: `git log --format='%an <%ae>' | sort | uniq -c`.

By kind: designers 613 commits (68%), developers, bots and others 293.

### What each designer changes (since 10 September 2026, non-merge commits)

| Kind of commit | Henry | Helen | All |
|---|---|---|---|
| Copy only (`content/**/*.md`) | 40 | 141 | 181 |
| Content plus `journey.yaml` only | 58 | 15 | 73 |
| Touches the engine (`app/lib/journey-engine/`) | 78 | 4 | 82 |
| Tests only | 16 | 0 | 16 |
| Tests plus content, no other code | 20 | 0 | 20 |
| Other code (hooks, views, tools, Sass, scripts) | 176 | 3 | 181 |
| Total | 388 | 163 | 553 |

Source: an `awk` classification over `git log --no-merges --since=2026-09-10 --name-only`. "All" includes Engin Gem's 2 security commits, counted as other code.

- Helen is almost entirely a copy editor: 141 of her 163 non-merge commits touch only markdown copy.
- Her other commits mostly edit `handoff:` lines in `journey.yaml` (for example `nrf:5ef67f8` "Update hand off date"), so she hands pages over herself.
- She commits locally, not through the GitHub web editor: her 202 commits all have her as committer.
- 39 of her commits are "Merge branch 'main' of https://github.com/DEFRA/nrf-prototypes". These are `git pull` merges from a desktop client, made when Henry pushed first.
- Henry builds everything else with Claude: features, engine, tests, tooling and some copy.
- His trailers name Claude Opus 5.5 (271), Claude Fable 5.1 (89) and Claude Sonnet 5 (5).

### Cadence

- Since 7 September 2026: 615 commits on 63 days, about 10 a working day.
- Henry committed on 58 of those days (406 commits), Helen on 36 (163).
- Commit subjects are small and descriptive: "feat: LPA dashboard granted caption mentions reserved matters". Helen's are short: "Update accept levy", "Full stop removed".
- Conventional-commit prefixes in the last 3 months: `feat` 255, `fix` 57, `test` 16, `chore` 10, `content` 7, `docs` 3, `perf` 1, none 204 (mostly Helen's). That is 553 non-merge commits since 10 September.

## Straight to main, not pull requests

| Measure | Count |
|---|---|
| Commits on `main`'s first-parent line | 589 of 906 |
| Merge commits | 82 |
| Pull request merges | 37 |
| `git pull` merges of `main` into a local `main` | 40 |
| Pull requests ever raised | 43 (41 merged, 2 closed, 0 open; 4 merged without a merge commit) |
| Pull requests since the engine arrived | 4 (40, 41, 42, 43) |
| Issues ever raised | 0 |

- Era 1 used pull requests for everything; era 3 uses them for spikes only.
- `nrf:CLAUDE.md` says why: "The content designer pulls `main` and pushing it publishes the site, so work left on a branch is invisible to them."
- The two engine-era feature pull requests are the engine spike (PR 40) and the production map experiment (PR 41, `feat/map-hints-experiment`, merged 8 October 2026).
- The other two are developer security bumps (PR 42 merged, PR 43 closed).
- Remote branches left besides `main`: 7, mostly old spikes (`SPIKE-Investigate-New-Map-V15`, `feat/quote-7-1-rtu-1-1`, `test/derive-copy-from-content`).

### CI does not gate publishing

- `nrf:.github/workflows/test.yml` runs Playwright on every push and pull request. It uses Node 20, while `nrf:.nvmrc` asks for Node 22.
- `nrf:.github/workflows/publish.yml` runs on every push to `main`, separately. A red test never stops a deploy.
- Of the last 200 Test runs, 171 passed, 17 failed and 12 were cancelled. All of the last 199 Publish runs passed.
- Failures mostly follow Henry's own feature commits, not copy edits. Of the 17 failures in the last 200 runs (21 October to 10 December), about 12 are Henry's `feat`, `fix` or `content` commits.
- Copy edits do break tests sometimes. On 9 October 2026 Test failed 7 times: Henry's certificate feature went red, Helen's next 3 pushes stayed red until his test fix, then 3 of her copy commits in a row failed again that afternoon.
- Tests read copy from `content/`, but other assertions still broke.
- Totals from the Actions API: 963 runs, 56 failed.

### Every push is live

- Publish builds the image with CDP's build action and tags each build `0.N.0`. There are 509 such tags, `0.1.0` on 30 July 2025 to `0.509.0` on 10 December 2026.
- CDP then deploys it automatically to `dev` and `ext-test`. `DEFRA/cdp-app-deployments` has 451 commits to `environments/ext-test/public/nrf-prototypes.json` since 20 October 2025, all by `cdp-github-action[bot]`, with `0.505.0` to `0.509.0` deployed one after another.
- The hosted prototype is `https://nrf-prototypes.ext-test.cdp.defra.gov.uk` (hard-coded in `nrf:app/routes/tools.js` line 45).

## What changes most (last 3 months)

Commits touching each area since 10 September 2026 (one commit can touch several):

| Area | Commits |
|---|---|
| `content/nrf-request-to-use-1-1/` | 159 |
| `tests/` | 149 |
| `content/lpa-manage-1/` | 104 |
| `app/lib/journey-engine/` | 82 |
| `content/nrf-request-to-use-1/` | 74 |
| `content/assume-liability-1/` | 65 |
| `app/lib/lpa-manage-1/` (hooks) | 55 |
| `content/shared/` | 38 |
| `content/nrf-quote-7/` | 36 |
| `app/views/journey-engine/`, `app/views/tools/` | 27 each |
| `content/nrf-quote-7-1/` | 26 |

Subject themes over the same 554 non-merge commits: LPA 76, request to use 65, tooling (screen wall, export, variants, previews, Mural, frozen copies) 60, assume liability 47, quote 39, map 23.

What this says:

- Most commits are a single small change to one journey's copy or behaviour, usually after a crit or a research round.
- Tests move with the work: 149 commits touch `tests/`. Henry's agent updates the Playwright specs in the same commit as the feature.
- Tooling is a steady fifth of the work. The designer improves his own tools as he goes: compare side by side, error-state previews, date stamps on exports, Mural.
- New journeys start as content folders and grow hooks and custom templates only where the engine cannot express a screen (dashboards, tables, records, documents).

## How handoffs to developers work

There is no ticket and no Figma file in the loop. A page's handoff is one line in its journey's `journey.yaml`.

```yaml
- id: upload-redline
  handoff: 2026-09-17
```

### The moving parts

| Step | What happens | Where |
|---|---|---|
| Mark | A designer types the date, or picks "Mark ready for dev" or "Hand over again" in a screen wall card's menu (local only) | `nrf:app/lib/journey-engine/handoff-marks.js`, `POST /tools/journeys/<id>/pages/<page>/handoff/{mark,remove,undo}` |
| Track | The tools page and homepage card tag each page "Ready for dev" (turquoise) or "Changed since handoff" (yellow), by asking git whether the page's markdown changed after the commit that wrote the date | `nrf:app/lib/journey-engine/history.js` |
| Tag | On push to `main`, CI tags the commit `handoff/<journey>/<date>` for every new or changed date | `nrf:scripts/handoff-tags.js`, run by `nrf:.github/workflows/publish.yml` |
| Bake | The image has no `.git`, so CI writes the history to `app/data/content-history.json` and extracts each handoff commit's `content/` into `app/data/handoffs/<commit>` | `nrf:scripts/content-history.js`, `nrf:scripts/handoff-snapshots.js` |
| Freeze | `/handoffs/<journey>/latest/<page>` serves each page as last handed over, with Back and Continue staying in the frozen copy; `/handoffs/<journey>/<date>/<page>` pins one handoff | `nrf:app/routes/handoffs.js`, `nrf:app/lib/journey-engine/snapshots.js` |
| Diff | Developers compare handoffs with `git diff handoff/<journey>/<a> handoff/<journey>/<b> -- content/` | `nrf:content/README.md`, "Handing pages to development" |

Only the copy and flow are frozen. Templates and engine code are always today's.

Changes to a page's rules in `journey.yaml` (`next`, `guard`, `set`) do not turn its tag yellow; the README says to tell the developer.

### Numbers

| Measure | Count |
|---|---|
| Handoff tags | 44 |
| ...for request to use V1.1 | 28 |
| ...for quote V7.1 | 9 |
| ...for quote V7 | 5 |
| ...for request to use V1 | 1 |
| ...for assume liability V1 | 1 |
| `handoff:` lines in the current `journey.yaml` files | 69 |
| Commits since 10 September whose subject says hand off, handed over or ready for dev | about 55 (the count moves with the wording matched) |

The first tag is `handoff/nrf-quote-7/2026-09-17`, the day the feature landed (`nrf:83faa4c`, `nrf:fbc9127`).

Handoffs are frequent and per page. Request to use V1.1 was handed over on 28 different days between 6 October and 8 December 2026.

The LPA journey has no handoffs yet.

Handoff also feeds "the copy is the designer's": `nrf:.claude/hooks/guard-written-copy.sh` makes any Claude write to `content/shared/**/*.md` or `prompts/**/*.md` ask permission first, even in auto mode.

## How screenshots are produced

Three generations, all still in the repo.

| Generation | Dates | How | Output |
|---|---|---|---|
| 1. AI command plus script | Oct 2025 to Jul 2026 | `/screenshot-prototype` calls `nrf:scripts/screenshot-capture.js` (851 lines), which walks a hard-coded list of pages per journey (Puppeteer, then Playwright from June 2026) | PNGs committed under `nrf:screenshots/<journey>/` (3 folders: `lpa-approve-3`, `nrf-estimate-4`, `nrf-quote-6`, 63 PNGs, last refreshed 10 July 2026; still tracked, since the later ignore rule does not untrack them) |
| 2. Screen wall export | 8 Sep 2026 onwards | `nrf:app/lib/journey-engine/screenshots.js` drives headless Chromium over every page's `?preview=1&embed=1` URL, using sample answers from `journey.yaml` | A zip from `GET /tools/journeys/<id>/screens.zip`, or one page from `/tools/journeys/<id>/screens/<page>.jpg`; CLI `npm run screenshot:journey <id>` (`nrf:scripts/export-screens.js`) writes `screenshots/<journey>/`, now gitignored |
| 3. Mural board | 1 Dec 2026 onwards | `nrf:scripts/mural-flow.js` signs in to Mural (`nrf:app/routes/mural.js`) and draws each page's screenshot joined by arrows labelled with the answer that takes each route | A Mural board; `--screens a,b` swaps changed screens without redrawing |

The screen wall export, built up between September and December 2026, does the following:

- desktop (1000px) or mobile (375px) width
- one extra screen for each error message a page defines (`units--error-max.jpg`)
- each copy variant beside its page (`planning-type~b.jpg`)
- each preview variant (other states of the same screen)
- an "as handed over" export from the frozen copies
- an "Exported: 15 Oct 2026" stamp in the corner (`nrf:03906a0`)
- sections and numbering that follow the flow diagram, with shared sign-in groups in folders of their own
- a wait for map tiles and boundary maps before capturing (`nrf:eac63c8`)

The export is hidden on the hosted prototype when Playwright is not installed (`nrf:8497fc9`).

An older, unused `nrf:scripts/sync-to-figma.js` pushes text from one HTML page into one hard-coded Figma frame.

## Content-driven-prototype: how it was extracted

| Commit | Time (23 Oct 2026, UK time) | Author | What |
|---|---|---|---|
| `862d6b2` | 10:15 | cdp-gh-bot | CDP template "initial commit" |
| `cbd5a48` | 10:15 | GitHub Actions | "Applying template" |
| `5981854` | 11:02 | Henry | "feat: add content-driven journey engine, tools and examples" (155 files, +19,662 lines) |
| `fc353b0` | 11:06 | Henry | Lockfile fix for Prototype Kit 14's bundled dependencies |
| `9d3aba0` | 12:38 | Henry | `content/README.md` (567 lines) and `tests/README.md` |

How it was done, from `cdp-proto:PLAN.md` and `cdp-proto:ISSUES.md`:

- A six-phase port plan, five done by 23 October: core engine; tools and handoff; research aids and mock sign-in; tests and CI; docs and agent set-up. Phase 6 (maps, Defra ID pages, an npm package) is for later.
- It moved to Prototype Kit 14 (Express 5) and govuk-frontend 6.6. NRF is still on kit 13.20.7; Henry plans to upgrade over Christmas.
- NRF coupling was removed: the hard-coded repo URL, an import from `nrf-estimate-3/validators`, the Defra map plugin, the `defra-id` and `defra-account` layouts, and the hosted URL.
- The NRF journeys were replaced by three neutral examples: `apply-juggling-licence`, `renew-juggling-licence` and `review-juggling-applications`.
- It kept the One Login and Government Gateway mock pages, the `staff` layout, the participant details box, the written-copy hook and the handoff scripts.
- The prompt-era commands and the Cursor rules were left behind.
- `ISSUES.md` lists bugs found that also exist in NRF (checkboxes sample answers, list answers without commas, Node 20 in CI) and decisions still open (template repo now, npm package later).

### Drift since

- No commits since 23 October 2026.
- NRF's engine, views and tools have had 32 more commits since.
- 12 of the 13 engine files differ between the two (`diff -rq`); only `back-link.js` is identical. NRF's `app/lib/journey-engine/*.js` is 6,653 lines, the extracted copy 5,933.
- Features NRF has and the extract does not include `:::each`, the `signature` page type, `?_nojs`, Mural, feedback survey links, `ownRow` and the postcode check.
- Live scenarios (`?_scenario=`, `live: true`) are in both: `cdp-proto:app/lib/journey-engine/router.js`.
- This matches Henry's own words: the "fresh" version has not been touched for a while and lacks some fixes.

## Things worth copying, and things to avoid

| Practice | Evidence it works | Watch out for |
|---|---|---|
| Designer owns copy as plain markdown, one file per page | Helen made 141 copy-only commits with no developer | A designer still needs git on a desktop; 39 of Helen's commits are pull merges |
| Designer plus coding agent owns behaviour | 365 Claude-co-authored commits by Henry | One person is the single point of knowledge for 6,653 lines of engine |
| Push to `main` publishes | 509 builds, 451 ext-test deploys, no review queue | Tests do not gate publishing; failures land live. Most red runs follow the designer's own agent-built features |
| Per-page handoff date with frozen URLs and git tags | 44 tags, 69 handed-over pages | Rule changes are invisible to the "changed since" tag |
| Screens rendered from the running prototype | No committed screenshots since July 2026 | Needs Playwright locally; the hosted copy hides the export |
| Tests read copy from content | `nrf:tests/e2e/helpers/journey.js` `copyOf(id)`, enforced by `nrf:tests/e2e/test-conventions.spec.js` | Copy edits still turned Test red on several days |
| Agent guard rails as Claude hooks | `guard-written-copy.sh`, `guard-latest-version.sh` | `nrf:CLAUDE.md` is already partly stale: it says govuk-frontend 5.11 while `nrf:package.json` pins 6.6.0, and says screenshots use Puppeteer |
| Extract a generic copy | `cdp-proto:` pushed in one morning (template 10:15, last commit 12:38) | Copy-and-own drifts at once; no npm package yet |

## Added by the checker

- **Era 1 used Claude too.** 40 of Dan's 200 commits carry a `Co-Authored-By: Claude` trailer. Jonny Wyatt (2) and Engin Gem (3) have some as well.
- The change in era 3 is who drives the agent (a designer, not a developer), not whether one is used.
- **A person gates each push, not CI.** `nrf:CLAUDE.md` line 89 also says "Pushing `main` is outward-facing: ask before each push."
- **The copy guard covers shared copy only.** `nrf:.claude/hooks/guard-written-copy.sh` matches `content/shared/**/*.md` and `prompts/**/*.md`.
- Per-journey page copy is not guarded, and Henry's agent made 40 copy-only commits since 10 September.
- **Engine-era pull requests are records, not reviews.** Pull request 40 (the engine) was opened and merged 27 seconds apart, with no reviews or comments.
- **The extract already fixes one NRF bug.** `cdp-proto:.github/workflows/test.yml` reads the Node version from `.nvmrc`; `nrf:.github/workflows/test.yml` still pins Node 20.
- **Kit versions:** the extract is on Prototype Kit 14.0.1 (`cdp-proto:package.json`), NRF on 13.20.7 (`nrf:package.json`). Both pin govuk-frontend 6.6.0.
- **11 commits sit outside the three eras:** July and August 2025 (CDP template, the import, and pull request 1's data-analysis script).
- **Helen does touch code occasionally.** 4 of her commits since 10 September change engine files and 3 change other code (for example `nrf:8a58de1`, `nrf:6d24750`).
