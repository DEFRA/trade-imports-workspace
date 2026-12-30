# Options: start a fresh prototype from the real service's main, and reflect engineering reality back

What this is: the options paper for one question in the prototype tooling study.
How does a designer start a new prototype from today's real journey, at full fidelity, and keep it honest as engineering moves on?

Written 10 December 2026, revised the same day after review. Five options were probed in the scratchpad, and each was judged by a UCD lead and an engineering lead. The recommended combination has not been judged (see "Before plan.md changes").

**Note, 10 December 2026, later:** both judges have since scored the combination 6.5 of 10 (`judgements/combination-ucd.md`, `judgements/combination-engineering.md`), and `../plan.md` adopted it. Their support was conditional, and those conditions now gate the base through the plan's second spike run. Lines below that say the combination has no score are from before that.

Path prefixes name the repo: `trade-imports-workspace/`, `trade-imports-plants-frontend/`, `trade-imports-animals-frontend/`, `trade-imports-plants-prototype/`, `content-driven-prototype/` (NRF's fresh repo), `GB-notification-service/` (Heroku).

## Recommendation

**Run the real journey underneath the light tool, and copy only the pages a designer takes.**

Every figure for this below is "if the spike passes". No live proxy has run yet.

A combination of three options, each doing the part it proved best at:

| Part | Taken from | What it does |
|---|---|---|
| **The base: the real journey, live** | Proxy overlay | The light tool sits in front of the real frontend in stub mode, pinned to a main commit. |
| | | Every page the designer has not taken is the real page. |
| | | A fresh prototype is an empty overlay plus a pin. |
| **Taking a page: a Kit page that writes through** | Shared definitions, proxy overlay's write-through | A taken page becomes a light-tool page, with words and options from the real copy and fixtures. |
| | | Its answers are posted on to the real URL under their real field names, so the real journey after it still works. |
| | | It records the commit and a hash of what it came from. |
| **Reality back: pin bump, merge, changed-since list, ledger** | Proxy overlay's ledger, shared definitions' key merge, trace crawl's page-model diff, static export's prototype-only list | Untouched pages catch up with a restart on a newer pin. |
| | | Taken pages get a key-by-key merge of words, a "changed since you took it" list, and a prompt when engineering built them differently. |
| | | The proxy records what the real service refused, on taken pages too. |

Why a combination beats any single option:

- **Only running the real code gives full fidelity.** The three copy-based options hit the same ceiling: 13 to 15 of 44 screens come across as editable pages, and 27 come across frozen.
- **The pages designers change most are all in the frozen group.** Running the real code keeps them real.
- **The proxy's own editing model fails designers.** Patching by CSS selector and ejecting a 300 to 600 line HTML dump are not Prototype Kit work.
- **Taking a page into a Kit page fixes that.** The shared-definitions probe showed the export it needs is cheap.

Germinal products, against plants prototype lite:

- Both can pin the open germinal products branch until it merges. Timing is not the difference.
- The difference is cost. Lite needs a second copy-of-frontend prototype for animals (Large, high risk).
- The proxy needs only the animals frontend's image or checkout, and nothing per frontend beyond a contract test.

### Before plan.md changes

- **The recommendation goes ahead of the judges.** Plants prototype lite scored highest for UCD (6 against the proxy's 5), and the combination has no score.
- Both judges score the combination before any row below goes into `plan.md` or `backlog.json`.
- The spike can still run first. It changes nothing in the plan.
- **Since then (10 December 2026):** both judges scored the combination 6.5 of 10, on conditions, and `../plan.md` adopted it before those conditions ran. They now gate the base through the plan's increment 10.

### Decisions that change scope

| Decision | What it changes | What is lost |
|---|---|---|
| **The plan's "as-built import" becomes a live base, not an export** | Fresh from main is a pin and a restart, for all 44 screens. | Designers need the real frontend running beside the light tool. |
| | Real validation, Back links, obligation branching, Welsh, uploads and stub data come with it. | Two processes, as in the plants prototype. Its low uptake is blamed on that. |
| **A taken page writes its answers through to the real app** | The real journey after a taken page keeps working, and real validation still runs on its answers. | Answers the real form has no field for. They stay in the Kit session and the ledger lists them as "not built yet". |
| | Without it, a taken required question loops: the real app sends the user back to that page, which the overlay serves again. | |
| **Taken pages are Kit pages** | Designers edit only GOV.UK macros, markdown and hooks, as the plan intends. | Rules the copy does not name and the real app does not check on submit, such as controller-filtered options. |
| **Live-data pages are not takeable at first** | Check answers, the task list hub, the dashboard and the pickers stay real until a data source is proved (see "Taking a live-data page"). | Redesigning those 19 screens in the light tool, until then. They are the most changed. |
| **No full-journey export** | Only taken pages are written. | An offline prototype with no real app behind it. A designer who wants one starts a plain light-tool journey, as at NRF. |
| **The ledger says "not built yet" and "refused by the real service" separately** | It never calls a design impossible just because it is new. | A one-word verdict. "Impossible" is kept for a real refusal or a real guard sending the user back. |
| **Research rounds pin a commit** | A round runs on one real image tag. Untouched pages do not change mid-round. | Fresh from main during a round. The pin moves between rounds. |
| **A spike comes first, and is cheap to stop** | We learn whether the base, taking a page and a pin bump work before any bridge work. | Nothing if it fails: the plan's increment 9 stands as written. |
| **Germinal products pins its branch until the germinal products pull request merges** | Designers can start germinal prototypes now. | "From main" means "from the open pull request's branch" for germinal, until it merges. |

What we keep and drop from each option:

| Option | Kept | Dropped |
|---|---|---|
| Static export | The prototype-only list. | The full-journey exporter. |
| | The rule to leave volatile comments out of generated files. | The vendor branch of exports, and the ported real chrome. |
| Trace crawl | The page-model diff, as a "changed since you took it" list. | The HTML-to-NRF classifier. |
| | The prototype-against-real walk check. | Frozen HTML pages. |
| Proxy overlay | The base, write-through, the ledger, walkthroughs through the proxy. | Patch by selector and HTML eject as designer tools. |
| | | Patch stays only for agent-written words-only tweaks, if at all. |
| Shared definitions | The words, fields and options export. Per-page base commit and hash. | Recorded view models, and the production view recorder. |
| | The key-by-key merge. Obligation checks worded "needs engineering". | The generated full journey. |
| Plants prototype lite | Its finding that real pages are set-agnostic. | Sparse releases inside the plants prototype. |
| | Per-page three-way merge for taken templates. | The animals twin. |

## The problem in plain words

- The plants prototype's best feature: a designer starts a design release from today's real journey. They get the whole journey, exactly as built, and change only the pages they care about.
- Getting the real **stub data** into the light tool is easy. It is JSON under each frontend's `services/` folder.
- Getting the real **pages and flow** is not. A real page is a feature folder of code: a controller that builds the page's data, a Nunjucks template, copy modules and validation.
- Flow is JS, and branching lives in obligation gates (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/fresh-from-main/ground/real-app-shape.md`).
- The second half: a prototype can do something the real service cannot, and engineering keeps changing the real service. Both must reach a prototype, including one already in progress.

Today nothing does this well:

- The plants prototype copies 161 files per release, about 85% byte-identical to the real set (`fresh-from-main/ground/plants-release.md`).
- The 27 November sync had to change 87 release files, and only 3 had designer changes. No designer has ever caught up a release.
- Heroku's "as built" copy is one hand-made commit with a hand-written list of 41 differences. Nothing tells anyone when it drifts (`fresh-from-main/ground/heroku-as-built.md`).
- NRF copies a journey folder by hand for each version. Nothing comes back from production except a map component (`fresh-from-main/ground/nrf-versioning.md`).
- Main moves fast. In 3 months, 15 merges changed plants templates or copy, and 62 changed live animals.
- Germinal products forks live animals, so expect the faster rate.

## Comparison

Screen counts are out of 44: plants 20, germinal products 24.
"Editable" means a designer can change it in the light tool without touching real-app code.

### Getting started

| Option | A fresh prototype is | Real on day one | Editable when taken | Designer edits in |
|---|---|---|---|---|
| Static export | One command's lossy copy | 13 to 15 markdown; 27 frozen | 13 to 15; the rest as ported real Nunjucks with a guessed view model | Markdown; raw real Nunjucks |
| Trace crawl | A crawl's lossy copy | 13 markdown; 27 frozen HTML; 2 not reached | 13 | Markdown; HTML dumps |
| Proxy overlay | An empty overlay pinned to main | 44 of 44 live, if the spike passes | 15 by eject; the rest by selector patch only | CSS selectors; HTML dumps |
| Shared definitions | A copy generated from a daily definition | 15 markdown; 27 with recorded, frozen data | 15; the rest as ported Nunjucks and hooks | Markdown; production Nunjucks and hooks |
| Plants prototype lite | `release new`, mounting the real set by reference | Plants 20 of 20; germinal 0 until an animals twin exists | All | Real JavaScript through Claude, about 9 files per new page |
| **Recommended combination** | An empty overlay pinned to main | 44 of 44 live, if the spike passes | 13 to 15 markdown; 8 to 10 custom; 19 live-data pages not at first | Markdown and Kit macros; Claude ports a taken page once |

### Reality back

| Option | Untouched pages | Taken pages | Catches impossible designs by | Blind to |
|---|---|---|---|---|
| Static export | Re-export and git merge; markup changes on markdown pages lost silently | Three-way merge against the last export | Merge conflicts; the prototype-only list; an unread openspec note | Validation, view models, backend |
| Trace crawl | Re-crawl and replace | Changed-since list; merge unproven (no base crawl) | Walk diff against real; posted fields | Unwalked branches, backend rules |
| Proxy overlay | Automatic, on restart | Patch anchors fail loudly; ejected pages drift | Refused answers; guards sending the user back; dropped fields | Backend, PIMS and IPAFFS rules the stub accepts |
| Shared definitions | Key-by-key update | Key-by-key merge; templates merge as text | Obligation and gate checks; flags every new field | Validation in code, backend |
| Plants prototype lite | Automatic, on the weekly sync | Per-page `git merge-file` | Import resolver; collects diff (mostly unbuilt) | Backend; template path changes |
| **Recommended combination** | Automatic, on restart | Key-by-key merge of words; changed-since list; "built differently" prompt | Refused answers and guards on every page, taken pages included; obligation checks; the prototype-only list | Backend, PIMS and IPAFFS rules the stub accepts |

### Cost and judges

| Option | Increments | Highest risk | UCD | Engineering |
|---|---|---|---|---|
| Static export | 5 | View-model recording: untried, needs the real app anyway | 3 of 10 | 4 of 10 |
| Trace crawl | 6 | The classifier; matched seeds | 5 of 10 | 5 of 10 |
| Proxy overlay | 7 | Flow rules fight real guards | 5 of 10 | 7 of 10 |
| Shared definitions | 7 | The production view recorder | 4.5 of 10 | 5 of 10 |
| Plants prototype lite | 9 | The animals twin; no freeze for research | 6 of 10 | 6.5 of 10 |
| **Recommended combination** | 8 (see "Cost") | Write-through from taken pages | Not judged | Not judged |

Walkthroughs and traces, for every option, are under "Playwright walkthroughs and traces". The combination keeps real URLs, so its traces pair with the real app's by URL.

## The options

What each option file says is corrected below where review overturned it. Each option file now opens with a "Corrected after review" block. The judges' record is in [`judgements/`](judgements/README.md).

### Static export

[`options/static-export.md`](options/static-export.md). Probe: `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/static-export/`.

- A `tim prototype export` reads the real source at a commit and writes an NRF-style journey.
- Refresh re-exports onto a vendor branch and git merges it into the designer's work.
- **Proved:** the vendor-branch merge kept every designer edit and took every engineering change, stopping only on real clashes.
- The real dashboard rewrite (`trade-imports-plants-prototype` `ce34385`) gave 1 conflict block in the template and 1 in the copy.
- **Failed:** only 13 to 15 screens become markdown. The rest need a view model that is untried and needs the real app running.
- **Failed:** "exact words" was wrong even on the 4 probed pages.
- The declaration page lost "Date of declaration" and the "Save and return to overview" controls (`trade-imports-plants-frontend/src/server/app/shared/save-actions.njk`).
- **Failed:** the exported flow is a straight line with no hub, and each page needed hand-written settings.
- Both judges noted the merge evidence was really evidence for the plants prototype's existing `sync:upstream`, which already merges the whole real app.

### Trace crawl

[`options/trace-crawl.md`](options/trace-crawl.md). Probe: `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/trace-crawl/`.

- Run the real FIT specs in stub mode, read the server HTML from the traces, and turn each page into markdown or frozen HTML.
- **Proved:** traces already hold the raw server HTML at `resources/<sha1>.html`, so `tim capture` is enough.
- **Proved:** empty submits gave the real error messages cheaply.
- **Proved:** a page-model diff of the plants prototype against main caught the new amend page, "Copy as new" on check answers and 4 changes to delete.
- **Weak:** its counts are wrong. Its own tables give 40 screens reached, not 37, and the spider found 4 screens, not 6.
- **Weak:** the diff compared main with the prototype's own copy, so it could not tell engineering drift from designer edits.
- **Weak:** seed data caused all 6 of its false findings: 5 on the dashboard, and cancel-amend, reached only through a seeded example. `PROTOTYPE_SEED=false` already fixes that.
- **Weak:** it left a real finding unexamined. The origin country fixture has 34 countries on main and 40 in the prototype (commit `d5af2bc`, "recapture the countries from MDM").
- **Keep:** the page-model diff, with a stored base, as a "changed since you took it" list.

### Proxy overlay

[`options/proxy-overlay.md`](options/proxy-overlay.md). Probe: `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/proxy-overlay/`.

- The light tool sits in front of the real frontend in stub mode, on one origin. Untouched pages pass straight through.
- **Read from one recorded trace:** the HTTP contract is small. Pages post to their own URL, with 4 cookies, a crumb, a concurrency token and a `from=` trail.
- **Not proved:** no live proxy ran. Node was refused in the session.
- **Out of date:** the trace was recorded on 20 November, before the country fixture changed on 30 November. Its origin page has 41 options; main's fixture now has 34 countries.
- **Wrong, and checked:** the published image with `NODE_ENV=development` turns on Nunjucks watch (`trade-imports-plants-frontend/src/config/config.js` line 318). Watch needs chokidar, a dev dependency the image leaves out.
- Set `NUNJUCKS_WATCH=false` and `NUNJUCKS_NO_CACHE=false` too.
- **Overstated, and checked:** participants need not share one stub organisation. `trade-imports-plants-frontend/src/server/auth/stub-sign-in.js` line 37 reads `organisationId` from the query.
- **Failed for designers:** patch means CSS selectors. Eject gives a macro-free HTML dump with hashed asset names that break on the next build.
- Hiding a required field is refused. An added field is silently dropped by `Joi .unknown(true)`.
- **Keep:** the base, write-through, the ledger narrowed to real refusals, walkthroughs through the proxy.

### Shared definitions

[`options/shared-definitions.md`](options/shared-definitions.md). Probe: `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/shared-definitions/`.

- Publish the real journey's data on each merge: copy, page order, gates, field-to-obligation links, option lists and stub fixtures. Generate a prototype from it.
- **Proved:** copy is 89% plain strings in plants (360 of 405 leaves) and 90% in germinal (511 of 565).
- With template functions turned into Nunjucks strings, 96% and 97% are readable. 13 plants and 16 germinal leaves were not read.
- **Proved:** openspec cannot be the page source. Only 24% of plants copy appears in it word for word. It works as the stated reason for a verdict.
- **Failed:** recorded view models are snapshots of one walkthrough. Check answers, lists, the hub and the dashboard would show the walkthrough's answers, not the participant's.
- **Failed:** the generated origin page dropped the real narrowing check, on a page no designer touched.
- Its one hook was hand-copied from the controller and reads a key nothing sets.
- **Keep:** the words, fields and options export for taken pages; the per-page base and hash; the key-by-key merge; obligation checks worded as "needs engineering".

### Plants prototype lite

[`options/plants-prototype-lite.md`](options/plants-prototype-lite.md). Probe: `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/plants-prototype-lite/`.

- Keep the plants prototype, but a release holds only the pages a designer takes. Every other page is the real page, mounted by reference.
- **Proved:** real pages are set-agnostic. Stores are keyed per set and `no-set-singletons.test.js` guards it, in both frontends.
- **Proved:** the per-page three-way merge on the designer's dashboard: 3 files conflicted with 1 hunk each, 6 needed no person.
- **Proved:** an import resolver finds the break behind the 27 November sync: a taken page importing `flow/run-state.js`, which main deleted in `04502b6`.
- **Wrong:** "take" rewrites the `config.js` import, which holds `TEMPLATES`. The taken page would then render the real template, not the designer's.
- **Costly:** germinal products needs a second prototype for animals (Large, high risk). The twin could pin the germinal branch, as the proxy does.
- **Failed:** there is no freeze for a research round.
- **Keep:** the set-agnostic finding. It tells us the real app can serve a prototype's pages unchanged.

## How the recommendation fits the plan

The plan (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plan.md`) already puts designers in the light tool, with a bridge to the real service after Pilot A. This changes what the bridge is.

### How it works for a designer

1. In a Claude session, the designer says "a new germinal products prototype from today's main".
2. Claude writes an overlay folder with a manifest: the frontend, the set, and the pinned image tag or commit.
3. `npm run dev` in the light tool starts the real frontend from that image in stub mode, then the light tool in front of it.
4. The whole real journey works at once, at real URLs, seeded by replaying `happy-path.json` against the real routes.
5. On the screen wall, the designer takes a page. Claude writes it as a markdown page or a GOV.UK-macro custom page, from the export of that page's words, fields, options and errors.
6. The designer changes it in the Kit way. Its answers still reach the real journey, so every page after it works. Everything else stays real.
7. A content journey made before the base, such as Pilot A's germinal journey, moves onto an overlay with `adopt` (see "A prototype already in progress").

### What a taken page does with its answers

A taken page keeps the real URL and posts to itself, like every real page. The light tool then:

1. Reads the crumb from the participant's cookie, and the concurrency token from a background GET of the real page.
2. Posts every answer whose field name the real form has to the real URL.
3. Follows the real 302, so the next page, Back links and the `from=` trail are the real ones.
4. Keeps answers the real form has no field for in the Kit session. The ledger lists each as "not built yet".

When the real app refuses:

- **A refused answer** (a 200 with an error summary): the taken page shows the real error messages against its own fields. The ledger lists it as "refused by the real service".
- **A required answer the design removed:** the light tool commits a stated placeholder under the real field name, so the journey goes on. The ledger lists it as "answered by the prototype, not the participant".

This is why taking pages near the start is safe:

- `entry-guard.js` sends every page after commodity type back to the first page until the notification has a committed answer (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/flow/entry-guard.js`).
- `nextStepLanding` sends the user to the page that asks for a missing answer (`trade-imports-plants-frontend/src/server/app/flow/navigation.js`).
- Without write-through, a taken commodity type page blocks the whole journey, and any taken required question loops back to itself.

### Taking a live-data page

19 of 44 screens show live answers or lists: check answers, the task list hub, the dashboard and the pickers. A Kit page cannot read the real app's in-memory store.

| Source | How | Status |
|---|---|---|
| A stub-mode view-model read | An `onPreResponse` extension in each frontend, on in stub mode only, returns a page's view context as JSON when the light tool asks. Pages render through `@hapi/vision` (`trade-imports-plants-frontend/package.json`), so `response.source.context` holds it | Untried. Spike step 9 tests it on check answers |
| An answers mirror | The light tool keeps every answer it relays, by field name | Fallback. Shows the participant's answers without the real formatting, labels or computed values |

- Until one of these is proved, live-data pages are not takeable. They stay real.
- A designer who needs to change one describes the change in the handoff, as today.
- A new question on a taken page does not show on the real check answers page until check answers itself can be taken.

### A prototype already in progress

| Case | What happens |
|---|---|
| Engineering changes an untouched page | It shows on the next pin bump. Nothing to do |
| Engineering changes a taken page | The pin bump merges the words key by key, and lists the page's shape changes as "changed since you took it" |
| Engineering builds a handed-over design differently | The pin bump report offers "let go" (the real page returns) or "re-take" (a fresh take from the new base). The ledger moves the item from "not built yet" to "built differently" |
| A content journey made before the base, such as Pilot A's | It stays as it is until its research round ends, because the round's data is pinned |
| | Then `adopt` matches each content page to a real URL by heading and fields. Matched pages become taken pages that keep the designer's words; unmatched pages become new pages; pages with no designer change since the port are dropped for the real page |

### Realistic data

- Untouched pages use the real stubs and `_capture` fixtures directly. Nothing to sync.
- A taken page that needs data, such as the origin country list, reads the same fixture copied at the pin into `app/data/<set>/`.
- The pin bump copies it again, so the 34-against-40 country drift the crawl found cannot happen.
- Each participant gets their own stub organisation through `organisationId` on stub sign-in.
- Stub data is in memory. Each session re-seeds, and a crash loses the participant's work. This is a known risk for research.

### Playwright walkthroughs and traces

- Untouched and taken pages keep the real URLs. A prototype trace pairs with a real-app trace by URL, with no slug map.
- The real FIT journey smoke and `happy-path.json` drive the prototype unchanged, for demo videos.
- `tim capture` runs through the proxy, so a prototype's trace set becomes a DISTIL source beside the real app's.
- The page-model diff of the two trace sets is the "as built against designed" list Heroku writes by hand today.
- Germinal products needs a journey smoke and a `happy-path.json` in `trade-imports-animals-frontend` first. Engineering gains from it too.

How the other options compare here:

| Option | Walkthroughs and traces |
|---|---|
| Static export | Slug map needed; no hub, so traces differ |
| Trace crawl | The same answers drive both sides |
| Proxy overlay | Real URLs; traces pair by URL |
| Shared definitions | Generated from `happy-path.json` |
| Plants prototype lite | Pair by slug |

### Changes to the plan

The plan and `backlog.json` may be being revised by another agent, so this paper does not edit them. These are the changes they need, once both judges have scored the combination.

The rows themselves are JSON state in [`backlog-changes.json`](backlog-changes.json), in `backlog.json`'s shape, ready to merge.

| Where in the plan | Change |
|---|---|
| "Decisions that change scope", row "Designers move to a separate light tool, not the real code" | Lost column: "Real validation on rules the copy does not name, on pages a designer has taken. Untouched pages keep everything, through the real-journey base" |
| "Decisions that change scope", new row | "The bridge's starting point is the live real journey behind the light tool, not an export. Lost: a self-contained prototype with no real app running" |
| "Decisions that change scope", row "The as-built exporter lives in tim" | "The page export for taken pages lives in tim and reads each frontend in-process. The base runs the frontend's published image. Sam owns both, with the proxy contract" |
| "Decisions that change scope", row "The plants prototype retires after Pilot B" | Its weekly sync stops once the base is live, not after Pilot B |
| "What parity covers", row "Real code on stubs" | How: the real frontend in stub mode behind the light tool. When: the real-journey base, not increment 13 |
| "What parity covers", row "Service map" | The service map's navigation reading feeds the page export and the flow diagram of untouched pages. It no longer becomes an exporter |
| "What parity covers", row "Examples made by replaying the real pages" | Examples are replayed against the real routes at the pin, through the proxy. Not as-built `preview.data` |
| "Why bridge", bullet "Starts from today's real service" | "The real journey runs underneath the light tool, pinned to a main commit. A designer copies only the pages they take." Drop the exporter sentence |
| "Increments" table | Regenerate from `backlog.json` after the merge. 8 new or rewritten rows: see "Cost" |
| "Which rows survive a failed pilot" | Pilot A fails: drop the base, take, reality back, ledger, walkthroughs-through-the-base and live-data rows. Keep the germinal journey smoke and the spike |
| | Pilot B fails: also drop taking live-data pages. The base, take, reality back and ledger stay while designers use them, and retire with the plants prototype if not |
| Increment 9, "As-built import" | Rename "Real-journey base". Scope: pinned real frontend in stub mode, pass-through proxy, overlay manifest, `happy-path.json` replay, per-participant organisation, pin bump command |
| | Drop the full-journey exporter, its `type: custom` fallback for every page, and "Germinal products must have merged to main first". Canary: germinal products on its branch pin |
| | Waits for the spike, the germinal journey smoke and Pilot A |
| New increments after 9 | Take a page (with write-through), Reality back, Ledger, Walkthroughs through the base, Taking a live-data page. Scope in "Cost" and `backlog-changes.json` |
| Increment 10, "Words back" | Reads taken pages against their recorded base, not an export. Words on untouched pages need no patch: they are already real. Waits for "Take a page" |
| Increment 11, "Handoff as a source" | Add the ledger and the prototype-only list to the DISTIL sources, beside the flow diff and the words patch |
| Increment 12, "Our outputs" | Unchanged. Walkthroughs through the base get their own row |
| Increment 13, "Retire the plants prototype" | The stub-mode check moves into the spike |
| Pilot A | Unchanged. Its germinal content journey moves onto an overlay with `adopt` after its round |
| Pilot B, "What" | One design release started from the live germinal products base, with one taken page and one words change into the real service |
| Pilot B, "Expect" | 44 of 44 real on day one. Taken pages: 13 to 15 markdown, the rest custom. Live-data pages takeable only if the view-model read passed the spike |
| Pilot B, "Pass" | Adds: a taken page's answer showed on the real check answers page, and a pin bump reached the in-progress prototype with a report the designer understood |
| Pilot B, "Waits for" | Words back, Reality back and Ledger. Not words back alone |
| "What happens to our prototypes", plants table, row "After Pilot B, pass or fail" | "Once the real-journey base is live: the sync stops" |
| "What happens to our prototypes", parts table, row "Service map" | "Its navigation reading feeds the page export and the flow diagram" |
| "What happens to our prototypes", parts table, row "Replayed examples" | "Replaced by replaying `happy-path.json` through the proxy at the pin" |
| "Maintenance", owner table | Replace the exporter row: "Sam, with a named animals frontend second owner: the page export in tim, the proxy contract (URL shape, crumb, concurrency token, `from=`, stub sign-in, `/public` and `/auth` root paths), and a contract test in each frontend" |
| "Maintenance", bullet "the exporter writes one version and refuses another" | "The page export writes one content format version and refuses another" |
| "Risks", row "The platform changes under the exporter" | Replace: "The real app's request contract changes under the proxy. About twice a week on plants main (16 of 151 commits since 10 October). One fix mends every overlay; a contract test in each frontend fails where the change was made" |
| "Risks", row "Generated `next` rules read badly" | Remove: nothing generates `next` rules now. The flow diff in increment 11 still diffs on meaning |
| "Risks", new rows | Published image not runnable in stub mode. Two processes put designers off. In-memory data lost mid-session. Mixed govuk-frontend versions on one origin. Write-through placeholders hide a removed question. `/public` clash on one origin |
| "What is lost", row "Real code on stubs" | Narrow it: "Real behaviour on taken pages that write-through cannot carry. Untouched pages keep real code on stubs through the base" |
| "What is lost", new rows | An offline prototype with no real app. Redesigning live-data pages, until a data source is proved |
| New engineering ask | A germinal products journey smoke and `happy-path.json` in `trade-imports-animals-frontend`, before the base canary |

### Cost

8 increments, each a pull request with tests. Every one has a backlog row in `backlog-changes.json`.

| # | Increment | Risk | Backlog row |
|---|---|---|---|
| 0 | Germinal journey smoke and `happy-path.json` in `trade-imports-animals-frontend` | Low | `inc-016` |
| 1 | Spike: the real image in stub mode behind a Kit pass-through, one taken page, one pin bump | Medium: untested | `inc-017` |
| 2 | Real-journey base: manifest, pin, replay seeding, organisation per participant, pin bump command | Medium | `inc-008`, rewritten |
| 3 | Take a page: export, Kit page writer, write-through with the stated fallback, base and hash, let go, adopt | High: write-through | `inc-018` |
| 4 | Reality back: pin bump report, key merge, changed-since list, "built differently" prompt, prototype-only list | Medium | `inc-019` |
| 5 | Ledger, worded honestly, plus obligation checks | Low | `inc-020` |
| 6 | Walkthroughs and `tim capture` through the base | Low | `inc-021` |
| 7 | Taking a live-data page, through the view-model read or the answers mirror | Medium to high | `inc-022` |

Not planned: flow rules that reorder real pages. High risk, because the real guards fight them.

Upkeep sits in one place: the real app's request contract. It changes about twice a week on plants main. When it breaks, every overlay breaks at once, and one fix mends them all. Sam owns it, with the named animals frontend second owner.

## Open risks

| Risk | How likely | What we do |
|---|---|---|
| The published image will not run in stub mode | Medium: stub mode is off when `NODE_ENV=production`, and dev mode needs a dev dependency | The spike proves it, with `NUNJUCKS_WATCH=false`. Fallback: build a stub-mode image in each frontend's CI |
| Designers will not run two processes | Medium: blamed for the plants prototype's low uptake | One `npm run dev` starts both. Hosted copies run both containers. Pilot A measures it |
| Hosting two containers on CDP behind one password | Unknown | Ask the platform before the base increment. Fallback: the real image runs inside the light tool's container |
| Write-through cannot carry a taken page's answers | Medium: the concurrency token and refusal relaying are untested | Spike step 5. If it fails, taking pages falls back to the plan's bridge |
| Placeholders hide a question the design removed | Medium | The ledger lists every placeholder as "answered by the prototype, not the participant" |
| `/public` clashes on one origin | High: the real app serves `/public/{param*}` at the root (`trade-imports-plants-frontend/src/server/app/co-residency.test.js`), and so does the Kit | Spike step 2 settles it. The Kit's own files win at their exact path; every other `/public` path goes to the real app |
| The real app's `/auth/*` routes sit at the root | Certain | The proxy passes `/auth/*` through, sign-out included. Spike step 2 |
| Flow changes are what designers most want, and they fight the real guards | High | A taken page can link anywhere. Reordering real pages is not planned. Until then, a flow change takes the pages around it |
| Mixed styles: Kit pages on one govuk-frontend version, real pages on another | Medium | The light tool pins the real app's govuk-frontend version; the nightly jobs keep them in step |
| The ledger cries wolf | Medium: every new question is "not built yet" | Two headings: "refused by the real service" and "not built yet". Only the first is a finding |
| Backend, PIMS and IPAFFS rules stay invisible | Certain | Say so on the ledger page. DISTIL and engineering review catch them, as today |
| Research data lost on restart | Medium | Re-seed per session from `happy-path.json`; pin the image for the round |

## What a first spike should prove

Scratch only, no merges. One frontend, plants first because it is on main, then germinal products on its branch.

1. The published `trade-imports-plants-frontend` image serves stub mode with `NODE_ENV=development`, `NUNJUCKS_WATCH=false` and `NUNJUCKS_NO_CACHE=false`. If not, say exactly what it needs.
2. A Prototype Kit 14 app passes the real app's paths through, and the real journey completes end to end.
   - Paths: `/high-risk-plants/...`, `/auth/stub-sign-in`, `/auth/sign-out` and the rest of `/auth/*`, and `/public/*`.
   - The `/public` clash is settled: the Kit's own files win at their exact path, the rest go to the real app, and any name both serve is listed.
   - The walk covers sign-in, crumb, concurrency token, cookies, redirects, compressed responses, an upload and sign-out.
3. The Kit's own session and password cookies do not break the real app's, on one origin.
4. Replaying `happy-path.json` seeds examples, and `organisationId` gives two browsers separate dashboards.
5. Taken pages write through:
   - **Taking commodity type:** its answer is committed, and the hub and every later page open past the entry guard.
   - **A required mid-journey question**, such as arrival status: taken, answered, then on to check answers. The real check answers page shows the taken page's answer.
   - **A refused answer** on a taken page shows the real error and appears in the ledger.
   - **A removed required field** is committed as a placeholder, the journey goes on, and the ledger says so.
6. A pin bump from an older main commit to today:
   - shows the new amend page and the delete changes on untouched pages, with no other step
   - lists a copy change on the taken page as "changed since you took it", and keeps the designer's own word change
7. The real FIT journey smoke passes through the proxy, and its traces pair with real-app traces by URL.
8. A refused answer and a guard redirect on untouched pages appear in the ledger.
9. A taken check answers page: the stub-mode view-model read returns the real context, and a Kit page renders the participant's real answers from it.

The spike passes on 1, 2, 4, 5, 6 and 7.

| If this fails | Then |
|---|---|
| 1 or 2, with no fix in the real app's own config | Stop the base. The plan's increment 9 stands as written, exporter included |
| 5 | The base stays, for untouched pages, demos and traces. Taking pages falls back to the plan's bridge: designs go in content journeys from increment 9's exporter, and words come back through increment 10 |
| 6 | Untouched pages still catch up on a pin bump. Taken pages are re-taken from the new base, with Claude carrying the designer's words across. Pilot B's pin-bump pass rule becomes "a re-take kept every designer change" |
| 9 | Live-data pages stay not takeable. Try the answers mirror; if that fails too, they stay real and changes to them go through the handoff |

## Calls I made

- **A combination, not one option.** The two running-code options are the only ones with full fidelity. The proxy is the one that needs no second prototype for germinal products.
- **Write-through is part of taking a page, not optional.** Without it a taken required question loops, and a taken commodity type blocks the journey.
- **A removed required question is answered by a stated placeholder**, listed in the ledger, rather than blocking the journey.
- **Live-data pages are not takeable until a data source passes the spike.** Recorded view models are not recommended, from any option: they freeze one walkthrough's data.
- **Taken pages are Kit pages written once by Claude from the export, not ejected HTML.** That keeps the plan's "familiar to designers" promise.
- **Pilot A's germinal journey stays as it is for its round**, then moves onto an overlay with `adopt`.
- **The `/public` clash is settled by exact path**, Kit files first. The spike checks no name collides.
- **The spike may run before Pilot A**, like increment 1. Building the base still waits for Pilot A.
- **Sam owns the proxy contract**, with the animals frontend second owner the plan already names.
- **The comparison is three tables, not two.** Cost and scores needed a home once the wide table was split.
- **The rows are written as JSON in `backlog-changes.json`**, not into `backlog.json`, because another agent may be revising the plan.
- **Scores for the combination are left blank.** It has not been judged, and the plan waits for that.
