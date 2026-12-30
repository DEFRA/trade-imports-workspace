# What NRF's live prototype has that the fresh template lacks, and the reverse

Two DEFRA repos, one journey engine.

- **nrf-prototypes** is the Nature Restoration Fund team's live prototype. It is where the engine was born and where it keeps growing.
- **content-driven-prototype** ("the fresh one") is a one-off port of that engine onto a clean CDP template, made on 23 October 2026, with the NRF parts taken out.

Paths below are prefixed `nrf:` or `fresh:`. Both checkouts were read at the commits listed in "Sources".

## Summary

- The fresh repo is a **snapshot from 23 October 2026 that has not moved since**: 3 commits of its own on top of the CDP template (`fresh: git log`).
- NRF has had **about 30 commits touching the engine, its views and the tools page since then**: 30 under `app/lib/journey-engine`, `app/views/journey-engine` and `app/routes/tools.js`, 33 with the tools views and screen-wall script. Some are journey features that also touch the engine (`nrf: git log --since=2026-10-23 -- app/lib/journey-engine ...`).
- It has added **1 new content journey** since then, assume liability, first commit 2 November 2026 (`nrf: content/assume-liability-1/`).
- So NRF has the "bells, whistles and fixes": a signature page type, `:::each` lists, a `| list` filter, an `includes` condition, UK postcode checking, survey links, `?_nojs`, `ownRow`, `links:` for custom templates, a faster git-snapshot handoff history, "hand over again on the same day", smarter screen-wall captions and alignment, and Defra ID mock pages.
- The fresh repo has things NRF lacks: **Prototype Kit 14** (NRF is on 13.20.7), Node 24, no NRF coupling, a reusable mock sign-in helper, a configurable repo URL and public URL, 4 bug fixes NRF still carries, stricter CI and npm settings, and a `/new-journey` Claude command.
- NRF also carries **a second, older world beside the engine**: 19 hand-built journeys in `app/views` and `app/routes`, a maps stack (MBTiles, geojson-vt, OS proxies, the production `@defra/interactive-map`), Mural and Figma scripts, and prompt-driven AI commands.
- The **kit 14 upgrade was tried once in NRF and dropped**. A pull request, "fix: clear Dependabot alerts", moved to kit 14.0.2 and was closed unmerged on 17 November 2026 (`gh pr view 43 --repo DEFRA/nrf-prototypes`).
- NRF `main` still pins `govuk-prototype-kit` 13.20.7. The fresh repo's `ISSUES.md` is the best existing guide to that upgrade.
- Proof the model works for non-developers: NRF's content designer has made **202 commits since 10 September 2026** (163 without the 39 "Merge branch 'main'" commits), three days after the engine landed, almost all under `content/` (`nrf: git log --author="Helen Dickerson"`).

## The two repos at a glance

| Thing | nrf-prototypes | content-driven-prototype |
| --- | --- | --- |
| Purpose | NRF's working prototype, used in research every week | A generic starting point for other teams |
| Commits | 906, July 2025 to 10 Dec 2026 | 5 (2 from the CDP template), all 23 Oct 2026 |
| Prototype Kit | 13.20.7 (`nrf: package.json`) | 14.0.1 (`fresh: package.json`) |
| govuk-frontend | 6.6.0 | 6.6.0 |
| Node | 22.23.5 (`nrf: .nvmrc`) | 24.22.1 (`fresh: .nvmrc`) |
| Content journeys | 6 (`nrf: content/`) | 3 juggling examples (`fresh: content/`) |
| Hand-built journeys | 19 (`nrf: app/config/shared/journeys.yaml`) | none |
| Engine size | 6,653 lines of JS, 838 of views (`nrf: app/lib/journey-engine`, `app/views/journey-engine`) | 5,933 lines of JS, 695 of views |
| Copy files (`.md` under `content/`) | 205 | 42 |
| Playwright tests | 195 | 103 |
| Maps | Full stack (see "Maps and the tileserver") | `:::map` draws an inline SVG only |
| AI setup | `CLAUDE.md`, 10 Cursor rules, 8 Claude commands, 2 hooks | `CLAUDE.md`, 1 Claude command, 1 hook |
| Hosting | CDP, `nrf-prototypes.ext-test.cdp.defra.gov.uk` | CDP template, publish workflow runs; no hosted URL recorded |
| Forks | 1 (the `uk-gov-mirror` copy, not a team) | 1 (the `uk-gov-mirror` copy, not a team) |

## How the fresh repo was made

`fresh: PLAN.md` and `fresh: ISSUES.md` record the port in 5 phases. They are the most honest documentation either repo has.

- Phase 1: engine, homepage, an example journey. NRF coupling removed.
- Phase 2: tools page and design handoff.
- Phase 3: participant box, mock sign in, staff layout.
- Phase 4: tests and CI.
- Phase 5: docs, `CLAUDE.md`, the copy guard hook, `/new-journey`.
- Phase 6, "later": maps, Defra ID pages, and turning the engine into an npm package.

The distribution question is left open (`fresh: PLAN.md`, "Distribution decision"):

| Option | What it means |
| --- | --- |
| Template repo (chosen for now) | Teams copy it and own it. Fixes made in NRF never reach the copies. |
| npm package of the engine (later) | A kit plugin for views and assets, one `require` in `app/routes.js`. Fixes reach every team with a version bump. |

That gap is exactly what Henry describes in chat: the fresh copy has already drifted.

## Engine changes in NRF since the fork

Every row is in NRF and missing from the fresh repo. "Kind" says whether it is a new feature, a fix or a performance change.

### New page types, blocks and settings

| Feature | Kind | What it does | Where |
| --- | --- | --- | --- |
| `type: signature` | Feature | The user types their full name. It shows under the box in a handwriting font on a signature line, like DocuSign. `agreement:` adds a checkbox that must be ticked, with its own error. | `nrf: app/views/journey-engine/signature.html`, `app/lib/journey-engine/validation.js` (`validateSignature`), `app/lib/journey-engine/loader.js` (`signature` in the type lists), `app/assets/javascripts/signature.js`, `app/assets/sass/_signature.scss`, `app/assets/fonts/dancing-script/` |
| `:::each person in key` | Feature | Repeats a block of copy once per item of a list answer, so "Emails sent" can list everyone. `{{ person.email }}` is rewritten to `{{ key.0.email }}`, `{{ key.1.email }}`. Nested `:::if` works. | `nrf: app/lib/journey-engine/markdown.js` (`expandEach`) |
| `{{ x \| list }}` filter | Feature | A checkboxes answer as a sentence: "Access, Layout and Scale". | `nrf: app/lib/journey-engine/markdown.js` (`FILTERS.list`) |
| `includes` condition | Feature | `{ key: matters, includes: [layout, scale] }` holds when any of those boxes was ticked. The loader checks the values exist. | `nrf: app/lib/journey-engine/expressions.js`, `loader.js` (`VALUE_OPERATORS`) |
| `legend:` on radios and checkboxes | Feature | A question above the options, so the heading becomes a plain h1. | `nrf: app/views/journey-engine/radios.html`, `checkboxes.html`, `router.js` |
| `rows:` on a radios page | Feature | A summary list above the options, written like check-your-answers rows. | `nrf: app/views/journey-engine/radios.html` |
| `warning` action on a question page | Feature | Turns the page's own button red with its own text ("Cancel commitment"). | `nrf: app/views/journey-engine/_question-actions.html` |
| UK postcode checking | Feature | A form field with `autocomplete: postal-code` and a `format` error is checked against a full UK postcode, then stored as `SW1A 1AA`. | `nrf: app/lib/journey-engine/validation.js` (`UK_POSTCODE`, `formatPostcode`) |
| Email format on form fields | Feature | A form field of `type: email` with a `format` error is checked. | `nrf: app/lib/journey-engine/validation.js` |
| Email addresses wrap at the `@` | Feature | A summary row whose value is only an email gets a `<wbr>` after the `@`. | `nrf: app/lib/journey-engine/router.js` (`breakableEmail`) |
| `feedbackUrl` and `./$feedback` | Feature | A journey or page names a survey. The phase banner says "give your feedback", and a copy link `[text](./$feedback)` opens it. | `nrf: app/lib/journey-engine/loader.js`, `markdown.js` (`FEEDBACK_TARGET`), `app/views/includes/prototype-phase-banner.html` |
| Journey-wide `research:` | Feature | Facilitator links shown in the footer of every page of a journey, before the page's own. | `nrf: app/lib/journey-engine/loader.js` (`journey.research`) |
| `links:` on a page entry | Feature | Tells the flow diagram and wall which pages a hand-written template links to, so custom pages join the flow. | `nrf: app/lib/journey-engine/loader.js` (`buildLinks`), `flow.js` (`getEdges`) |
| `ownRow: true` | Feature | Puts a page on its own screen-wall row below the page that leads to it. Changes nothing else. | `nrf: app/lib/journey-engine/loader.js`, `flow.js` (`place`) |
| `organisationBarPages` | Feature | Limits the agent's "acting for" bar to the listed pages. | `nrf: app/lib/journey-engine/loader.js`, `router.js` (`showOrganisationBar`), `app/views/journey-engine/_signed-in-bar.html` |
| `preview.signedOutAt` | Feature | Pages a signed-in user can sign out to, so the header stops showing Sign out there. | `nrf: app/lib/journey-engine/flow.js` (`signedInPages`) |
| `header.homePage` with a query | Feature | The service name in the header links to a chosen page. Header links keep `?query`. | `nrf: app/views/includes/service-header.html`, `router.js` (`resolveHeader`) |
| `?_nojs` | Feature | Shows any engine page as it looks without JavaScript, by stripping `js-enabled` before scripts run. | `nrf: app/views/journey-engine/_page.html` (`bodyStart` block), `router.js` (`noJs`) |
| `defra-id` and `defra-account` layouts | Feature | Defra ID look for mock "register a Defra account" pages. 21 shared page files. | `nrf: content/shared/defra-id/`, `app/views/includes/defra-id-header.html`, `defra-account-header.html`, `app/views/journey-engine/_page.html` |
| `:::map` on a real basemap | Feature | A read-only red-line boundary on the OS Black and white basemap with a scale bar. Without an OS key, a keyless grey map. | `nrf: app/views/journey-engine/_page.html` (loads `@defra/interactive-map` assets when the copy has a map), `app/assets/javascripts/boundary-map.js` |

### Tools page and screen wall

| Feature | Kind | What it does | Where |
| --- | --- | --- | --- |
| Captions by sample answers | Feature | A page shown in several states captions each card with the page its sample answers came from ("From org-address"). | `nrf: app/lib/journey-engine/flow.js` (`sampleVia`), `app/routes/tools.js` (`pageView`) |
| "From a, b or c" captions | Feature | A page several branches reach names all of them, with the shared condition. | `nrf: app/lib/journey-engine/flow.js` (`fromAll`, `orList`) |
| Branch rows line up | Feature | A branch that rejoins the main chain sits in the rows beside it, not far to the right. | `nrf: app/lib/journey-engine/flow.js` (`alignedRow`) |
| Main chain past a loop | Fix | A default rule that loops back (a record page returning to its list) no longer ends the main row. | `nrf: app/lib/journey-engine/flow.js` (`mainChain`) |
| Copy links open with sample answers | Feature | Every Copy link ends `?preview=1`, so a deep page opens filled in for whoever gets the link. | `nrf: app/views/tools/journey.html` |
| Preview states "as handed over" | Feature | A state's card can show the frozen handoff copy with that state's sample answers. | `nrf: app/views/tools/journey.html`, `app/lib/journey-engine/snapshots.js` (`borrowSampleStates`) |
| Cards filled one at a time | Fix | Cards are fetched only as they scroll into view, one at a time, and painted with `srcdoc`. Made for Cursor's built-in browser, which blocks nested localhost frames, and to stop the kit running out of memory. | `nrf: app/assets/javascripts/tools/screen-wall.js` (`fillQueue`, `pumpFill`, `fillFrame`, `watchFrames`) |
| Screen-wall troubleshooting guide | Docs | Why the wall stalls after a few cards (browser-sync connections, no fetch timeout) and what to try. | `nrf: docs/troubleshooting-screen-wall.md` |

### JPG export

| Feature | Kind | What it does | Where |
| --- | --- | --- | --- |
| Waits for boundary maps | Fix | Export waits up to 20 seconds for each map to say it has drawn. | `nrf: app/lib/journey-engine/screenshots.js` (`waitForBoundaryMaps`) |
| Fresh cookies per screen | Fix | Clears cookies before each screen, because the session cookie grew until Chromium refused it. | `nrf: app/lib/journey-engine/screenshots.js` (`capture`) |
| `load`, not `networkidle` | Fix | Browser-sync and map tiles keep connections open, so `networkidle` never fired. | `nrf: app/lib/journey-engine/screenshots.js` |
| Cursor's empty browser cache | Fix | Drops an empty `PLAYWRIGHT_BROWSERS_PATH` that Cursor sets, so export finds Chromium. | `nrf: app/lib/journey-engine/screenshots.js` (`useInstalledBrowsers`) |
| Nested export folders | Fix | Creates sub-folders when writing JPGs. | `nrf: scripts/export-screens.js` |

### Design handoff

| Feature | Kind | What it does | Where |
| --- | --- | --- | --- |
| Git snapshot history | Performance | Asking git per page took 4 processes a page: 276 for the homepage. Now one snapshot (status, one log, one blame per journey, one `cat-file`) answers every page, refreshed in the background. | `nrf: app/lib/journey-engine/history.js` (`readSnapshot`, `refreshHistory`, `currentSnapshot`) |
| "Changed" compares files | Fix | A page has changed when its file differs from the file at the handoff commit, so an edit later reverted reads as ready again. | `nrf: app/lib/journey-engine/history.js` (`snapshotHistory`) |
| Tags refresh after a save | Feature | The content watcher reloads the tab, refreshes the snapshot, and reloads once more only if a tag changed. | `nrf: app/lib/journey-engine/watch.js` |
| Hand over again on the same day | Feature | Marking a page already handed over today writes `handoff: <date> # handed over again at 14:05`, so the commit still rewrites the line. | `nrf: app/lib/journey-engine/handoff-marks.js` (`againNote`, `readHandoffLine`), `app/routes/tools.js` |
| Handoff line with preview variants | Fix | `findEntry` now only matches entries in the top-level `pages:` list, so a preview variant's `- id:` is never mistaken for a page. Moved into `history.js`. | `nrf: app/lib/journey-engine/history.js` (`findEntry`) |

### Platform fixes

| Feature | Kind | What it does | Where |
| --- | --- | --- | --- |
| Kit 13.20.6 and 13.20.7 | Security | Path traversal fixes. | `nrf: package.json`, commits `29b086f`, `c3a098f` |
| Session store base64 | Fix | Kit 13.20.6 base64-encodes session strings. The atomic session store now matches. | `nrf: app/lib/session-store.js` (`escapeString`, `unescapeString`) |
| Oversized sessions | Fix | A session too big to stringify (map GeoJSON) is deleted rather than locking every request. | `nrf: app/lib/session-store.js` |
| Handoff tags stop stalling the server | Fix | Ctrl+C now stops the server too. | commit `200dfe2` |
| Dependency bumps | Security | `archiver` 8 (new `ZipArchive` API), `multer` 2.5.0, `@playwright/test` 1.65.0, Prettier 3.10.1. | `nrf: package.json`, `app/routes/tools.js` |

## What the fresh repo has that NRF lacks

| Item | Kind | What it does | Where |
| --- | --- | --- | --- |
| Prototype Kit 14.0.1, Express 5 | Platform | The current kit. Checked: no Express 5 route patterns broke, the session store is byte-for-byte the same, browser-sync still watches `.tmp/public`. | `fresh: package.json`, `ISSUES.md` phase 1 and "Moving onto the CDP template" |
| Node 24 | Platform | Matches the CDP template. | `fresh: .nvmrc`, `Dockerfile` |
| No NRF coupling in the engine | Generalisation | `validateEmail` lives in the engine, not `../nrf-estimate-3/validators`. The router no longer imports `../map/production-services`. `_page.html` no longer loads map assets. | `fresh: app/lib/journey-engine/validation.js`, `router.js`, `app/views/journey-engine/_page.html` |
| `repoUrl()` | Generalisation | Repository links come from `REPO_URL`, else `git remote origin`, else the manifest. NRF hard-codes `https://github.com/DEFRA/nrf-prototypes`. | `fresh: app/lib/journey-engine/history.js` (`repoUrl`, `webUrl`) |
| Public URL from the request | Generalisation | Copy links use `PUBLIC_BASE_URL` or the address the wall was opened on. NRF defaults to its ext-test URL. | `fresh: app/routes/tools.js` (`publicBaseUrl`) |
| `mockSignIn()` helper | Feature | Any journey gets working One Login and Government Gateway sign in and sign out with one spread into its hooks. In NRF this is mixed into the request-to-use hooks. | `fresh: app/lib/mock-sign-in.js`, `app/lib/renew-juggling-licence/hooks.js` |
| `participantOf(data)` | Feature | One place for hooks to read the research participant's name. | `fresh: app/lib/research.js` |
| Journey-wide `routes` hook | Engine | A hook can register endpoints that belong to no page (the sign-out route). | `fresh: app/lib/journey-engine/router.js` |
| `participant: staff` | Generalisation | One generic "staff fill this in themselves" mode. NRF has `local-planning-authority` with a separate `lpa` field. | `fresh: app/lib/journey-engine/loader.js`, `app/routes/research.js`, `app/views/includes/research-participant.html` |
| Generic signed-in bar | Generalisation | Shows `account.actingFor` with an optional Change link. NRF's is agent-specific. | `fresh: app/views/journey-engine/_signed-in-bar.html` |
| Checkbox sample answers checked per item | Fix (NRF still has the bug) | The loader refused a list as a checkboxes sample answer. | `fresh: app/lib/journey-engine/loader.js` |
| List answers joined with commas | Fix (NRF still has the bug) | `{{ key }}` on a checkboxes answer printed `Balls,Rings`. NRF added `\| list` instead but kept the bare bug. | `fresh: app/lib/journey-engine/markdown.js` |
| Number pages are text inputs | Fix (NRF still has the bug) | `type="number"` hid the "must be a number" error. Now text with `inputmode="numeric"`, as the Design System advises. | `fresh: app/views/journey-engine/input.html` |
| Handoff test picks an unstamped page | Fix | A test passed in NRF only by luck. | `fresh: tests/e2e/handoffs-frozen.spec.js` |
| Unknown layout and `participant` refused | Engine | The loader names the problem. | `fresh: app/lib/journey-engine/loader.js` |
| CI reads `.nvmrc`, checks formatting, full history | CI | NRF's `test.yml` runs Node 20, has no format check and a shallow clone, so handoff specs cannot see git. | `fresh: .github/workflows/test.yml` |
| `ignore-scripts=true`, `min-release-age=7` | Supply chain | From the CDP template: no install scripts, no package younger than 7 days. NRF has neither. | `fresh: .npmrc` |
| `"prepare": "husky \|\| true"` | Tooling | Sets up the git hook. NRF has `.husky/` but no `prepare`, so the hook may never install. | `fresh: package.json` |
| Example journeys covering every feature | Docs | Apply (every question type, variant, scenarios, handoffs), Renew (sign in), Review (staff layout). | `fresh: content/apply-juggling-licence/`, `renew-juggling-licence/`, `review-juggling-applications/` |
| Content guide sections | Docs | "Signing in", "Sample answers and scenarios", "User research aids" as their own sections. | `fresh: content/README.md` |
| `/new-journey <id> <spec>` | AI | Builds a content journey from a description, then checks it loads and renders. | `fresh: .claude/commands/new-journey.md` |
| `PLAN.md`, `ISSUES.md` | Docs | The port's plan and a running log of fixes, open items and NRF bugs. | `fresh: PLAN.md`, `ISSUES.md` |
| A clean lockfile for kit 14 | Platform | Kit 14 bundles its dependencies; a fresh `npm install` writes a lockfile `npm ci` rejects. The fix and the warning are recorded. | `fresh: package-lock.json`, `ISSUES.md` (last section) |

## What NRF has outside the engine

None of these were ported. `fresh: PLAN.md` "What stays behind" lists most of them on purpose.

| Item | What it is | Where |
| --- | --- | --- |
| 19 hand-built journeys | The pre-engine prototypes: quote V1 to V6.1, LPA approve V1 to V4, and spikes | `nrf: app/config/shared/journeys.yaml`, `app/routes/<id>.js`, `app/config/<id>/routes.js`, `app/views/<id>/` |
| Maps stack | See "Maps and the tileserver" | `nrf: app/routes/tileserver-proxy.js`, `map-tiles.js`, `os-base-map.js`, `vts-maps.js`, `app/lib/map/`, `app/assets/javascripts/interactive-map/`, `tileserver/` |
| Mural flow drawing | Draws a content journey on a Mural board: a screenshot per page, joined by arrows labelled with the answer that takes each route. Re-running replaces the drawing; `--screens a,b` swaps only changed screens. Added 1 to 3 December 2026. | `nrf: scripts/mural-flow.js`, `scripts/mural-test.js`, `app/lib/mural/client.js`, `app/routes/mural.js` |
| Figma html-to-design capture | Loads Figma's capture script on every page, so a page can be pulled into Figma | `nrf: app/views/layouts/main.html` (`pageScripts` block) |
| `/figma-journey` skill | Turns a Figma prototype into hand-built kit views through the Figma REST API. Its own docs say parts are stale. | `nrf: .ai/commands/figma-journey/`, `docs/figma-journey-skill.md` |
| Figma text sync | One-off script that pushes one page's text into one Figma frame | `nrf: scripts/sync-to-figma.js` |
| Puppeteer screenshot script | Walks hard-coded NRF journeys and saves PNGs. Superseded by the engine's export. | `nrf: scripts/screenshot-capture.js` |
| Prompt-driven AI commands | `journey-updates`, `fix-journey-prompt`, `sync-instructions`, `content-review`, `screenshot-prototype`, `code-review`, `phase-review` (the last belongs to another project) | `nrf: .ai/commands/`, symlinked from `.claude/commands/` |
| Journey specifications | Markdown specs that drove the hand-built journeys | `nrf: prompts/`, `prompts/implementation/` (27 files) |
| Cursor rules | 10 always-on rule files; `CLAUDE.md` says to read them first | `nrf: .cursor/rules/*.mdc` |
| Latest-version guard | See "Versioned journeys" | `nrf: .claude/hooks/guard-latest-version.sh` |
| Wider copy guard | Also gates `prompts/**/*.md` | `nrf: .claude/hooks/guard-written-copy.sh` |
| Currency and number filters | `formatCurrency`, `formatNumber` for hand-built views | `nrf: app/filters.js` |

## How hand-built journeys sit beside content journeys

One registry, two sources, one homepage.

1. `nrf: app/config/shared/journeys.yaml` lists the homepage tabs (`families`: quote, request-to-use, assume-liability, lpa, other) and every hand-built journey with its card copy.
2. `nrf: app/config/shared/journeys.js` (identical in both repos) reads that file, then discovers every `content/<id>/journey.yaml` and reads its `homepage:` block. It merges both into `JOURNEYS`.
3. `nrf: app/routes.js` mounts the hand-built ones first by requiring `app/routes/<id>.js`, then calls `createJourneyRouter` for each content journey with `app/lib/<id>/hooks.js` when it exists. Hand-built routes win a clash.
4. The homepage (`app/views/index.html`, `includes/journey-card.html`) shows one tab per family. The highest `version` is the main card; the rest sit under "Previous versions".

A hand-built journey is the plain kit pattern, three files:

- `app/config/<id>/routes.js`: `BASE_PATH`, `ROUTES`, `TEMPLATES` constants
- `app/routes/<id>.js`: GET and POST handlers, validation, redirects
- `app/views/<id>/*.html`: one Nunjucks file per page

A content journey can still have bespoke screens:

- `type: custom` in the page's `.md`, with `template: <id>/<view>` and `handler: custom` in `journey.yaml`.
- The view lives in `app/views/<id>/`. Its words still come from the page's `text:` frontmatter, so the content designer edits them in markdown. Example: `nrf: content/nrf-quote-7-1/pages/map.md` holds the map's drawing hints.
- Behaviour goes in hooks. Hooks are big in NRF: from 642 lines (`nrf: app/lib/nrf-request-to-use-1/hooks.js`) to 2,321 lines (`nrf: app/lib/lpa-manage-1/hooks.js`). The fresh examples need 11 to 36.
- Canned data sits beside `journey.yaml` as YAML, read by the hooks: `nrf: content/lpa-manage-1/records.yaml`, `content/nrf-request-to-use-1-1/certificates.yaml`, `content/nrf-quote-7-1/private-beta.yaml`.
- `app/config/<id>/routes.js` exists for content journeys too, but only calls `getRouteConstants('<id>')`, derived from `journey.yaml` (`nrf: app/config/nrf-quote-7-1/routes.js`).

The engine itself is not fully clean of the old world. `nrf: app/lib/journey-engine/validation.js` imports `validateEmail` from `../nrf-estimate-3/validators`, a hand-built journey. `router.js` imports `../map/production-services`.

## Versioned journeys

### How a version is made

One commit, `b378336` on 1 October 2026: "quote V7.1 and RTU V1.1; V7 and V1 kept as of Monday 28 Sept".

1. Copy `content/<id>/` to `content/<id>-1/` (the folder name carries the version: `nrf-quote-7-1`, `nrf-request-to-use-1-1`).
2. Copy the hooks (`app/lib/<id>/hooks.js`, 655 and 682 lines), the custom views (`app/views/<id>/`) and the route constants (`app/config/<id>/routes.js`).
3. In the new `journey.yaml`, set `id`, and in `homepage:` the same `family` and a higher `version` (7.1, 1.1). Write the "What is different from V7" list in `changes:`.
4. Roll the old folder back to a known commit, so it is a fixed record of what was tested.
5. Repoint cross-journey links. Request-to-use borrows the quote journey's pages by absolute path (`/nrf-quote-7-1/...`), so these must be updated by hand. `content/README.md` warns about this twice.
6. Handoff dates stay with the old version.

There is no engine support for versions beyond `family` and `version` on the homepage card. A version is a full copy.

### What has moved since

| Pair | Copy | Hooks | Notes |
| --- | --- | --- | --- |
| `nrf-quote-7` and `nrf-quote-7-1` | 7 pages and `journey.yaml` differ, 1 new page (`private-beta-signup`), `private-beta.yaml` added | 170 lines differ | V7.1 also uses production's map services (see below) |
| `nrf-request-to-use-1` and `-1-1` | 23 pages and `journey.yaml` differ, 6 new pages, 2 removed (`levy-increased`, a copy variant), `certificates.yaml` added | 373 lines differ | V1.1's `homepage.changes` lists six design changes |

### Guarding the latest version

`nrf: .claude/hooks/guard-latest-version.sh` runs before every Edit, Write and Bash call.

- It reads `family` and `version` from every `homepage:` block.
- A write under an older version's `content/<id>/` becomes a permission prompt naming the latest one.
- `nrf: CLAUDE.md` says: change the latest version unless the user names an older one, and check the URL in their screenshot first.

The hook exists because a page name like "check your answers" is in every version, so an agent can easily edit the wrong copy.

## Maps and the tileserver

NRF's journeys centre on drawing a red-line boundary and checking it against Environmental Delivery Plan (EDP) areas. Three generations of map code sit side by side.

| Generation | Used by | How it works | Where |
| --- | --- | --- | --- |
| MBTiles from tippecanoe | Hand-built quote V1 to V6 | GeoJSON layers converted to MBTiles (SQLite) with tippecanoe, committed, served by the app with `better-sqlite3` at `/tiles/data/{layer}/{z}/{x}/{y}.pbf`. No external tileserver. | `nrf: tileserver/convert-all.sh`, `tileserver/data/mbtiles/` (3.5 MB), `app/assets/map-layers/` (41 MB GeoJSON), `app/routes/tileserver-proxy.js`, `npm run tiles:convert` |
| Tiles sliced on demand | Content journeys | EDP outlines dissolved from catchments with turf, sliced with geojson-vt at `/impact-assessor-map/tiles/...` (production's URL shape) and `/prototype-map/tiles/...` | `nrf: app/lib/map/edp-data.js`, `app/routes/tileserver-proxy.js` |
| Production's own map | Quote V7 and V7.1 | `@defra/interactive-map` 0.0.55-alpha, a kit plugin, so its assets are served at `/plugin-assets/...` with nothing vendored. Client glue mirrors the production frontend's `src/client/javascripts/map/` so the two can be diffed. | `nrf: package.json`, `app/assets/javascripts/interactive-map/`, `app/views/layouts/interactive-map.html` |

Supporting pieces:

- **OS basemaps** go through a server proxy so the key never reaches the browser (`nrf: app/routes/os-base-map.js`, ported from the production frontend). Without `OS_API_KEY` the map offers keyless Satellite and Streets.
- **Production services, opt-in.** V7.1 can use production's aerial imagery, EDP tiles and boundary check when both a URL and a key are set (`nrf: app/lib/map/production-services.js`). A URL alone is ignored, so the hosted prototype keeps its own data.
- **Sea mask** built from OS coastline tiles (`nrf: app/lib/map/sea-mask/`).
- **Tests blank every map key**, so they always see the prototype's own data (`nrf: playwright.config.js`, `WITHOUT_PRODUCTION_SERVICES`).
- `test-files/test-boundary.geojson` is a sample boundary for upload tests, from October 2025 (`nrf: scripts/screenshot-capture.js` uses it).
- A March 2026 spike branch, `SPIKE-Investigate-New-Map-V15`, is 650 commits behind and was not merged.

The fresh repo keeps only `:::map`, drawn as an inline SVG outline with no basemap (`fresh: content/README.md`, "Blocks"). `fresh: ISSUES.md` notes that `:::map` still defaults to NRF's `redlineBoundaryPolygon` key.

## Screenshots, docs and test files

| Folder | What it holds | State |
| --- | --- | --- |
| `nrf: screenshots/` | 63 PNGs of three hand-built journeys (`nrf-quote-6`, `nrf-estimate-4`, `lpa-approve-3`), February to July 2026 | Stale. Committed before `screenshots/` was added to `.gitignore`, so still tracked. The engine's JPG export writes here now but is ignored. |
| `nrf: docs/` | `README.md` (NRF background, mostly about hand-built journeys), `figma-journey-skill.md`, `troubleshooting-screen-wall.md` | Only the troubleshooting guide is about the engine |
| `nrf: test-files/` | One GeoJSON boundary | Used by the old Puppeteer script |
| `nrf: prompts/` | Journey specifications for the hand-built era | `CLAUDE.md` still calls them the source of truth |

## Prototype Kit version and the kit 14 upgrade

- NRF `main` pins `govuk-prototype-kit` 13.20.7 (`nrf: package.json`). Every other remote branch pins 13.17.0. No remaining branch is on kit 14.
- One attempt was made and dropped. Pull request "fix: clear Dependabot alerts", by Engin Gem, moved to kit 14.0.2 (`gh pr view 43 --repo DEFRA/nrf-prototypes`).
- It changed Express wildcard routes to `/*splat` in `app/routes/os-base-map.js` and `tileserver-proxy.js`, and moved `tools.js` to archiver 8's `ZipArchive`.
- It was closed unmerged on 17 November 2026 and its branch deleted. The same day Henry committed the non-kit bumps straight to `main` (`bb2bc13`), so archiver 8 landed and kit 14 did not.
- Henry said "upgrading over xmas". Beyond that closed pull request, nothing has started.
- NRF's kit 13 install needs workarounds: `npm ci --force` and `CYPRESS_INSTALL_BINARY=0` in the Dockerfile and both workflows, because the kit's shrinkwrap pulls in its own dev tooling (`nrf: Dockerfile`, `.github/workflows/publish.yml`, `test.yml`).
- The fresh repo is already on 14.0.1 and its `ISSUES.md` records what the upgrade involved:
  - Express 5: no broken route patterns in the engine or tools.
  - Kit 14 bundles its own dependencies, so code that `require`s `express` needs its own dependency.
  - The lockfile must start from one kit 14's `create` wrote. Do not delete and regenerate it.
  - `rebrand` in `app/config.json` is no longer needed.
  - The password form field is `password`; production redirects to HTTPS unless `USE_HTTPS=false`.
  - `npm run dev` prints a `util._extend` deprecation warning from the kit's own dependency.
- NRF's hand-built journeys and map routes were never checked against Express 5. The engine was.

## Dockerfile and deployment

Both deploy to CDP the same way.

| Step | nrf-prototypes | content-driven-prototype |
| --- | --- | --- |
| Base image | `defradigital/node` 3.2.8, Node 22.23.5 | `defradigital/node` 3.2.4, Node 24.22.1 |
| Copies | `app/`, `content/`, `tileserver/data/mbtiles` (fails the build if empty) | `app/`, `content/` |
| Install | `npm ci --omit=dev --force` | `npm ci --omit=dev` |
| Publish trigger | Push to `main` | Push to `main` |
| Before the build | Tag new handoffs `handoff/<journey>/<date>`, bake `app/data/content-history.json`, bake `app/data/handoffs/` snapshots | Same three steps |
| Build | `DEFRA/cdp-build-action/build@main` | Same |
| Deploy | From the CDP Portal | Same |
| Password | `PASSWORD` secret in the Portal | Same |

Working practice in NRF, from `nrf: CLAUDE.md`, "Conventions & gotchas":

- Commit straight to `main`. The content designer pulls `main`, and pushing publishes the site.
- Only experiments get a branch, and they are not merged until the owner says so.
- Ask before each push.

GitHub shows the same: since September 2026 there are only 2 merged pull requests for engine work; everything else went straight to `main` (`gh pr list --repo DEFRA/nrf-prototypes`).

## Who works on NRF now

Since 1 September 2026 (`nrf: git log --since=2026-09-01`):

| Person | Commits | Mostly touches |
| --- | --- | --- |
| Henry Neves-Charge (interaction designer) | 411 | content journeys, tests, the engine, assets |
| Helen Dickerson | 202, 39 of them merge commits | `content/` almost only. 6 commits touch `app/` or `tests/`: 4 touch engine files (3 to `screenshots.js`, export in Cursor), one adds a checkbox to check your answers |
| Engin Gem | 2 | dependency and Node bumps |

Helen's first commit is 10 September 2026, three days after the engine's first commit (`df667c8`, 7 September). Her messages read "Update start page handoff", "Hand off private beta page": she edits copy and hands pages over herself.

## Calls I made

- I treated anything in NRF but not in the fresh repo as "NRF has it", and checked commit dates to separate post-fork features from things the port removed on purpose.
- I did not run either app. Every claim comes from reading code, diffs and git history.
- I counted hand-built journeys from `journeys.yaml` entries (19), not from route files (29, which include map and utility routes).

## Sources

- `nrf-prototypes` at `3e933c5` (10 December 2026), all remote branches fetched.
- `content-driven-prototype` at `9d3aba0` (23 October 2026).
- Closed pull requests as well as merged ones: `gh pr list --state all`.

## Added by the checker

- **A kit 14 attempt existed.** The NRF pull request "fix: clear Dependabot alerts" moved to kit 14.0.2 and was closed unmerged on 17 November 2026 (`gh pr view 43 --repo DEFRA/nrf-prototypes`).
- Its body: "Kit 14 drops the shrinkwrap that pinned vulnerable express/ws/lodash etc. Express 5 needs named wildcards (/*splat); archiver 8 exports ZipArchive."
- It is a second, smaller upgrade guide. It covers the map and tileserver routes the fresh repo never had.
- **The fresh repo's own log overstates one fix.** `fresh: ISSUES.md` (phase 4) says `multer` is now 2.5.0, but `fresh: package.json` and `package-lock.json` pin 2.4.0. `markdown-it` is 14.3.3 as stated.
- **NRF is now ahead on dependencies.** `nrf: package.json` pins multer 2.5.0, archiver 8.0.0 and Playwright 1.65.0. The fresh repo pins 2.4.0, 7.0.1 and 1.57.0.
- **Only 1 content journey is new since the fork.** Assume liability (`nrf: content/assume-liability-1/`) started on 2 November 2026. The other 5 predate 23 October.
- **The fresh repo has published only on its first day.** Its Publish workflow ran green twice on 23 October 2026 and never since (`gh run list --repo DEFRA/content-driven-prototype`). NRF's publishes most days, green on 9 and 10 December 2026.
- **"2 merged engine pull requests since September" holds.** They are the engine spike (merged 9 September) and production's map on quote V7.1 (8 October). A third merged one, "Chore/security npm updates" (13 November), is dependencies only.
- Per-file diffs: `diff -u` of every file both repos share.
- GitHub: `gh pr list`, `gh run list`, `gh api repos/.../forks` for both repos.
