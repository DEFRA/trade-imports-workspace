# Feature comparison: our prototypes, our real app and the NRF team's setup

What this is: a feature-by-feature comparison of five things.

| Column | What it is | Read at |
| --- | --- | --- |
| **Heroku** | `GB-notification-service`: the GOV.UK Prototype Kit prototype our designers use today | `4c889cf`, 9 December 2026 |
| **Plants prototype** | `trade-imports-plants-prototype`: a copy of the real plants frontend on stubs, plus our designer tooling | `origin/main` at `96c3747`, 6 December 2026 |
| **Real app** | `trade-imports-plants-frontend`: the real high-risk plants service | `3ae5090`, 30 November 2026 |
| **content-driven** | `content-driven-prototype`: the NRF team's "fresh", generic version | `9d3aba0`, 23 October 2026 |
| **nrf** | `nrf-prototypes`: the Nature Restoration Fund team's live project prototype | `3e933c5`, 10 December 2026 |

The **Real app** column is the plants frontend. Germinal products and live animals live in `trade-imports-animals-frontend` on the same journey platform; where they differ, the cell says so. Germinal products is analysed in `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, section 3a.

Which plants prototype branch: `origin/main`.

- The designer suite is merged there (pull request 15, 28 September 2026), so there is no separate suite branch to read.
- Every `design/*` branch is local to one machine and is an agent trial. None is on GitHub.

Every claim comes from the notes in `workareas/shared/prototype-tooling-comparison/notes/`. Paths start with the repo name. `trade-imports-workspace/` is this workspace.

## Summary

- **Theirs is built for designers to author.** One markdown file per page and one `journey.yaml` per journey. A content designer made 141 copy-only commits on `nrf` with no developer.
- **Theirs can build any page the Kit can.** Three ways side by side: content pages, custom pages (a hand-written Nunjucks template plus hooks, words still in markdown) and plain Kit pages. On `nrf` the interaction designer builds the custom pages and hooks through Claude Code.
- **Theirs is the same Prototype Kit as Heroku.** `nrf` is on Kit 13.20.7, as Heroku is; `content-driven` is on Kit 14.0.1. The same commands, Nunjucks, routes and Design System macros.
- **Ours is built for fidelity.** The plants prototype runs the real service's code. The real app has Welsh, task lists, add-another, dates and obligation-gated flow as configuration. Their content format has none of these; they build them as custom pages, with code.
- **Both generate tools from one source.** Theirs: flow diagram, live screen wall, scenarios, compare, JPG export and handoff, all from `journey.yaml`. Ours: a service map and walkthrough videos from the real engine.
- **Our shared output is broken.** The plants prototype's published demo page and service maps have not updated since 27 October 2026.
- **Our designers work in the Heroku prototype, not the plants one.** Three designers made 86 commits there since 1 October. One designer made 5 to the plants prototype, the last on 2 November.
- **Their handoff is the most distinctive feature.** A date per page, git tags, frozen copies and a "changed since" flag. We have nothing per page except the real app's maturity level.
- **Our handoff is engineering's, per design release.** Engineering distils a pinned Heroku commit into a build-loop backlog, then snags the build against the prototype (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, section 3b).
- **Search and lookup pages are the gap that matters most.** Our journeys depend on commodity search and address finders. Their content pages have only fixed `select` options, so these are custom pages with hooks.
- **Our real app can run underneath their kind of tool.** The fresh-from-main spike ran the published plants image in stub mode behind a Prototype Kit 14, unchanged. Its real journey smoke passed through it, and Kit pages wrote their answers through to it (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/fresh-from-main/spike.md`). The plan builds on this: the real journey underneath, and only the pages a designer takes copied into the light tool.
- **Their content format stops where our journeys start; their tool does not.** No date input, conditional reveals, add-another, task list, summary cards or data-driven tables as content pages. Each is built as a custom page: a hand-written template and hooks. `nrf` has done dates, reveals, lists and maps this way.

Cells say **Yes**, **Partly** or **No**, then a few words. "n/a" means the row does not apply to that column.

For `content-driven` and `nrf`, "as a content page" means a content designer can build it in markdown and YAML alone. "Via a custom page" means the tool builds it, with a hand-written template and hooks, while its words stay in markdown.

## Authoring pages and words

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Where a page's words live | **Partly.** Inline in Nunjucks views, one folder per version (`GB-notification-service/app/views/`) | **Partly.** JavaScript copy modules beside each page, English and Welsh (`features/<page>/copy/copy.en.js`) | **Partly.** Same copy modules; about 18% of feature source is words | **Yes.** One markdown file per page, YAML front matter plus body (`content-driven-prototype/content/<id>/pages/<page>.md`) | **Yes.** Same; 205 copy files |
| Add a page without writing code | **No.** A route in a 16,925-line `GB-notification-service/app/routes.js` plus a view | **No.** About 9 files, including a 193-line controller and an obligation id | **No.** About 20 files; three boot guards refuse a half-registered page | **Yes.** A `.md` file and a `journey.yaml` entry, no restart. The guide still calls it developer work | **Yes.** Same; bespoke screens still need a custom template and hooks |
| Build any page the Kit can | **Yes.** It is a Kit prototype: any view and route | **Partly.** What the real platform can, through its recipes | **Partly.** GOV.UK and MoJ macros through the platform's recipes | **Yes, three ways.** Content pages; custom pages (`type: custom` plus `template:` and hooks, words still from the page file); plain Kit pages in `app/views` and app routes, which win a clash. No custom page in its examples | **Yes, three ways.** 24 `template:` entries in 5 content journeys (14 `type: custom` page files), hooks of 642 to 2,321 lines, 19 hand-built journeys beside them; `links:` puts custom pages on the flow diagram and wall |
| Same Prototype Kit as Heroku | n/a. Kit 13.20.7, govuk-frontend 6.3.0, MoJ Frontend 9 | **No.** A copy of the real frontend, not the Kit | **No** | **Partly.** Kit 14.0.1, govuk-frontend 6.6.0: the same views, routes and macros; Express 5 needs named wildcards | **Yes.** Kit 13.20.7, govuk-frontend 6.6.0 |
| Components available | **Yes.** Any macro, but 202 of 240 Sass selectors are bespoke `.app-*` | **Yes.** GOV.UK first, MoJ next; anything else needs a recorded mandate | **Yes.** GOV.UK and MoJ macros only, no custom CSS | **Partly as content pages, Yes via custom pages.** 16 page types; none for date input, conditional reveal, add-another, task list or summary cards. A custom or plain Kit page can use any macro | **Partly as content pages, Yes via custom pages.** Adds signature, `legend` and summary rows on radios. Custom pages use `govukDateInput` and reveals (`nrf-prototypes/app/views/lpa-manage-1/decision-commencement.html`, `received-before-expiry.html`) |
| Blocks and conditionals in copy | **Yes.** Hand-written Nunjucks | **Yes.** Hand-written templates | **Yes.** Hand-written templates; copy functions take values | **Yes.** `:::inset`, `:::details`, `:::if`, `{{ answer }}` placeholders | **Yes.** Adds `:::each` and a `\| list` filter |
| Welsh | **No** | **Partly.** Kept in step with English, never shown; `[Welsh needed]` markers | **Partly.** Machine draft, no language toggle; parity tests enforce the shape | **No** | **No** |
| Copy variants (A and B wording) | **Partly.** Query-string switches and numbered layouts, each bespoke code | **No.** A new design release is a whole copy | **No** | **Yes.** `page~b.md`; the loader refuses a variant that changes logic | **Yes.** In use (`check-your-answers~declaration`) |
| Save a file, see it in the browser | **Yes.** Kit default | **Partly.** Saving restarts the server; release Sass rebuilds without a restart | **Partly.** Server restarts on save | **Yes.** Content edits reload the open tab; a new journey folder needs a restart | **Yes.** Also refreshes handoff tags |

## Flow and branching

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Where the flow is defined | **Partly.** Route handlers, with per-version flag checks in one file | **Partly.** The real model, copied into each release (`flow/flow.js` plus obligation gates) | **Yes, as code.** One page order plus obligation gates; no "next" rules (`set/journeys/linear/flow/flow.js`) | **Yes, as data.** `journey.yaml` first-match rules, 12 operators plus `all`, `any`, `not`; nothing evaluated as code | **Yes, as data.** Adds an `includes` operator |
| Flow readable by a tool | **No** | **Yes.** The service map installs the set and asks the real navigation | **Yes.** Gate helpers carry `.metadata` (`app/model/obligations/helpers/`) | **Yes.** Read by the diagram, wall, export and handoff | **Yes** |
| Broken flow caught before anyone sees it | **No** | **Partly.** Boot guards, `designer:check` and a CI canary release | **Yes.** Three boot guards and reachability analysis (`app/analysis/`) | **Yes.** The loader refuses unknown targets, dead branch values, logic-changing variants and Back links to email pages | **Yes.** Same loader |
| Back links | **Partly.** Hand-coded per page | **Yes.** The real trail, from how the user arrived | **Yes.** `trail` query parameter (`app/shared/trail.js`) | **Partly.** Static: the first page whose `next` leads here, unless `back:` rules say otherwise | **Partly.** Same |
| Check your answers | **Partly.** Hand-built per version | **Yes.** The real one, copied per release | **Partly.** Change links derived; cards hand-built. View model 327 lines; whole feature 1,265 lines of non-test source at `3ae5090` (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/features/check-answers/`) | **Yes.** YAML rows with `when` and `change`; change detours return to the summary | **Yes.** Same |
| Task list | **Yes.** Hand-built | **Yes.** The real hub | **Yes.** `task-rows.js`; status derived from obligations | **Partly.** Not as a content page: no page type. Yes via a custom page and hooks | **Partly.** Not as a content page. Yes via custom templates |
| Add another (repeating items) | **Yes.** Hand-built commodities | **Yes.** The real commodities list | **Yes.** `within` groups | **Partly.** Not as a content page: no list concept. Yes via a custom page and hooks that manage arrays | **Partly.** Not as a content page. Yes via a custom page plus hooks (`content/assume-liability-1/pages/liable-people-check.md`) |
| Date input and conditional reveal | **Yes.** Hand-built views: 3 Design release 2.1 views have date inputs and 1 has a reveal (`GB-notification-service/app/views/design-release-2.1/`) | **Partly.** The real date pages; reveals not checked | **Partly.** Joi date validation (`app/lib/validate/index.js`); germinal products uses MoJ date pickers. Germinal products reveals: region code under origin's "yes", and port of exit and destination country under the import reasons (`features/origin/template.njk`, `features/import-reason/template.njk`; `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, section 3a). Plants reveals not checked | **Partly.** Not as a content page: no `date` type, options have no `reveal`. Yes via a custom page, or a question page with its own `template:` | **Partly.** Not as a content page. Yes via custom pages: a date input and a reveal in `lpa-manage-1` |
| Shared and borrowed pages | **Partly.** Versions copy every root route | **Partly.** Shared platform; a set may not import another | **Yes.** Shared copy and platform | **Yes.** `shared:` pages; borrow a page from another journey and come back | **Yes.** Same |
| Versions of a journey | **Partly.** 7 mounted copies plus root and a concept folder; hand-kept lists already disagree | **Yes.** Design releases (163-file copies) with freeze, carry, drift and retire | **No.** One journey; maturity per page instead | **Partly.** Homepage `family` and `version` only | **Partly.** A version is a full copy of content and hooks |

## Data and state

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Where answers are kept | **Yes.** Kit session, nested per version; address book and submitted notifications shared across versions | **Yes.** Real state over stub services; saved on the designer's machine; shared by everyone signed in | **Yes.** Obligations, saved to the backend | **Yes.** Kit session, flat keys, one object per form page | **Yes.** Same |
| Validation | **Partly.** Hand-coded in routes | **Yes.** The real Joi validation | **Yes.** Joi factories for text, dates, postcode, phone, ranges (`app/lib/validate/index.js`) | **Partly.** Required, number, email, length and file only; anything else needs a `validate` hook | **Partly.** Adds UK postcode and email on form fields |
| Search and lookup pages (commodity search, find an address) | **Yes.** Commodity search by synonym, tariff code and everyday name (`GB-notification-service/app/utils/commodity-search-data.js`); postcode-to-address lookup (`GB-notification-service/app/utils/postcode-address-lookup.js`, `app/views/find-address.html`) | **Partly.** The real address-book pickers and a type-ahead, over stub services; no postcode lookup | **Partly.** Address-book pickers over saved addresses (`.../features/address-book-picker/`) and a type-ahead. Germinal products adds a commodity search page and 7 autocompletes. No postcode lookup yet | **Partly.** Not as a content page: fixed `select` options only. Yes via a custom page and a hook (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/their-setup.md`, "Lookups and reference data"). Heroku's search and lookup views could move across as custom pages | **Partly.** A mock find-address: any postcode returns the same five addresses from a fixed `select` (`nrf-prototypes/content/shared/defra-id/defra-select-address.md`) |
| Realistic reference data | **Yes.** 48 commodities and 856 species; Companies House postcode lookup (3,468 files, 122 MB) | **Partly.** Stub services plus JSON in `src/server/prototype-data/` | **Yes.** Real services; stubs locally: address book, countries, ports and stored notifications under `src/server/app/services/`, commodities per set. No postcode lookup | **Partly.** Content pages have fixed `select` options; hooks can read canned YAML or any data file | **Partly.** Canned YAML; real map data and opt-in production map services |
| Example data | **Partly.** 40 hand-written modules | **Yes.** Made by replaying the real pages; stable links at `/examples/<set>/<slug>` | **Partly.** Test fixtures and one `happy-path.json` | **Yes.** `preview.data` per journey, page and variant | **Yes.** Same |
| Open any page in any state from a URL | **Partly.** One-off demo start routes | **Partly.** Example links open a notification; error states only in the local `designer:show` gallery | **No** | **Yes.** `?preview=1` with `&error`, `&variant`, `&_copy`, `&embed` | **Yes.** Adds `?_nojs` |
| Start a journey mid-way with real data | **Yes.** Demo start routes load an example draft | **Yes.** Example links | **No** | **Yes.** Live scenarios (`?_scenario=`) | **Yes** |
| Mock sign-in | **Partly.** An experimental "Sign-in to dashboard" version | **Yes.** Stub sign-in, no password | **Partly.** Stub mode locally only | **Yes.** `mockSignIn()`: One Login and Government Gateway pages | **Yes.** Adds Defra ID mock pages: 21 files in `nrf-prototypes/content/shared/defra-id/` |

## Research sessions

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| A frozen copy per research round | **Yes.** `/testing`, `/testing3`, `/testing4` | **Partly.** A research release; never used with real participants | **No** | **Partly.** Scenarios and copy variants, not copies | **Yes.** Old versions kept as tested |
| Turn errors off | **No** | **Partly.** `designer:research on`: one revertable commit relaxing save rules | **No** | **Yes.** Footer link fills blanks from sample data (`errorsOff` in `content-driven-prototype/app/lib/journey-engine/router.js`, link in `app/views/layouts/main.html`); no test | **Yes.** With a test: `nrf-prototypes/tests/e2e/nrf-request-to-use-1-1.spec.js`, "with errors switched off" |
| Participant's name read back into the journey | **No** | **No** | **No** | **Yes.** Participant details dialog; 9 tests | **Yes.** Inside one journey's hooks |
| Facilitator links | **Partly.** Demo start routes on the index | **Yes.** `designer:research sheet`: one link per task | **No** | **Yes.** `research:` links in the footer | **Yes.** Adds journey-wide links and survey links (`feedbackUrl`) |
| Used for real research | **Yes.** For example "Urgent content updates for user testing sessions", 9 November | **No** | n/a | **No.** No users recorded | **Yes.** Every week |

## Review and sharing

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Hosted copy | **Yes.** Heroku on every push to `main` (110 deployments) | **Yes.** CDP dev, test and ext-test on every push; data resets each deploy | **Yes.** CDP (the real service) | **Partly.** Published twice on 23 October; no hosted address recorded | **Yes.** CDP ext-test (451 deployments) |
| Index of versions | **Yes.** Grouped by status, with tags and "Last updated", kept by hand | **Yes.** Set chooser with tags, dates and example links | **No** | **Yes.** Generated from each `journey.yaml` `homepage:` block, with "Design changes" bullets | **Yes.** Same |
| Compare two designs side by side | **Partly.** Query-string switches | **Partly.** `designer:show` before and after, and Figma beside it; local only | **No** | **Yes.** Compare page: desktop or mobile, with or without errors | **Yes** |
| Stakeholder demo page | **No.** CI report artefact, kept 30 days | **Partly.** GOV.UK-styled demo page on GitHub Pages; stale since 27 October | **No** | **Partly.** The tools page plays this part | **Partly.** Same |
| Preview per pull request | **No** | **Partly.** `reports/pr-<n>/`, but every publish fails with HTTP 500 | n/a | **No** | **No.** Work goes straight to `main` |

## Handoff to developers

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Mark a page ready | **No** | **No.** Handoff is per change, not per page | **Partly.** `maturity` in `page.js` plus openspec signed-off dates; every plants page is `exploring` | **Yes.** `handoff: <date>` in `journey.yaml`; the wall menu writes it | **Yes.** 69 pages handed over, 44 tags |
| Frozen copy as handed over | **Partly.** Versions frozen by copying | **Partly.** `designer:release freeze` | **No** | **Yes.** `/handoffs/<id>/latest/<page>`; only content is frozen | **Yes** |
| "Changed since handoff" flag | **No** | **No.** `designer:release drift` measures the other way: the real service changing under a release | **Yes.** The build loop's signed-off check (`trade-imports-workspace/.claude/rules/signed-off-pages.md`) | **Partly.** Any later commit counts, even a revert | **Yes.** Compares content; misses rule changes in `journey.yaml` |
| Story or ticket for developers | **Partly.** Distilled into a build-loop backlog by engineering, from a pinned commit (`trade-imports-workspace/workareas/shared/design-release-2-1/`) | **Partly.** `designer:handoff`: brief, Jira text, `ticket.json`, `upstream.patch`; never used for real | **Partly.** The workspace `theme-ticket` skill writes stories from openspec | **Partly.** "Copy N frozen URLs" for a story | **Partly.** Same |
| Shows where the build differs from the design | **Yes.** "Design release 1 (as built)" with a differences note per page | **Partly.** `PROTOTYPE.md` lists every difference from the real service | n/a | **No** | **No** |
| Code developers can reuse | **Partly.** Distilled into a build-loop backlog by engineering: words and flow are reused through traces; code is rebuilt | **Partly.** `upstream.patch` applies to the real repo; unproven | n/a | **No.** Content only; diff handoff tags with git | **No** |

## AI assistance

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Agent instructions | **No.** Only `GB-notification-service/.claude/launch.json` | **Yes, heavy.** `AGENTS.md`, 5 rules, and the workspace `prototype` skill (about 14,700 lines) | **Yes.** Recipes run by the workspace `frontend-change` skill | **Yes, light.** 72-line `CLAUDE.md` and a content guide | **Yes.** 97-line `CLAUDE.md`, 10 Cursor rules (partly stale) |
| Build a journey from a description | **No** | **Partly.** Change-the-journey and port-a-Kit-page references | **Yes.** The requirements pipeline build loop | **Partly.** `/new-journey`; unproven | **Partly.** `figma-journey` skill; cannot write engine journeys |
| Guard against an agent changing copy | **No** | **Partly.** Prose rules only; the edit guard is not wired in | **No** | **Yes.** A hook asks before any write to shared copy | **Yes.** Also guards `prompts/` |
| Guard against editing the wrong version | **No.** The agent lists the versions it touched | **Partly.** `designer:where` and a frozen-release check | n/a | **No** | **Yes.** `guard-latest-version.sh` |
| Build from Figma | **No** | **Yes.** Match-the-design reference; used once (the dashboard) | **No** | **No** | **Partly.** Frame fingerprints, reconcile and a fidelity audit; stale for the engine |
| Multi-agent workflows | **No** | **Partly.** 4 workflows; never run for real | **Yes.** The build loop | **No** | **No** |
| Designers use AI day to day | **Yes.** One designer in Claude Code on the web; one in Cursor and Claude Code desktop; the third's tool is not recorded in commits | **Partly.** One designer, 5 commits, all through Claude | n/a | n/a | **Yes.** 365 of the interaction designer's 411 commits are co-authored by Claude |

## Visualisation: flow maps, screen walls and videos

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Flow map | **No** | **Yes.** Service map from the real engine, the same every run, branch conditions in words. Published copy stale; no map for either designer release | **Partly.** Analysis tools read the flow as data; no map drawn | **Yes.** ELK diagram, plus `flow.json` and `flow.mmd`; needs internet for the CDN. Plain Kit pages are not on it, and a custom page's own links are not drawn | **Yes.** Plus drawing on a Mural board. `links:` draws the pages a custom template links to (`buildLinks` in `loader.js`, `getEdges` in `flow.js`) |
| Screen wall | **No.** Only stray `dash_*.png` files | **Partly.** `designer:show` gallery, local only; page strips on the demo page | **No** | **Yes.** Live wall with error, variant and "as handed over" views | **Yes.** Lazy loading, better captions |
| Screenshot export | **Partly.** Commodity check screenshots | **Yes.** A JPEG per page from each walkthrough | **Partly.** `tim capture`, for requirements work | **Yes.** JPG zip with mobile, error states and a date stamp; local only | **Yes.** Hardened for maps and Cursor |
| Videos of the journey | **Partly.** Design release 1 walks only; CI red | **Yes.** Every example walked at human pace; 22 of 22 passed in CI. Nobody has watched them for quality | **No** | **No** | **No** |

## Testing and quality

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Automated tests | **Partly.** `journey-demo/` Playwright; red on 65 of 74 runs | **Yes.** About 4,478 unit tests; browser tests for the real journey only, none for releases | **Yes.** Unit, copy parity, contract and Playwright with axe | **Yes.** 11 specs, 103 tests, green | **Yes.** 195 tests; 17 of the last 200 runs failed |
| Tests survive a rewording | **No** | **Partly.** Walkthroughs come from examples, not copy | **Partly.** Copy tests check each leaf against its source | **Yes.** Tests read copy from content; a meta-test fails hard-coded copy | **Yes.** Same |
| Checks before going live | **No.** No branch protection, no review | **Partly.** Pre-commit runs format, lint and the unit suite; `main` is unprotected | **Yes.** Pull request checks, Sonar and E2E | **Partly.** Tests run, but publish does not wait | **No.** Tests never block a deploy |
| Accessibility checks | **No** | **Yes.** axe results in `designer:show` | **Yes.** axe in browser tests | **No** | **No** |

## Hosting and deployment

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Platform | **Yes.** Heroku, GitHub integration | **Yes.** CDP, one instance | **Yes.** CDP | **Yes.** CDP template | **Yes.** CDP |
| Every push to `main` goes live | **Yes** | **Yes.** 31 dev deployments since 28 September | **Yes.** Through checks | **Partly.** Builds on push; deploy is a manual Portal step | **Yes.** 509 builds |
| Password | Not recorded | **Partly.** Code exists; whether it is set on CDP is not visible | n/a | **Yes.** CDP basic auth | **Yes.** CDP basic auth |
| Git history baked into the image | n/a | n/a | n/a | **Yes.** For handoff tags, manifest and frozen copies | **Yes** |

## Maintenance and upstream sync

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Keeping up with the real service | **No.** "As built" notes show the gap by hand | **Partly.** Weekly sync under `overrides.json`. One sync broke both releases and took a 568-file pull request to fix; `main` is 52 commits behind | n/a | n/a | **Partly.** Map client code mirrors production's so the two can be diffed |
| Keeping up with the tooling's source | **Partly.** Kit upgrades by hand (13.20.7) | n/a | n/a | **No.** Copy-and-own; untouched since 23 October, 32 engine commits behind `nrf` | **Partly.** Still on Kit 13; one Kit 14 attempt closed |
| Cost of duplication | **High.** 9 copies of the journey; the agent repeats each change in up to 5 | **High.** Each release copies 163 files and drifts | **Low.** One journey; the platform is shared with animals | **Low.** One folder per journey | **Medium.** A version copies content and hooks (655 and 682 lines) |
| Stale or dead material | 17 references to a deleted version, stray screenshots, red CI | Docs say "not deployed"; settings call deleted hooks; Pages publish fails silently | Docs say the set is empty; `journey-spec.json` is read by nothing | One fix in `ISSUES.md` overstated | `CLAUDE.md` partly stale; 19 hand-built journeys and 3 generations of map code |

## Closeness to the real service

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Runs the real service's code | **No.** Bespoke styles and JavaScript | **Yes.** Real engine, validation and content security policy | **Yes** | **No.** Kit with generic templates | **Partly.** The production map package on two journeys |
| Real GOV.UK components | **Partly.** Mostly custom | **Yes** | **Yes** | **Yes.** govuk-frontend 6.6.0 | **Yes** |
| Moving work into the real app | **No** | **Yes in principle.** Same files and a patch | n/a | **Partly.** Only the words map across | **Partly.** Same |
| Could be generated from the real app | **No** | It is a copy already | n/a | **Partly.** Plants: 6 of 13 flow pages generate cleanly, 6 need custom pages or hooks. Germinal products: 2 of 13 cleanly, 8 need custom pages | **Partly.** Same |

## Designer effort to learn

| Feature | Heroku | Plants prototype | Real app | content-driven | nrf |
| --- | --- | --- | --- | --- | --- |
| Set-up | **Low.** Clone and run; also works in Claude Code on the web | **High.** The workspace, Node 26, `tim`, Claude Code at the workspace root, GitHub write access | **High.** Engineering set-up | **Low.** Kit install and git | **Medium.** Kit 13 install needs `--force` |
| Work without an agent | **Partly.** Views yes; the routes file no | **No** | **No** | **Yes.** Words and flow are text files | **Yes.** The content designer edits by hand |
| What there is to read | No README; a 16,925-line routes file | 28 designer docs (5,311 lines) and a 14,700-line skill | Platform guides and recipes (add a page: 526 lines) | A 567-line content guide | `CLAUDE.md` plus the content guide |
| Real designers using it | **Yes.** 3 designers, 86 commits since 1 October | **No.** 1 designer, 5 commits, last on 2 November | n/a | **No.** No users recorded | **Yes.** 2 designers: 411 and 202 commits since September |

## Where each one wins

| Option | Wins on |
| --- | --- |
| Heroku | Speed: anything can be tried in a day. Real research use. Realistic commodity and address data. "As built" differences. The same Kit as both NRF repos, so its views and routes can move across. |
| Plants prototype | Fidelity: the real engine and rules. Generated videos and service map. Examples that real rules accept. |
| Real app | The truth: obligations, Welsh, task list, add-another, real validation, signed-off pages. |
| content-driven | The cleanest starting point: Kit 14, no project coupling, generic mock sign-in, examples of every content feature. Builds any page the Kit can: content pages, custom pages and plain Kit pages. |
| nrf | Proven designer use: a content designer edits copy alone, an interaction designer builds custom pages and hooks with Claude Code, per-page handoff runs weekly, the tooling keeps improving. Custom pages join the flow diagram and wall through `links:`. |

## Features we have that they do not

- Welsh kept in step with English, with parity tests (`trade-imports-plants-frontend/src/server/app/copy-parity.test.js`).
- A flow defined by what is owed (obligation gates), readable as data and checked by boot guards.
- Task list, add-another and dates as configuration a designer changes without hand-written templates. They build these as custom pages, so a content designer can change their words but not their fields or rows.
- Real validation for dates, postcodes and phone numbers. `nrf` checks UK postcodes; anything else is a `validate` hook.
- A service map built by asking the real engine, the same every run (`trade-imports-plants-prototype/scripts/reports/service-map/`).
- Human-paced walkthrough videos for every example, with no test written per release (`trade-imports-plants-prototype/fit/walkthroughs/`).
- A stakeholder demo page that leads with featured journeys (stale today).
- Example data made by replaying the real pages, with stable example links (`trade-imports-plants-prototype/src/server/prototype-seed/`).
- Hand-off as a Jira story plus a patch for the real repo (unproven).
- A weekly sync from the real service, with a drift measure per release.
- Custom patterns governed by the designer's recorded words and a design-gaps log.
- An ownership check before every edit (`designer:where`).
- Accessibility results in the designer's gallery.
- A page maturity banner, and a build-loop check on changes to signed-off pages.
- From the Heroku prototype: an index grouped by status with "Last updated" dates, and an "as built" copy with per-page differences.
- From the Heroku prototype: the full commodity list with everyday names, and Companies House addresses by postcode.

## Features they have that we do not

- One markdown file per page, and the flow as YAML, so a designer changes words and flow without code.
- Three ways to build a page in one prototype: content pages, custom pages with hooks, and plain Kit pages. Heroku can do the last; only theirs does all three.
- Custom pages whose words still come from markdown, so the content designer owns the words on a hand-built page too.
- Custom pages on the flow diagram and screen wall, through `links:` (`nrf` only).
- A split of the work: the content designer in markdown and YAML, the interaction designer in custom templates and hooks with their agent.
- A loader that refuses a broken journey and lists every problem in plain words.
- Content that reloads the browser on save, with no restart.
- Any page in any state from a URL: sample answers, an error, a variant or alternative copy.
- A live screen wall, a compare page and JPG export with error states, mobile width and a date stamp.
- Copy variants that the loader stops from changing logic.
- Live scenarios that start a journey part way through.
- Per-page handoff dates, git tags, frozen copies and a "changed since handoff" flag.
- Research aids in every footer: participant details, errors off, facilitator links and survey links.
- Mock One Login, Government Gateway and Defra ID pages.
- Tests that read copy from content, and a meta-test that fails hard-coded copy.
- Agent hooks that ask before an agent changes shared copy or an older version.
- Flow exports as Mermaid and JSON, and drawing a journey on a Mural board.
- A generated homepage of journeys, with families, versions and "Design changes" bullets.

## Calls I made

- I read the plants prototype at `origin/main`, because the designer suite is merged there and no `design/*` branch is on GitHub.
- Where two notes disagreed on the plants prototype's GitHub Pages, I used the deeper one: the root publish has failed since 28 October, so the site shows 27 October.
- I counted the real app's Change links and unfinished-card status as derived, and its cards as hand-built, so check your answers is "Partly".
- I rated the Heroku prototype "Partly" for stories and reusable work, because engineering distils it into a build-loop backlog. Designers do not run that route themselves.
- I marked the Heroku prototype's hot reload as "Yes" from the Prototype Kit's default behaviour, which the notes do not test.
- I rated `content-driven` and `nrf` "Partly" for task list, add-another, dates, reveals and lookups: not as content pages, but yes via custom pages. A content designer cannot build them alone; the tool can.
- I did not check the plants prototype or the real plants frontend for conditional reveals; their cells say so.
- Germinal products' reveals come from `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, section 3a.
- Rows that the real app does not serve as a prototype (research, sharing, handoff) are "No" or "n/a", so it is not judged as a design tool.
