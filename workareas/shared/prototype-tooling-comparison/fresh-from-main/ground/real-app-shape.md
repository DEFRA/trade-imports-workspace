# How a journey is defined in the real frontends

Ground notes for the fresh-from-main study: what a "latest copy of the pages from main" would have to read.

Read from:

- `trade-imports-plants-frontend` at `origin/main` `af97af0` (8 December 2026).
- `trade-imports-animals-frontend` at `origin/main` `b4281477` (9 December 2026), for live animals.
- `trade-imports-animals-frontend` at `origin/feat/EUDPA-854-design-release-2-1-germinal-products`, for germinal products.

Both snapshots were extracted with `git archive` into the scratchpad. No repo under `repos/` was switched or written.

Paths below are shortened: `set/` means `src/server/app/sets/<set-id>/`, and `feat/` means `set/journeys/linear/features/`.

## Summary

- **Germinal products is not on main.** It lives only on the open pull request #529 in `trade-imports-animals-frontend` (70 commits to the set, 401 new files, started 1 December 2026). Its openspec specs are not on the workspace's `main` either.
- **A journey is code, not data.** Each page is a feature folder: `page.js` (identity), a controller, a hand-written Nunjucks template, and `copy.en.js` and `copy.cy.js`. Flow is `flow.js`, imported JS objects.
- **The words are nearly data.** Copy is plain nested JS objects, one module per locale. About 40% of copy modules also hold small functions (`(earliest, latest) => ...`).
- **The flow is data held in JS.** `flow.js` is an ordered list of sections and pages. Branching is not in the flow: it comes from obligation gates (`applyTo`) in `set/obligations/`.
- **Templates render outside Hapi.** They need only Nunjucks with 5 search paths, and 2 globals in animals. There are no custom filters. The repos' own tests already render templates straight from the Nunjucks environment.
- **The hard part is the context, not the template.** Every template expects a view model its controller builds from engine state, services and copy. None of that is in the template.
- **Page count:** of 44 screens across the two journeys, 15 could be a markdown page, 27 need a custom page with a ported template, and 2 are neither.
- **Main moves fast.** In the last 3 months, 15 merges to `main` changed plants templates or copy, and 62 changed live-animals templates or copy. Germinal products is a fork of live animals, so it will move at the live-animals rate once merged.

## Where each part of a journey lives

| Part | Where (plants) | Where (germinal products) | Data or code |
| --- | --- | --- | --- |
| Set identity, base path, template root | `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/set.js` | `trade-imports-animals-frontend/src/server/app/sets/germinal-products/set.js` | Data (constants) |
| Page identity: id, slug, maturity | `feat/<page>/page.js` | same | Data (one exported object per page) |
| Page order and sections | `set/journeys/linear/flow/flow.js` (`sections`, `FLOW_ONLY_KEYS`) | same | Data in JS: imports `page.js` objects. One gate is a function (`scope.readyForCheckYourAnswers`) |
| Branching (whether a page applies) | `set/obligations/sections/*.js`, `applyTo` gates built with `equalsGate`, `includesGate` | same, 9 section files | Code that carries readable `.metadata`. Some gates read service lists |
| Task list rows | `set/journeys/linear/flow/task-rows.js` | same | Data in JS, plus status functions |
| Task list groups and captions | `feat/hub/controller.js` (groups follow flow sections), `feat/hub/copy/` | `feat/hub/`, plus `feat/hub/_commodity-total.njk` | Code plus copy |
| Section captions | `set/journeys/linear/flow/section-captions/` | same, plus `flow/strip-label/` | Data in JS |
| Controller (GET, POST, redirect) | `feat/<page>/controller.js`, or `*.controller.js` for sub-pages | same | Code |
| Validation | inline in the controller, using `src/server/app/lib/validate/` (`compose`, `requiredOneOf`, `maxText`) | a `validate.js` per feature, same library | Code. Error messages are copy |
| Template | `feat/<page>/template.njk`, or `<sub>/<sub>.njk` with `_partials.njk` | same | Markup (Nunjucks) |
| Words, English | `feat/<page>/copy/copy.en.js` | same | Data, with some functions |
| Words, Welsh | `feat/<page>/copy/copy.cy.js` | same | Data. 19 of 20 plants and 14 of 19 germinal files are marked `MACHINE-DRAFT` |
| Shared chrome words | `src/server/app/shared/copy.en.js`, `copy.cy.js` | same | Data |
| Check your answers | `feat/check-answers/` with `view-model/` (`REVIEW_CARDS`, rows) | `feat/check-answers/view-model/cards/` | Code |
| Option lists and lookups | `src/server/app/services/` and `set/services/commodities/`, with fixtures under `services/_capture/fixtures/` | adds `commodity-search`, `transporters`, `document-types`, `ports`, `cdp-uploader` | Code over JSON fixtures in stub mode |
| Machine-readable journey spec | `set/spec/journey-spec.json` (8 sections, 29 obligations, 98 behaviours, `pattern` per page) | none | Data, but not read at runtime and not kept in step with `flow.js` |
| Behaviour spec | `openspec/specs/plants/journey-pages/` (14 pages) in the workspace | `openspec/specs/germinal-products/journey-pages/` (17 pages), on the workspace branch only | Data (markdown) |

Words are never in templates. A template prints `copy.*` and `sharedCopy.*` leaves that the controller passes in.

No locale toggle is wired. `src/server/app/shared/copy.js` `copyFor` always resolves `en`, so Welsh never renders today.

## What a page looks like: the plants origin page

`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/features/origin/`:

| File | Lines | What it holds |
| --- | --- | --- |
| `page.js` | 5 | `{ id: 'origin', slug: 'origin', maturity: 'exploring' }` |
| `controller.js` | 180 | Country list from the countries service, category guidance, narrowing validation, save, redirect |
| `template.njk` | 37 | Layout, error summary, caption, `h1`, autocomplete, inset text loop, save actions |
| `evaluation.js` | 8 | Binds the `countryOfOrigin` field to its obligation |
| `copy/copy.en.js`, `copy.cy.js` | 30 each | Title, labels, guidance and errors keyed by constraint id |

The template's variables: `copy`, `values`, `errors`, `errorSummary`, `caption`, `crumb`, `concurrencyToken`, `hubHref`, `sharedCopy`, `countryItems`, `guidance`. The last two are computed from services and answers. The layout adds `pageTitle`, `backLink`, `journeyStrip`, `recoverableError`, `userSession`, `homeUrl` and `getAssetPath`.

## Do the templates render outside Hapi?

Yes, with conditions.

| Need | Where | Outside Hapi |
| --- | --- | --- |
| Nunjucks search paths | `src/config/nunjucks/nunjucks.js`: `govuk-frontend/dist/`, `@ministryofjustice/frontend/`, `src/server/common/components`, `src/server/app`, `src/server/app/sets` | Copy the 5 paths |
| Custom filters | none in either repo | Nothing to port. Templates use built-ins only (`lower`, `safe`, `dump`, `escape`, `default`) |
| Globals | plants: none (`globals.js` is empty). Animals: `withReveals`, `withAttributes` in `src/config/nunjucks/globals/globals.js` | Port 2 small pure functions |
| Request context | `src/config/nunjucks/context/context.js`: asset path, service name, session user, nav item, page maturity banner | Fake or drop. Only `getAssetPath` is called as a function |
| Custom macros | `accessible-autocomplete`, `submitted-search` (both repos); `multi-select-search` (animals) under `src/server/common/components/` | Copy the macro folders |
| MoJ date picker | `@ministryofjustice/frontend` | Install the package |
| Shared partials | `src/server/app/shared/layout.njk`, `error-summary.njk`, `save-actions.njk`, `section-caption.njk`, `src/server/app/page-maturity/banner.njk` | Copy them |
| Client JS and CSS | `src/client/javascripts/components/` (plants: 1 folder; animals: 7 files incl. `region-code-prefix.js`, `transporter-filter.js`, `multi-select-search.js`), `src/client/stylesheets/` with `app-*` classes | Needed for autocomplete, search and prefix behaviour. Built by webpack |
| Hapi plugins | `crumb` and `concurrencyToken` are only printed into hidden inputs | No dependency at render time |

Evidence the templates are environment-only:

- `trade-imports-plants-frontend/src/server/app/shared/layout.test.js` renders `shared/layout.njk` with `environment.render` and a hand-built context.
- `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/features/address-book-picker/results.test.js` renders a feature partial with `environment.renderString`.
- `trade-imports-plants-frontend/src/server/app/shared/render-macro.js` calls macros from the environment directly, at runtime.

I wrote a probe that renders every set template with plain Nunjucks (`/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/ground/probe/render.cjs`). Running `node` was refused in this session, so the probe is unrun. The claim rests on the static reading and the tests above.

The seam that matters: every controller ends in `h.view(view, context)`. The view model is assembled there. A copy of the pages from main gets the template for free, but the context has to come from somewhere: a ported controller, a hook, or a recorded context.

## Pages by what a light tool could do with them

Buckets:

- **Markdown:** a built-in content-driven page type (`radios`, `form`, `checkboxes`, `confirmation`, `content`) gives the same screen. Options and words can be baked in at sync time.
- **Custom:** needs `type: custom` with the real template ported, plus a hook or fixture for its view model. Reasons: task list, add-another, tables, pagination, search, autocomplete, date picker, conditional reveal, computed cards.
- **Neither:** no screen of its own.

### Plants (20 screens)

| Screen | Template | Bucket | Why |
| --- | --- | --- | --- |
| dashboard | `dashboard/template.njk` (109) | Custom | Summary cards per stored notification, filter, sort, pagination |
| hub | `hub/template.njk` (28) | Custom | Task list with computed statuses |
| commodity-type | `commodity-type/template.njk` (38) | Markdown | Radios with hints, one warning |
| commodities (list) | `commodities/list/list.njk` (50) | Custom | Add-another table |
| commodity-details | `commodities/details/details.njk` (92) | Custom | Autocomplete, fields that vary by category |
| origin | `origin/template.njk` (37) | Custom | Autocomplete over countries, guidance by commodity category. A `select` would work but loses fidelity |
| arrival-status | `arrival-status/template.njk` (29) | Markdown | Radios |
| arrival-details | `arrival-details/template.njk` (49) | Custom | MoJ date picker, potato-only fields, labels keyed by arrival state |
| place-of-destination | shares `address-book-picker/template.njk` (47) | Custom | Search, paged table of radios |
| consignor-select | shares the picker | Custom | as above |
| consignment-contact-select | shares the picker | Custom | as above |
| party-edit | `party-edit/party-edit.njk` (121) | Markdown | A `form` of inputs and one select |
| identification-numbers | `identification-numbers/template.njk` (23) | Markdown | A `form` of inputs |
| notification-view (check answers) | `check-answers/template.njk` (107) | Custom | Cards from `REVIEW_CARDS`, incomplete warnings, derived Change links |
| declaration | `declaration/template.njk` (44) | Markdown | Checkbox and button |
| confirmation | `confirmation/template.njk` (23) | Markdown | Panel with the reference |
| amend | `amend/template.njk` (15) | Markdown | Content and a button |
| cancel-amend | `cancel-amend/template.njk` (15) | Markdown | Content and a button |
| delete-notification | `delete-notification/template.njk` (24) | Custom | Summary list of the record |
| notification-actions | none | Neither | POST handler only |

Plants: **8 markdown, 11 custom, 1 neither.** The 3 pickers share one template, so 9 templates need porting.

### Germinal products (24 screens)

| Screen | Template | Bucket | Why |
| --- | --- | --- | --- |
| dashboard | `dashboard/template.njk` (149) | Custom | Stored notifications, filter, pagination |
| hub | `hub/template.njk` (58), `_commodity-total.njk` | Custom | Task list, commodity totals |
| origin | `origin/template.njk` (79) | Custom | Autocomplete, conditional reveal, region-code prefix driven by client JS |
| commodities (search) | `commodities/search/search.njk` (52) and `_results.njk` | Custom | Multi-select search component over reference data |
| import-reason | `import-reason/template.njk` (72) | Custom | Radios plus autocomplete |
| consignment-details | `commodities/consignment-details/consignment-details.njk` (46) | Custom | Questions repeated per commodity line |
| identification | `commodities/identification.njk` (66) | Custom | Per-line cards, date picker |
| port-of-entry | `transport/port-of-entry/port-of-entry.njk` (75) | Custom | Autocomplete, date picker, arrival window |
| transit-countries | `transport/transit-countries/transit-countries.njk` (62) | Custom | Add-another with autocomplete |
| transporters | `transport/transporters/transporters.njk` (107) | Custom | Search, paged table |
| transporter-add | `transport/transporter-add/transporter-add.njk` (50) | Markdown | Radios, warning |
| commercial-transporter-details | `.../commercial-transporter-details.njk` (131) | Markdown | A `form` |
| private-transporter-details | `.../private-transporter-details.njk` (103) | Markdown | A `form` |
| accompanying-documents | `documents/template.njk` (190) | Custom | Upload to the CDP uploader, scan status polling, table of added documents. The hardest to fake |
| addresses | `addresses/template.njk` (51) | Custom | Party summary with per-party state |
| party-picker | `addresses/party-picker/party-picker.njk` (26) and `_address-picker.njk` (94) | Custom | Search, paged table of radios |
| party-edit | `addresses/party-edit/party-edit.njk` (120) | Markdown | A `form` |
| notification-view (check answers) | `check-answers/template.njk` (129) | Custom | Cards per section and per commodity line, scan errors |
| declaration | `declaration/template.njk` (64) | Markdown | Checkboxes and button |
| confirmation | `confirmation/template.njk` (50) | Markdown | Panel and body. Outstanding items become a placeholder |
| amend | `amend/template.njk` (19) | Custom | Summary list of the record |
| cancel-amend | `cancel-amend/template.njk` (15) | Markdown | Content and a button |
| delete-notification | `delete-notification/template.njk` (24) | Custom | Summary list of the record |
| notification-actions | none | Neither | POST handler only |

Germinal products: **7 markdown, 16 custom, 1 neither.**

### Both journeys

| Bucket | Plants | Germinal | Total |
| --- | --- | --- | --- |
| Markdown | 8 | 7 | 15 (34%) |
| Custom, ported template | 11 | 16 | 27 (61%) |
| Neither | 1 | 1 | 2 (5%) |

The markdown pages are the simple ends of the journey: yes or no questions, forms, declaration, confirmation. The pages designers most often change (commodities, origin, arrival, addresses, check answers) are custom.

Even a markdown page loses something. Its options come from a service, some copy is a function, and validation is code. A sync would bake those at the moment of copying.

## Copy: how much is data

| | Plants | Germinal |
| --- | --- | --- |
| `copy.en.js` files | 20 | 19 |
| English copy lines | 764 | 1,100 |
| Files with a function leaf | 8 | 8 |
| Files that import other modules | 0 | 3 |
| `copy.cy.js` files | 20 | 19 |
| Marked machine-draft Welsh | 19 | 14 |

A function leaf takes arguments the controller supplies, such as `arrivalDateOutOfRange(earliest, latest)` in germinal `feat/transport/copy/copy.en.js`. A reader can import the module and call the function with sample values, but cannot know the real arguments without the controller.

`copy-parity.test.js` and `copy-convention.test.js` in `src/server/app/` keep the two locales the same shape. A sync can rely on that.

## Germinal products is a fork, not a reuse

- Germinal features import nothing from `sets/live-animals/`. Its 18 feature folders are copies.
- 134 files differ between `sets/germinal-products/journeys/linear/features` and `sets/live-animals/journeys/linear/features` on the branch.
- Shared code lives in `src/server/app/` (engine, flow, bridge, lib, shared) and is common to both sets.
- So a sync per journey reads one set folder plus the shared `app/` layer. A change to the shared layer changes every journey at once.

## How often main changes

Merges to `main` (first-parent commits) from 10 September to 9 December 2026:

| Path | Plants | Live animals |
| --- | --- | --- |
| The set folder | 37 | 111 |
| Templates or copy in the set (screens change) | 15 | 62 |
| `flow.js`, `task-rows.js` or obligations | 6 | 19 |
| Shared chrome, components or client JS | 17 | 29 |
| `src/server/app` outside the sets | 34 | 73 |
| Services and stub data | 20 | 50 |

Plants set commits by ISO week, all commits: from 1 to 16 a week, busiest in week 49 (the current week).

Plants features touched most (all commits, non-test files): check answers (62 file changes), address-book picker (52), consignment contact (38), commodities (37), origin (35).

Design releases land as large single merges: "EUDPA-845: Design Release 2.1 — manage notifications" (#174 plants, #522 animals), "EUDPA-696: Design Release 2.1 overview and review" (#145, #484).

The plants set was created on 5 September 2026. It has 117 commits in all.

Germinal products: 70 commits to the set on its branch since 1 December 2026, in open pull request #529.

What this means for a copy taken from main:

- Live animals averaged about 5 screen-changing merges a week. Plants averaged about 1.
- So a copy of either is behind main on some screen within a week.
- Most changes touch controllers and tests, not screens. Only about 40% of plants set merges and 56% of live-animals set merges change a template or copy.
- Flow and obligations change far less often than screens.

## Facts that matter for a fresh copy from main

- **Page identity, order, sections and task rows** can be read by importing the set in-process, as the tests and `app/analysis/simulate.js` already do.
- **Branching** can be derived from gate metadata for top-level gates, not from per-line gates over service lists.
- **Words** can be read by importing each `copy.<locale>.js`. Function leaves need sample arguments.
- **Templates** can be copied as they are. They need the 5 search paths, the shared partials, 3 custom macros, the MoJ package and, for animals, 2 globals.
- **View models** cannot be copied. They are built in 1 to 6 controllers per feature, from engine state and services. This is the gap.
- **One possible seam:** every controller calls `h.view(view, context)`. Recording `(template, context)` pairs while a Playwright walkthrough drives the real app in stub mode would give a renderable snapshot of every screen, with real data, without reading controller code. I have not tried this.
- **The machine-readable spec does not help with freshness.** `set/spec/journey-spec.json` exists for plants only, is not read at runtime, and already disagrees with `flow.js` (8 sections against 5).
- **The real app's maturity marker** (`page.js` `maturity`) could tell a sync which pages are settled. Plants pages are all `exploring`; germinal pages are `detailing`. No page in either is signed off.

## Paths to start from

- `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/flow/flow.js`
- `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/flow/task-rows.js`
- `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/obligations/sections/arrival.js` (gate examples)
- `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/features/origin/` (a whole page)
- `trade-imports-plants-frontend/src/config/nunjucks/nunjucks.js` (render environment)
- `trade-imports-plants-frontend/src/server/app/shared/layout.njk`, `kit.js` (`kit.base` builds the common context)
- `trade-imports-plants-frontend/src/server/app/shared/copy.js` (locale seam)
- `trade-imports-plants-frontend/src/server/app/services/_capture/` (stub fixtures captured from reference data)
- `trade-imports-animals-frontend/src/server/app/sets/germinal-products/journeys/linear/flow/flow.js` (branch only)
- `trade-imports-animals-frontend/src/config/nunjucks/globals/globals.js`
