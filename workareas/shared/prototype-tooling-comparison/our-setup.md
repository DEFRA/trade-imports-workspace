# Our prototyping setup, December 2026

What this is: an analysis of the two prototypes our designers and engineers use today, the two real frontends a design lands in, the route a design takes into them, and the workspace tooling around them.

It is written for comparison with the Nature Restoration Fund team's content-driven prototype (`DEFRA/content-driven-prototype` and `DEFRA/nrf-prototypes`).

It draws on four notes files, each checked against source:

- `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/ours-heroku.md`
- `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/ours-plants-prototype.md`
- `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/ours-real-app.md`
- `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/ours-tooling.md`

Path prefixes name the repo:

| Prefix | Repo | Read at |
|---|---|---|
| `GB-notification-service/` | `defra-design/GB-notification-service`, the old Heroku prototype | `4c889cf`, 9 December 2026 |
| `trade-imports-plants-prototype/` | `DEFRA/trade-imports-plants-prototype`, the engineering-aligned prototype | `origin/main` `96c3747`, 6 December 2026 |
| `trade-imports-plants-frontend/` | `DEFRA/trade-imports-plants-frontend`, the real plants service | `3ae5090`, 30 November 2026 (later commits change logging and dependencies only) |
| `trade-imports-animals-frontend/` | `DEFRA/trade-imports-animals-frontend`, the real live animals and germinal products service | `c66c0248` on `feat/EUDPA-854-design-release-2-1-germinal-products`, 10 December 2026. The germinal products set is not on `main` yet |
| `trade-imports-workspace/` | this workspace | working tree, 10 December 2026 |

## Summary

- **Designers use the Heroku prototype, not ours.**
  Three designers made 86 commits there since 1 October. One designer made 5 commits to the plants prototype, the last on 2 November (`trade-imports-workspace/.../notes/ours-tooling.md`, section 6).
- **The three designers work in three different ways.**
  One uses Claude Code on the web, one uses Cursor and Claude Code desktop, and one pushes straight to `main`. Two of them work on a branch and pull request per day (`trade-imports-workspace/.../notes/ours-heroku.md`, section 5).
- **Engineering already carries designs from Heroku into the real services.**
  It distils a pinned Heroku commit into a build-loop backlog, builds it in themes, then snags the build against the prototype (section 3b).
- **The Heroku prototype is fast to change and far from the real service.**
  One 16,925-line routes file and 9 copies of the journey. A Claude Code agent now does the "same change in every copy" work (`GB-notification-service/app/routes.js`).
- **The plants prototype is the real service's code on stubs.**
  It has the highest fidelity of anything we have. A designer cannot change it without Claude, because one page is about 9 files of JavaScript, Nunjucks and obligation data.
- **Our designer tooling is large and partly broken.**
  About 14,700 lines of workspace skill on about 59,200 lines of prototype-owned scripts, seeding and docs. The published demo page and service maps have not updated since 27 October.
- **Two of our features are genuinely good and still run in CI.**
  The service map is drawn from the real journey engine. The walkthrough videos are made from each release's examples with no test written per release.
- **The real plants frontend already holds the journey as data in places.**
  Page order, page identity, maturity and gate conditions are readable by a tool. The words are not markdown, and the flow has no "next" rules.
- **A content-driven version of the real service could be generated, but not compiled back.**
  How much generates cleanly depends on the journey: 6 of 13 flow pages for plants, 2 of 13 for germinal products. Only the words could flow back into the real app mechanically.
- **Germinal products is the hardest journey to generate.**
  It has 4 add-another lists, 2 date pickers, reveals under 2 questions and a commodity search (section 3a).

### At a glance

| | Heroku prototype | Plants prototype | Real plants frontend |
|---|---|---|---|
| What it is | GOV.UK Prototype Kit 13 app | Copy of the real frontend on stubs, plus a designer layer | The live service's frontend |
| Who changes it | 3 designers: one in Claude Code on the web, one in Cursor and Claude Code desktop, one pushing straight to `main` | Sam, agents in trials, 1 designer briefly | Engineers, through the build loop |
| How a page is made | A Nunjucks view plus routes in one big file | A feature folder of real code, in a copied design release | A feature folder of about 9 files and about 20 touched files |
| Where the words are | Inside each view | `copy.en.js` and `copy.cy.js` per page | `copy.en.js` and `copy.cy.js` per page |
| How the flow is decided | `if` statements and flag checks in `routes.js` | Obligation gates and one page order | Obligation gates and one page order |
| Hosting | Heroku, every push to `main` | CDP dev, test and ext-test, every push to `main` | CDP, through the normal release path |
| Checks before live | None | Pre-commit hook and CI, but `main` is unprotected | Full CI and review |
| Closeness to the real service | Far | Very close, on the day a release is made | It is the service |

## 1. The Heroku prototype

### What it is

- A GOV.UK Prototype Kit 13.20.7 app with govuk-frontend 6.3.0 and MoJ Frontend 9 (`GB-notification-service/package.json`).
- One Express router file, `GB-notification-service/app/routes.js`: 16,925 lines and 133 route registrations (13,001 in September).
- One stylesheet, `GB-notification-service/app/assets/sass/application.scss`: 10,441 lines. 202 of its 240 top-level selectors are bespoke `.app-*` classes.
- 451 view files under `GB-notification-service/app/views/`.
- No README, no CLAUDE.md and no agent instructions in the repo.
- Heroku deploys every push to `main`: 110 deployments from June to 9 December (GitHub deployments, environment `gb-notification-service`).

### How the versions work

The journey is copied under URL prefixes, one copy per design release, research round or experiment.

| Index name | URL | Views folder |
|---|---|---|
| Design release 2 | `/design-release-2.1` | `GB-notification-service/app/views/design-release-2.1/` (45 files) |
| Design release 1 (as designed) | `/` | `GB-notification-service/app/views/*.html` (35) |
| Design release 1 (as built) | `/design-release-1-built` | `GB-notification-service/app/views/design-release-1-built/` (34) |
| Round 2 (Live animals) | `/testing3` | `GB-notification-service/app/views/testing3/` (39) |
| Round 1 (Germinals) | `/testing4` | `GB-notification-service/app/views/testing4/` (39) |
| Round 1 (Live animals) | `/testing` | `GB-notification-service/app/views/testing/` (24) |
| Sign-in to dashboard | `/entry` | `GB-notification-service/app/views/entry/` (46) |
| Cross-journey dashboard | `/cross-journey` | `GB-notification-service/app/views/cross-journey/` (45) |
| Product introduction (not on the index) | `/intro/...` | `GB-notification-service/app/views/intro/` (42) |

- `GB-notification-service/app/lib/version-mount.js` (385 lines) copies every root route under the prefix, gives each version its own session data, and rewrites redirects and render paths.
- Behaviour differences are session flag checks threaded through `routes.js`. `isDesignRelease2SessionData` alone appears 40 times.
- The copies barely differ. Once the URL prefix is normalised, 29 to 43 of each copy's shared pages are identical to Design release 2.1. About 24,000 lines of views carry about 800 lines of difference.
- Hand-kept lists already disagree: `otherVersionBases` in each `GB-notification-service/app/lib/*-version.js` file, `JOURNEY_PATH_PREFIXES`, `getDesignReleaseBasePath`. `routes.js` still has 17 references to the deleted `testing2`.

### How designers work in it now

Each designer has their own tool and habit:

| Designer | Tool | Where changes go | Evidence |
|---|---|---|---|
| The third designer, most active since 17 November | Claude Code on the web, one long session. 25 of 31 commits co-authored by Claude | A dated branch a day and a pull request, self-merged within a minute | `trade-imports-workspace/.../notes/ours-heroku.md`, sections 1 and 5 |
| The original designer | Cursor and Claude Code desktop. One commit co-authored by Claude, one by Cursor | Straight to `main` until 3 November, then a branch with self-merged pull requests | same |
| A second designer | Not recorded in Heroku commits. Every one of their plants prototype commits was written through Claude Code | Straight to `main`, no pull requests | same; they are also the one designer on the plants prototype (`trade-imports-plants-prototype` commits `676329e`, `ce34385`) |

- 24 of 33 merged pull requests were merged within 60 seconds of opening. There is 1 review in 34 pull requests.
- `GB-notification-service/.claude/launch.json` only starts `npm run dev` on port 3000 for the editor's preview. Nothing runs at session start.
- The agent does the "same change in 5 versions" chore and lists the versions it touched in the commit body (for example `655a300`, `11a361b`, `a1bad20`).
- Commit messages are now good GDS-style release notes. In September they were "text" and "updates".
- `main` is not protected (`gh api repos/defra-design/GB-notification-service/branches/main`).

### Design-communication ideas our UCD team invented

| Idea | Where |
|---|---|
| An index page grouped by status (Latest design, Build, Testing, Experimental), with status tags and a "Last updated" date per version | `GB-notification-service/app/views/index.html` |
| "Design release 1 (as built)", with a "Differences from the design" note on each page | `GB-notification-service/app/views/design-release-1-built/_build-differences.html` |
| Two designs of one feature by query string or cookie (`?address-book-design=combined`) | `GB-notification-service/app/routes.js`, `getAddressBookDesign` |
| Demo start routes that load an example and open the page under test (`/design-release-2.1/transporter-redesign-start`) | `GB-notification-service/app/routes.js`, `loadDraftSnapshotIntoSession` |
| Numbered layouts of one page (`/entry/choose` to `/entry/choose-6`) | `GB-notification-service/app/views/entry/` |

The plants prototype has none of these.

### Engineering add-ons

| Add-on | What it does | State |
|---|---|---|
| `GB-notification-service/journey-demo/` | Playwright walk videos of Design release 1, plus commodity search, postcode and find-address checks | Red on 65 of 74 runs ever. Latest: 92 failed, 34 passed. 80 failures are one assertion. Nobody acts on it, because Heroku deploys regardless |
| `GB-notification-service/scripts/build-commodities/` | Checks the commodity list (48 live commodities, 856 species) against a baseline | Working |
| `GB-notification-service/scripts/build-postcode-addresses/` | Turns the Companies House register into a postcode-to-address lookup | Working. 3,468 committed JSON files, 122 MB |

Stray files: `GB-notification-service/dash_*.png` (screenshots committed by mistake, two byte-identical) and `GB-notification-service/app/views/intro/routes.js` (never loaded).

## 2. The plants prototype

### What it is

- A full copy of `trade-imports-plants-frontend`, running on stubs at port 3103 with no backend and stub sign-in (`trade-imports-plants-prototype/src/server/common/services/mode.js`, `trade-imports-plants-prototype/src/prototype-defaults.js`).
- It serves several **sets**, each mounted at `/<id>` under `trade-imports-plants-prototype/src/server/app/sets/`.

| Set | What it is | Files |
|---|---|---|
| `high-risk-plants` | The real journey, kept in step by the weekly sync | 294 |
| `plants-working` | A design release made by a designer on 13 October | 163 |
| `routing` | A designer's experiment in routing traders to the right service | 165 |
| `sample-journey` | A placeholder | 25 |

- A chooser at `/` lists every set with a tag and its examples (`trade-imports-plants-prototype/src/server/sets-index/controller.js`).
- The designer suite is merged to `main` (pull request 15, 28 September). The workspace handover still calls it an unpushed branch (`trade-imports-workspace/workareas/shared/designer-prototyping/README.md`).

### How it stays in step with the real service

- A weekly sync merges the real frontend in every Monday (`trade-imports-plants-prototype/.github/workflows/sync-upstream.yml`, `trade-imports-plants-prototype/scripts/sync-upstream/sync.js`).
- `trade-imports-plants-prototype/overrides.json` decides each file's fate: 14 `deleted` globs, 44 `ours` globs, 26 `patched` files.
- A design release copies the journey but not the shared platform under it. So a sync can break a release without the designer doing anything.
- It did. Pull request 35 needed 27 red tests fixed and both releases ported: 568 files in all, about 114 of them the port.
- A squash merge of that pull request then caused 66 conflicts on the next sync (pull request 36, closed). Squash merging is now off.
- The sync opened no pull request for 7 weeks (5 October to 23 November), so about 95 upstream commits arrived at once.
- Today `main` is 52 upstream commits behind. Pull request 42 is a draft with red sync checks, and its CI waits for approval.

### Anatomy of one page in a release

Using `origin` in `plants-working`, under `trade-imports-plants-prototype/src/server/app/sets/plants-working/journeys/linear/`:

| File | Holds | Lines |
|---|---|---|
| `features/origin/page.js` | Page id and slug | 1 |
| `features/origin/controller.js` | GET and POST, validation, save, next page, back link | 193 |
| `features/origin/template.njk` | Nunjucks with GOV.UK macros | 34 |
| `features/origin/copy/copy.en.js`, `copy.cy.js` | Every word, English and Welsh | 37, 36 |
| `features/origin/evaluation.js` | Binds the field to an obligation | 9 |
| `../../obligations/sections/origin.js` | The obligation: a UUID, a name, a status | 14 |
| `flow/flow.js` | Page order | 66 |

The real recipe for adding a page is 526 lines in 10 steps (`trade-imports-plants-prototype/src/server/app/sets/high-risk-plants/docs/add-a-page.md`).

### The designer commands

All 17 are `npm run designer:*` scripts in `trade-imports-plants-prototype/package.json`. Claude runs them; the designer never types them.

| Command | What it does |
|---|---|
| `designer:preflight` | Checks Node, packages, browser, port, git identity, upstream remote |
| `designer:where` | Says whose file a path is: yours, the real service's, frozen |
| `new:set` | Makes a design release by copying the journey and renewing every obligation id |
| `designer:release` | List, drift, orders, changes, freeze, carry, retire, remount |
| `designer:words` | Finds every home of a phrase, or lists a page's words |
| `designer:examples` | Lists, checks and opens example data |
| `designer:check` | Quick, full or walk checks, as a plain pass or fail table |
| `designer:show` | A local gallery: before and after, errors, phone width, Figma beside it, axe results |
| `designer:save` | Commits through the hooks, refusing `--no-verify` |
| `designer:fresh` | Runs the dev server from the examples each restart |
| `designer:research` | Research mode on or off as one revertable commit, plus a participant sheet |
| `designer:kit` | Copies one page from the Heroku prototype for porting |
| `designer:handoff` | Writes a Jira-ready brief, a `tim jira create` manifest and an `upstream.patch` |
| `designer:service` | Scaffolds a prototype-owned stub service |
| `designer:mandate` | Records the designer's words as permission for a non-GOV.UK pattern |
| `designer:walkthrough` | Walks every example at human pace, with a video and a picture per page |
| `designer:service-map` | Draws how a set's pages connect, from the real engine |

Code is under `trade-imports-plants-prototype/scripts/designer/` (193 files, 36,905 lines including 81 test files).

### Deployment and sharing

- Every push to `main` deploys to CDP dev, test and ext-test: one instance each, in-memory data that resets on every deploy (`DEFRA/cdp-app-deployments`, `environments/{dev,test,ext-test}/public/trade-imports-plants-prototype.json`). Dev has had 31 deployments since 28 September.
- `trade-imports-plants-prototype/PROTOTYPE.md` still says "It is not deployed yet".
- CI publishes a stakeholder demo page, the Playwright report and per-release service maps to GitHub Pages (`trade-imports-plants-prototype/.github/workflows/check-pull-request.yml`). That publishing is broken; see section 4.
- No branch previews. Only `main` deploys.

### What real use it has had

| Who | What | Evidence |
|---|---|---|
| One designer | Started `plants-working` and `routing` | `trade-imports-plants-prototype` commits `676329e`, `6fc81c4` |
| Same | A filter page and a dashboard rebuilt from a Figma frame, under two recorded mandates | `ce34385`, `trade-imports-plants-prototype/src/server/app/sets/plants-working/mandates.md` |
| Same | Asked for pushes to skip the videos, and for the deployed address to stay private | Pull request 26, open since 28 October, with its workspace twin `DEFRA/trade-imports-workspace` pull request 181. Its "Design release canary" check is red |
| Agents | 8 trials in 3 rounds, 4 refinement trials, 4 workspace trials | `trade-imports-workspace/workareas/shared/designer-prototyping/` |

- Every designer commit was written through Claude Code.
- The same designer ran user research on the Heroku prototype on 9 November, not on this one.
- Nobody has run a real hand-off, a real research session, or the first-hour guide on a clean machine.

## 3. The real plants frontend

### How a page is defined

- A page is a feature folder of about 9 files (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/features/commodity-type/`).

| File | Does | Lines |
|---|---|---|
| `page.js` | Identity: id, slug, maturity | 5 |
| `controller.js` | Prefill, validate with Joi, commit, redirect | 150 |
| `template.njk` | GOV.UK macros, no words of its own | 40 |
| `evaluation.js` | Binds the field to the obligation | 10 |
| `copy/copy.en.js`, `copy.cy.js` | Every string, English and Welsh | 40, 30 |
| Tests | Copy test, controller tests, a Playwright and axe spec | — |

- A new question page touches about 20 files. Three boot guards stop the server unless the obligation, page and binding land together (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/docs/add-a-page.md`, `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/docs/README.md`).

### Where the words live

- In JavaScript copy modules beside each page, not in templates and not in markdown.
- English copy is about 9% of feature source (751 of 8,448 lines). With Welsh, about 18%.
- `trade-imports-plants-frontend/src/server/app/copy-convention.test.js` and `copy-parity.test.js` enforce that both languages exist with the same shape.
- All Welsh is a machine draft, and no language toggle is wired (`trade-imports-plants-frontend/src/server/app/shared/copy.js`).

### How the flow works

- There are no "next page" rules. The journey is one page order in five sections (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/flow/flow.js`).
- Save and continue goes to the next page in that order that sits in a hub task row and applies (`trade-imports-plants-frontend/src/server/app/flow/navigation.js`, `trade-imports-plants-frontend/src/server/app/flow/gates.js`).
- A page applies when something it collects is owed. "Potatoes skip arrival status" is the arrival status obligation being out of scope for potatoes (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/obligations/sections/arrival.js`).
- Gate helpers carry `.metadata`, so a tool can read the condition as data (`trade-imports-plants-frontend/src/server/app/model/obligations/helpers/equals-gate.js`).
- Back links come from a `trail` query parameter, not from rules (`trade-imports-plants-frontend/src/server/app/shared/trail.js`).

### Other parts that matter for prototyping

| Part | What it is | Where |
|---|---|---|
| Page maturity | Each `page.js` carries exploring, detailing, agreed or ready for live, shown in the phase banner. Every plants page is exploring; animals has 11 agreed pages | `trade-imports-plants-frontend/src/server/app/page-maturity/` |
| Check your answers | Built card by card. Only Change links and unfinished status are derived. View model 327 lines; whole feature 1,265 lines of non-test source (1,158 JavaScript in 14 files, 107 template), at `3ae5090` | `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/features/check-answers/` (view model: `view-model/index.js`) |
| Journey spec | 283 KB of pages, widgets, labels, hints and errors. No code or test reads it, and its 8 sections differ from the 5 in `flow.js` | `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/spec/journey-spec.json` |
| Behaviour specs | 28 plants specs with scenarios linked to tests. Behaviour, not content | `trade-imports-workspace/openspec/specs/plants/` |
| Flow analysis | Simulate a page order from answers; prove every obligation is reachable | `trade-imports-plants-frontend/src/server/app/analysis/` |
| Stub mode | Runs the app with every service stubbed. Refused when `NODE_ENV=production`, because it hands a session to any caller | `trade-imports-plants-frontend/src/server/common/services/mode.js` |
| Stub data | Address book, countries, origin countries, ports of entry, stored notifications and sessions, read on `origin/main` on 10 December 2026. The animals frontend adds transporters, document types and uploads, certification purposes, import reason purpose and transport reference. Commodities are per set; plants holds values only, with labels in copy. Neither frontend has a postcode lookup | `trade-imports-plants-frontend/src/server/app/services/` (`*/stub*`, `_capture/fixtures/`); `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/services/commodities/index.js`; the same folders in `trade-imports-animals-frontend` |
| Dashboard list | Lists the journeys in the browser's `highRiskPlantsKnownJourneys` cookie, not by organisation. The fresh-from-main spike found a new browser in the same organisation sees an empty dashboard, and another organisation can open a notification by URL in stub mode | `listKnownJourneys` in `trade-imports-plants-frontend/src/server/app/engine/journey.js`; `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/fresh-from-main/spike.md`, check 4 |

Stale docs: `trade-imports-plants-frontend/src/server/app/docs/README.md` still says the set is empty, and `.../high-risk-plants/docs/README.md` says `FLOW_ONLY_KEYS` is empty when `flow.js` holds `declaration`.

### How close it is to the content-driven model

| Their idea | Our real app | Match |
|---|---|---|
| `pages/<id>.md` with front matter and a markdown body | Feature folder: copy module, template, controller | Words close; layout no |
| Page `type` (radios, text and so on) | No page type; `journey-spec.json` names a pattern | Partial |
| `options` with label and value | Values from a service, labels in copy keyed by value | Close |
| `errors` map | `copy.errors.<field>`, used by Joi | Close |
| `next` rules with conditions | One page order plus obligation gates | Different model, same effect for simple branches |
| `back` rules | The trail | Different |
| Check your answers rows in YAML | Hand-built cards | Partial |
| `handoff: <date>` | `maturity` in `page.js` plus openspec signed-off dates | Same purpose, different mechanism |
| Copy variants (`~b` files) | None | No |
| Hooks | Controllers | Code either way |

What a generator could do:

- **Generate a content-driven copy of today's service.** For plants, 6 of the 13 flow pages come out cleanly (commodity type, origin, arrival status, identification numbers, declaration, confirmation). Arrival details needs work. Six need custom pages or hooks: commodities list and details, three address pickers, check your answers. Germinal products does much worse: see section 3a.
- **Not compile it back.** A "next" rule says where to go. Our model needs what is owed and when, so flow cannot be turned into obligation gates mechanically. Only the words can move back safely.

How much generates cleanly, per journey:

| Journey | Flow pages | Cleanly | With work | Custom pages or hooks | Source |
|---|---|---|---|---|---|
| High-risk plants | 13 | 6 | 1 | 6 | `trade-imports-workspace/.../notes/ours-real-app.md`, "Generating a content-driven journey" |
| Germinal products | 13, plus the dashboard | 2 | 3, once date and reveal page types exist | 8 | Section 3a |
| Live animals | Not measured | — | — | — | — |

## 3a. Germinal products in the real animals frontend

### What it is

- A set in `trade-imports-animals-frontend/src/server/app/sets/germinal-products/`, a sibling of `live-animals` on the same journey platform.
- It is being built now, on `feat/EUDPA-854-design-release-2-1-germinal-products`. Animals frontend `main` (`b4281477`, 9 December) has only `live-animals`.
- It is the germinal products theme of Design release 2.1: 11 rows done, 6 to do, 1 blocked, 1 deferred (`trade-imports-workspace/workareas/shared/design-release-2-1/themes/germinal-products/backlog.json`).

Paths below are under `trade-imports-animals-frontend/src/server/app/sets/germinal-products/journeys/linear/`.

### Its shape

| Measure | Germinal products | Where |
|---|---|---|
| Page definitions | 22 `page.js` entries, 20 with a slug | `features/*/page.js` |
| Pages in the flow order | 14 in 7 sections, the dashboard first | `flow/flow.js` |
| Hub task rows | 10. Identification and transit countries are conditional | `flow/task-rows.js` |
| Add-another lists | 4: commodity lines, transit countries, transporters, documents | `features/commodities/`, `features/transport/transit-countries/`, `features/transport/transporters/`, `features/documents/` |
| Dates | 2 MoJ date pickers, no `govukDateInput`: arrival date and document date | `features/transport/port-of-entry/port-of-entry.njk`, `features/documents/template.njk` |
| Reveals | Region code under origin's "yes". Port of exit and destination country under the import reasons | `features/origin/template.njk`, `features/import-reason/template.njk` |
| Search and type-ahead | A commodity search page. Accessible autocomplete in 7 templates | `features/commodities/search/`; `accessible-autocomplete` in origin, import reason, port of entry, transit countries, both transporter details pages and party edit |
| Maturity | Every page `detailing`, except the dashboard (`exploring`) | `features/*/page.js` |

### How many pages would export cleanly

Counted by reading each flow page's template against their page types (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/their-setup.md`, "What a page can be"), as the plants count was. Not run through a generator.

| Result | Count | Pages |
|---|---|---|
| Cleanly | 2 | Declaration, confirmation |
| With the date and reveal page types (plan increment 11, "Date, reveal and task list page types") | 3 | Origin (reveal), import reason (reveals), port of entry (date) |
| Custom pages or hooks | 8 | Commodity search, consignment details, identification, transit countries, transporters, documents, addresses, check your answers |
| Off the question flow, custom | 2 | Dashboard, hub |

- 2 of 13 is much lower than plants' 6 of 13, because germinal products is mostly lists, pickers and per-species tables.
- An export of germinal products is mostly `type: custom` pages until the add-another page type lands (plan increment 12, "Add-another page type").
- The plan no longer exports whole journeys. It runs the real journey underneath the light tool and copies only the pages a designer takes (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plan.md`, increments 14 and 15). These counts now say which germinal pages become markdown, and which custom pages, when a designer takes them.
- Germinal products has no journey smoke and no `flow/fixtures/happy-path.json` on its branch; live animals has `happy-path.json`. The plan asks engineering for both (plan increment 9).

## 3b. How a design reaches the real service today

Engineering, not the designers, carries a design from the Heroku prototype into the real services.

Design release 2.1 is the worked example. Paths below are under `trade-imports-workspace/workareas/shared/design-release-2-1/`.

| Step | What happens | Where |
|---|---|---|
| 1. Pin | The Heroku prototype is read at one commit, Design release 2.1 only. Today that is `c2078fb` (26 November 2026). It was `04a073b` (5 October) when the address book snags were written | `sources.json`, source `prototype:dr2-1-source` |
| 2. Trace | Playwright specs walk the prototype's journeys and save 157 traces: verbatim copy, components, reveals and error states | `prototype-specs/` (`collect-traces.js`, `COVERAGE.md`); `sources/traces-prototype/`, source `trace:prototype-dr2-1` |
| 3. Distil | The requirements-pipeline skill's DISTIL reads the prototype, its traces, rulings and the real repos. It writes one backlog with provenance on every row | `backlog.json` (`generatedFrom`), `report.md` |
| 4. Themes | The backlog splits into themes that build on their own branches. 14 closed on 30 November. Germinal products, prototype catch-up, and type question and templates are open | `backlog.json` (`splitOff`), `themes/` |
| 5. Build | The increment build loop builds each theme's rows | `themes/germinal-products/backlog.json` |
| 6. Snag | Designers compare the build with the prototype. Engineering checks each difference against the code and named prototype commits, and records the answer | `address-book-snagging.md`; `snagging/assessment.md` (38 differences listed on 19 October) |
| 7. Catch up | Later prototype changes to merged themes go to one theme | `themes/prototype-catch-up/backlog.json` (66 rows) |

What this means:

- A handoff route exists and is used, but engineering runs it. Designers set no per-page handoff date; engineering picks the commit.
- Its unit is a whole design release, not a page.
- It already gives developers a story per row and reuses the prototype's words, through DISTIL's provenance.
- A light tool's handoff tags and frozen URLs could feed it as a named DISTIL source, in place of the pinned commit.

## 4. Our workspace prototype tooling

### What it is

| Layer | Where | Size |
|---|---|---|
| A front-door skill that only routes | `trade-imports-workspace/.claude/skills/prototype/SKILL.md`, `references/ROUTING.md` | About 14,700 lines with its 19 references |
| 4 multi-agent workflows: crit notes, wording sweep, port a Kit page, prepare a hand-off | `trade-imports-workspace/.claude/skills/prototype/workflow/` | 2,944 lines |
| `tim prototype setup`: designer marker, upstream remote, install, Jira check | `trade-imports-workspace/tim/src/commands/prototype/setup.js` | Small, unit-tested |
| Prototype-owned scripts, seeding, stubs and docs | `trade-imports-plants-prototype/scripts/`, `src/server/prototype-*`, `docs/designers/` | About 59,200 lines, 334 files |

The premise: the prototype runs on its own; Claude, opened at the workspace root, reads the real frontend, `openspec/` and `docs/best-practices/` while it builds, so a designer's change comes out in house style.

### The two features worth keeping

**The service map** (`trade-imports-plants-prototype/scripts/reports/service-map/`, about 3,100 lines):

- Installs a set in-process through the real composition seams, with no server.
- Lists every answer state from the obligation gates, and asks the real navigation where each state goes.
- Names pages and options from the copy modules, and picks a picture per page from the walkthrough.
- Lays out its own SVG on a fixed grid. Output is byte-identical between runs (`.../service-map/graph.test.js`).
- A new design release maps with no code change (`trade-imports-workspace/workareas/shared/designer-prototyping/service-map/proof.md`).
- Limit: it depends on our journey engine. It cannot map a plain Prototype Kit `routes.js`.

**The walkthrough videos and demo page** (`trade-imports-plants-prototype/scripts/designer/walkthrough/`, `trade-imports-plants-prototype/scripts/reports/demo/`):

- One story per labelled example in every set, generated at run time. No test is written per release (`trade-imports-plants-prototype/fit/walkthroughs/walkthroughs.walkthrough.spec.js`).
- Human pacing: a reading pause per page, a visible cursor, typing at 70 ms a key (`.../walkthrough/pace.js`).
- The examples choose what leads the demo page: `featured`, `headline` and `story` (`trade-imports-plants-prototype/src/server/prototype-seed/scenarios/high-risk-plants.js`).
- CI walked 22 of 22 stories in 13.9 minutes on 7 December.

### What is broken

- Every publish to the GitHub Pages root since 28 October has failed with HTTP 500 on `git push`. The step is `continue-on-error: true`, so the job stays green (`trade-imports-plants-prototype/.github/workflows/check-pull-request.yml`).
- The nightly prune then resets `gh-pages` to the old content (`trade-imports-plants-prototype/.github/workflows/prune-reports.yml`).
- The live demo page says "Updated 27 October 2026". `plants-working` and `routing` have never appeared on it. GitHub reports Pages as `errored`.
- Likely cause, not measured: the first run to walk both design releases pushed 2,115 files of video and pictures in one commit.
- The prototype's own `.claude/settings.json` calls deleted Sonar hooks, and the edit guard is not wired (`trade-imports-plants-prototype/README.md`, "Two things are still pending").

### What has never run for real

| Feature | Evidence |
|---|---|
| Hand-off to the real team | `trade-imports-plants-prototype/handoffs/` holds only its README; no plants-frontend pull request came from it |
| Crit notes workflow | No real run in any workarea log |
| Research session with participants | Agent trial T5 only |
| Port a Kit page | Agent trial T4 only, followed by hand |
| First hour on a clean machine | Still an open decision in `trade-imports-workspace/workareas/shared/designer-prototyping/README.md` |

`tim capture` is not part of the designer tooling, and no workarea has a `capture.json` today.

The designer tooling is not the only route to engineers, though. Engineering's own route traces the Heroku prototype with a workarea's Playwright specs and distils it into a build-loop backlog (section 3b).

### What it costs a designer

Once:

1. GitHub write access and a git identity.
2. The whole workspace cloned, with the prototype under `repos/`.
3. Node 26, Claude Code, `npm --prefix tim link`, then `tim prototype setup`.
4. A Playwright browser for pictures and videos.

Every change:

- Open Claude Code at the workspace root, never in the prototype folder.
- The agent loads the skill, the routing file and one or more references of 150 to 830 lines each.
- Saving runs format, lint and about 3,500 to 4,500 unit tests.
- A demo link takes about 28 minutes of CI, and is not published anyway.

## 5. Good at, and where it hurts

### For designers

| | Good at | Where it hurts |
|---|---|---|
| Heroku prototype | Anything can be tried in a day. Every push is live in minutes on a stable URL. One index tells visitors what to open. Versions freeze by copying. Side-by-side designs by URL. Realistic commodity and address data | Only an agent can find its way round 16,925 lines of routes. Copies drift unless the agent remembers each one. Confusing names (`/testing4` is "Round 1"). Nothing checks before live. Its videos cover Design release 1 only, and its tests are red |
| Plants prototype | Real GOV.UK components and real validation: "the next page is already there". Examples made by replaying real pages, with stable links. Videos and a service map with no extra work. A plain pass or fail check | Cannot be changed without Claude. Each release is a 163-file copy that drifts. The weekly sync can break a release. Heavy ceremony for anything outside GOV.UK (mandates, patterns, design gaps). Long set-up. The demo page people are sent is six weeks stale |
| Real plants frontend | It is the truth: maturity banner and signed-off specs say what is agreed | Not a design tool. Words are in JavaScript. A page touches about 20 files |
| Workspace tooling | The designer only says what they want. Routing worked in every agent trial | Every request loads long instructions. Workflows need the Workflow tool. Never proven by a real designer |

### For engineering

| | Good at | Where it hurts |
|---|---|---|
| Heroku prototype | Shows the design intent. "As built" notes show where the build drifted | Bespoke `.app-*` styles and custom JavaScript: everything is rebuilt. No link from a page to a requirement. Commodity and postcode data builds sit in a design repo (122 MB) |
| Plants prototype | A hand-off can be a patch that applies to the real repo. Prototype-owned stub services follow the real shape | A large maintained surface: about 59,200 lines Sam owns. Every sync needs a person, sometimes an engineer-sized port. Docs are stale in several places |
| Real plants frontend | Gate metadata, page identity and flow analysis are machine-readable. Copy tests guard both languages | Three descriptions of one journey: code, an unread `journey-spec.json`, and openspec |
| Workspace tooling | The service map and videos come from the engine, so they cannot drift from it | Silent failures: publishing is green while broken. Agents cannot watch the videos |

## 6. How close each is to the real service

| | Components | Validation | Flow logic | Words | Data | How it drifts |
|---|---|---|---|---|---|---|
| Heroku prototype | GOV.UK plus much bespoke CSS and JavaScript | Hand-written per page | Hand-written `if` statements | Own copy, often ahead of the service | Hand-written modules plus real commodity and postcode data | Never reconciled. "As built" notes are written by hand |
| Plants prototype, real journey set | Identical | Identical | Identical | Identical | Replayed through real pages on stubs | Kept in step weekly, when the sync is merged (52 commits behind today) |
| Plants prototype, a design release | Identical on the day it is made | Identical on the day it is made | Identical on the day it is made | The designer's | Replayed | Drifts from the day it is made. `designer:release drift` measures how far |
| Real plants frontend | — | — | — | — | — | — |

## 7. What this means for the comparison

Facts, not recommendations:

- Our designers have chosen an AI agent as their main way of changing a prototype, unprompted. They use different tools: Claude Code on the web, Claude Code desktop and Cursor. Whatever we build next must work with all three, and Claude Code hooks bind only the first two.
- Two of three designers chose a branch and pull request per day without being asked. One still pushes straight to `main`.
- A design already reaches engineers, through DISTIL of a pinned Heroku commit. A new tool's handoff should feed that route, not replace it.
- Designers want speed and a live URL more than fidelity. The Heroku prototype wins on both today.
- Our best ideas are generated outputs: maps and videos from the engine, examples by replaying real pages. Their best ideas are about authoring: words in markdown, flow in YAML, checked at load time.
- The Heroku team's own inventions (status index, "as built" notes, URL switches, demo start routes) are communication features neither we nor the plants prototype have.
- The real app is closest to their model on words and page order, and furthest on flow. A generated content-driven copy of the real service is realistic; a round trip is not.
- The real app can run underneath a Prototype Kit. The fresh-from-main spike ran the published plants image in stub mode behind Kit 14, with no change to the image. The real FIT journey smoke passed 9 of 9 through it, and taken Kit pages wrote their answers through to the real check answers page (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/fresh-from-main/spike.md`).
