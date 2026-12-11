# Our real app: the plants frontend's journey platform

Notes on `trade-imports-plants-frontend` (the real high-risk plants service), read on `main` at `3ae5090` (30 November 2026).

`origin/main` has since moved to `af97af0` (8 December 2026). Those commits change logging and dependencies only: flow, task rows, obligations, platform flow code and `spec/` are unchanged (`git diff --stat 3ae5090 origin/main`).

Brief comparison with its twin `trade-imports-animals-frontend` at the end.

Purpose: say how pages, flow, words, validation and check your answers work, and how close it is to the content-driven model of `DEFRA/content-driven-prototype` (markdown pages plus a YAML flow).

All paths below are repo-relative. `app/` means `trade-imports-plants-frontend/src/server/app/`. `set/` means `app/sets/high-risk-plants/`. `features/` means `set/journeys/linear/features/`.

## Summary

- **A page is code, not content.** Each page is a feature folder of about 9 files: identity, controller, Nunjucks template, English and Welsh copy modules, binding, unit tests, copy test and a Playwright spec (`features/commodity-type/`).
- **The words live in JavaScript copy modules beside each page** (`features/<page>/copy/copy.en.js` and `copy.cy.js`), not in templates or locale files. English copy is about 9% of feature source (751 of 8,448 lines). With Welsh (760 lines) the words are about 18%.
- **There is no "next page" rule anywhere.** The journey is one page order (`set/journeys/linear/flow/flow.js`). Only pages in a hub task row are steps. A step is skipped when none of the answers it collects are owed. Branching comes from obligation gates (`set/obligations/sections/*.js`), not from routing.
- **Gates are declarative data.** Every gate helper attaches `.metadata` (`app/model/obligations/helpers/equals-gate.js`), so a tool can read "arrival time applies when commodity type equals potatoes" without running code.
- **Check your answers is hand-built per card** (`features/check-answers/view-model/index.js`, 327 lines). Two things are derived: each Change link target (from which page collects the obligation) and whether a card is unfinished (from the hub's task-row status). The cards, their rows and their order are written by hand.
- **Validation is Joi in each controller**, with messages from the page's copy (`app/lib/validate/index.js`, `features/commodity-type/controller.js`).
- **Maturity already exists as page data.** `page.js` carries `maturity` (`exploring`, `detailing`, `agreed`, `readyForLive`), shown in the phase banner (`app/page-maturity/`). Every plants page is `exploring`.
- **A structured journey spec already exists, but nothing reads it.** `set/spec/journey-spec.json` (283 KB) holds pages, widgets, values, labels, hints, error copy and Welsh titles. Code cites it in comments only.
- **Verdict: a content-driven view can be generated from the real app** for the simple question pages (6 of 13 flow pages), and partly for the rest. **Compiling markdown into the real app is only realistic for the words**, not the flow or the behaviour.

## The four layers

The platform splits generic machinery from one service's data (`app/docs/README.md`, `app/docs/architecture.md`).

| Layer | Where | What it holds |
| --- | --- | --- |
| L1 composition | `app/routes-high-risk-plants.js`, `app/routes.js` | Wires one set into the platform through `configure*` seams at boot |
| L2 platform | `app/engine`, `model`, `bridge`, `flow`, `services`, `lib`, `shared`, `analysis` | Set-agnostic: evaluation, state, flow algorithms, validation, page chrome |
| L3 obligations | `set/obligations/` | What the notification owes, with gates. No copy, no routes |
| L4 journey | `set/journeys/linear/` | Pages, controllers, templates, copy, page order, task rows, entry guard |

Dependency Cruiser enforces the boundaries (`.dependency-cruiser.cjs`, `npm run lint:arch`). L2 never imports a set.

The same platform runs two sets in the animals repo (`live-animals`, and `germinal-products` on a feature branch), which shows the L2/L3/L4 split is real.

## How a page is defined

### The feature folder

The smallest complete page is `features/commodity-type/`:

| File | What it does | Lines |
| --- | --- | --- |
| `page.js` | Identity: `{ id, slug, maturity }`. Imports nothing | 5 |
| `controller.js` | GET prefill, POST validate, commit, redirect. Exports `meta` and `routes` | 150 |
| `template.njk` | Extends `shared/layout.njk`, renders GOV.UK macros | 40 |
| `evaluation.js` | Binds the form field to the obligation object | 10 |
| `copy/copy.en.js` | Every English string | 40 |
| `copy/copy.cy.js` | The same shape in Welsh (machine draft) | 30 |
| `copy/copy.test.js` | Checks the copy leaves | — |
| `controller.test.js` | Unit tests for every rule | — |
| `commodity-type.fit.spec.js` | Playwright browser and axe test | — |

The whole feature is 270 lines of source. The largest features are the address-book picker (1,899), check answers (1,265) and commodities (1,188) (line counts of `features/*/`, tests excluded).

Across the journey: 19 English copy modules under `features/` (22 across the whole app, counting shared, page maturity and section captions), 21 templates, 22 Playwright feature specs, 8,448 lines of feature source and 15,245 lines of feature tests (`features/`).

### Page identity: `page.js`

```js
export const commodityTypePage = {
  id: 'commodity-type',
  slug: 'commodity-type',
  maturity: 'exploring'
}
```

(`features/commodity-type/page.js`)

- It imports nothing, so the controller and the flow can both import it without a cycle (`set/docs/features.md`, "Page identity").
- Optional keys: an authored `gate` (a function of scope) and `subPage: true` for a page reached only from the page that opens it.
- The controller spreads it into `meta` and adds `collects`, the obligation names the page owns: `export const meta = { ...page, collects: ['commodityType'] }`.

There are 19 `page.js` files holding 20 page identities: `features/commodities/page.js` holds both the list and the details sub-page. Every one is `maturity: 'exploring'` (grep of `features/*/page.js`).

No plants `page.js` sets an authored `gate`. Every plants page's scope is derived from what it collects.

### Maturity

- Levels and tag colours: `app/page-maturity/levels.js` (exploring orange, detailing purple, agreed teal, readyForLive green).
- The banner reads the level from the route: `kit.pageRoutes()` puts the page on each route's `app.page`, and `pageMaturityContext()` reads `request.route.settings.app.page` (`app/page-maturity/page-maturity.js`).
- On by default, switchable with `PAGE_MATURITY_BANNER_ENABLED` (`src/config/config.js`, `pageMaturityBanner`).
- `agreed` and `readyForLive` mean signed off. The matching openspec page spec must carry the same level, and each scenario a `**Signed off**: <date>` line (workspace `.claude/rules/signed-off-pages.md`).

This is our nearest thing to their `handoff: <date>` line. Ours is a level on the page in code. Theirs is a date in `journey.yaml` with a git-derived "changed since handoff" tag.

### Controller pattern

Every collecting controller does the same five steps (`set/docs/add-a-page.md` step 3, `app/docs/validation.md`):

1. Read raw payload values.
2. Validate with a Joi schema built from `app/lib/validate/` factories, with messages from copy.
3. On error, re-render with status 400 and the raw values.
4. Commit the cleaned values with `state.commit()`, inside `kit.recoverableSave()`.
5. Redirect to `kit.nextTarget(request, page, committed.scope)`.

`kit.pageRoutes(page, { get, post })` builds the GET and POST route pair (`app/shared/kit.js`).

Shared chrome comes from `kit.base(title, { backLink, journey, page })`: the layout, page title, section caption, concurrency token, status strip and shared copy.

The pattern is uniform, but each controller is hand-written. Commodity type also removes commodity lines a new type does not allow, logs it, and redirects to the list (`features/commodity-type/controller.js`, `keepLinesAllowedBy`). That kind of side effect is why a page is code.

### Templates

- One `template.njk` per page, extending `shared/layout.njk`.
- Only GOV.UK and MoJ macros, no custom CSS (`set/docs/add-a-page.md` step 4).
- Two Nunjucks roots: `app` for shared views, `app/sets` for journey views (`src/config/nunjucks/nunjucks.js`).
- Strings come in as `copy.<leaf>`. The template holds no words of its own.
- Shared partials: `shared/error-summary.njk`, `shared/save-actions.njk` (the page's buttons), `shared/section-caption.njk`.

### Registration: what a new page must touch

A new question page touches about 20 files (`set/docs/add-a-page.md` steps 1 to 9):

| Where | Why |
| --- | --- |
| `features/<page>/` (9 files) | The page itself |
| `set/obligations/sections/<area>.js` | The obligation |
| `set/obligations/index.js` | Re-export and add to the manifest array |
| `features/evaluation.js` | Register the binding bundle |
| `features/index.js` | Add `meta` to `dispatchPages`, `routes` to `allRoutes` |
| `set/journeys/linear/flow/flow.js` | Place the page in the page order |
| `set/journeys/linear/flow/task-rows.js` | Place it in a hub task row |
| `set/journeys/linear/flow/section-captions/` | Caption, or list it as bare |
| `features/hub/copy/` and tests | Only if it adds a task row |
| `features/check-answers/view-model/` and copy | Its summary rows |
| `app/contract.test.js` | A valid POST case (manual table) |
| `app/services/persistence/records/notification-mapper/` | Only if the backend has a field for it |

Three boot guards make the obligation, the page and its binding land together, or the server will not start (`set/docs/README.md`, "Adding the first obligation is a three-part change"):

1. `buildDispatch` throws for an obligation no page collects.
2. The fulfilment registry throws for a leaf obligation no feature binds.
3. The binding must import the very object the manifest exports.

The workspace `frontend-change` skill follows these recipes as scripts.

## Flow: page order, gates and task rows

### One page order, no next rules

`set/journeys/linear/flow/flow.js` lists sections of page identities in order:

| Section | Pages |
| --- | --- |
| start | dashboard |
| about-the-consignment | commodity-type, commodities, commodity-details, origin |
| arrival-and-destination | arrival-status, arrival-details, place-of-destination |
| consignment-parties | consignor-select, identification-numbers, consignment-contact-select |
| review (gate: `scope.readyForCheckYourAnswers`) | check answers, declaration, confirmation |

Save and continue goes to the next page in that order that applies (`app/flow/navigation.js`, `nextStepLanding()`):

- Only steps count. A step is a page that sits in a hub task row and is not `subPage: true` (`app/flow/navigation.js`, `isStep`). So the dashboard, check answers, declaration and confirmation are never a Save and continue target, and commodity details (a sub-page reached from the list) is skipped.
- A step applies when its authored `gate` passes, or else when at least one obligation it collects is in scope (`app/flow/gates.js`, `pageAppliesTo()`).
- If the next page needs a missing earlier required answer, it lands on the page that asks for it instead (`app/flow/prerequisites.js`).
- Past the last step it falls back to check your answers (`app/shared/kit.js`, `nextPagePath()` inside `nextTarget()`).
- "Save and return to overview" posts `exit=hub` and goes to the hub instead (`kit.hubExitTarget()`).

So "potatoes skip arrival status" is not a rule on the commodity type page. It is the arrival status obligation being out of scope for potatoes, which makes the arrival status page not apply.

The docs say it plainly. The set recipe says the journey flow gets "no routing targets: where Save and continue goes comes only from the page order" (`set/docs/add-a-page.md`, step 5). The platform guide says a valid Save and continue "goes to the next page in the journey's one page order that applies" (`app/docs/flow-and-gates.md`, "Navigation and status").

Controllers still redirect on their own for loops and side effects, outside the page order:

- commodity type goes to the commodities list when a new type removed lines (`features/commodity-type/controller.js`, `listHrefAfterTypeChange`)
- the commodities list and details pages loop between each other (`features/commodities/list/list.controller.js`, `details/details.controller.js`)
- check answers goes to declaration, and declaration to confirmation (`features/declaration/controller.js`)

These are fixed in code, not conditional "next" rules on answers.

### Obligations and gates

An obligation is copy-free data (`app/docs/obligation-model.md`):

```js
export const arrivalTime = {
  id: '0d05c100-…',
  name: 'arrivalTime',
  status: 'mandatory',
  applyTo: equalsGate(commodityType, 'potatoes',
    { inScope: true, status: 'mandatory', reasons: [...] },
    { inScope: false })
}
```

(`set/obligations/sections/arrival.js`)

- 25 obligations across 7 section files (`set/obligations/index.js`).
- Collections use `within`: commodity lines are a group with `requires: { minEntries: 1 }`, and per-line fields name it in `within` (`set/obligations/sections/commodity.js`).
- Per-line fields are gated by category through `allowListed(category, () => categoriesRequiring(name))`, where the list comes from a set-owned service at run time (`set/services/commodities/index.js`).
- A gate out of scope purges the stored answer, so changing commodity type drops potato-only answers.
- `assertObligationPurity()` refuses display keys (title, label, hint, options) in obligations at boot (`app/obligation-purity.js`, `app/model/no-display-keys.js`).

Gate helpers (`app/model/obligations/helpers/index.js`): `equalsGate`, `includesGate`, `presentGate`, `alwaysInScope`, `matches`, `allowListed`, `notInUnionOf`, `anyAllowListed`, and `branchedGate` as the escape hatch.

Each returns a function with `.metadata`, for example `{ gateType: 'equalsGate', obligationId, value, whenTrue, whenFalse }` (`helpers/equals-gate.js`). This is what makes the flow machine-readable.

Limits on that:

- `branchedGate` stores `predicateMeta: null` when the author gives none, so its condition is opaque (`helpers/branched-gate.js`). Plants uses no `branchedGate` today.
- `allowListed` lists are lazy: the values come from a service call at run time (`helpers/internals/build-gate.js`, `.metadata.values` getter).
- Page-level `gate` and section `gate` functions carry no metadata. The review section's gate is `scope.readyForCheckYourAnswers`, a plain function (`flow.js`).

Plants uses 5 `equalsGate`, 2 `includesGate` and 1 `allowListed` (grep of `set/obligations/sections/`).

### Task rows and the hub

`set/journeys/linear/flow/task-rows.js` groups pages into 7 hub rows: commodities, origin, arrival, destination, consignor (conditional), identification numbers, contact.

- Task rows decide hub layout and readiness to submit.
- They also decide which pages are steps: a page in no task row is never a Save and continue target (`app/flow/navigation.js`, `isStep`). Within the steps, order comes from `flow.js`, not from the rows.
- Row status is derived from the obligations its pages collect (`rowStatus()` via `app/bridge/status/`).
- The hub controller builds `govukTaskList` groups from the flow sections, with five statuses: completed, in progress, not yet started, optional, cannot start yet (`features/hub/controller.js`).
- A conditional row that is not applicable is hidden. A row whose gate fails shows "Cannot start yet".

### Back links: the trail

Back never uses the session. A `trail` query parameter carries where the trader came from, newest last, up to 40 places (`app/shared/trail.js`, `app/docs/flow-and-gates.md`, "Where Back goes").

- `kit.trailBackLink(request, { fallback })` reads it.
- `kit.pushTrail()` adds a page when moving on. `kit.carryTrail()` keeps it on a round trip.
- A `?return=<slug>` marker brings a sub-page back to the page that opened it, checked against an allowed list.

### Entry guard

`set/journeys/linear/flow/entry-guard.js` sends any notification with no saved user answer to `commodity-type`, so a journey URL alone cannot open a mid-journey page (`set/docs/README.md`, "Gates on the first journey-page increment").

## Where the words live

| Kind of words | Where |
| --- | --- |
| A page's title, legend, hints, option labels, errors | `features/<page>/copy/copy.en.js` and `copy.cy.js` |
| Words several pages share (buttons, save actions, validator defaults) | `app/shared/copy.en.js`, `copy.cy.js` |
| Section captions | `set/journeys/linear/flow/section-captions/copy/` |
| Hub groups, row titles and hints, statuses | `features/hub/copy/` |
| Check your answers row labels and value labels | `features/check-answers/copy/` |
| Maturity banner text | `app/page-maturity/copy/` |
| Fixed link destinations (feedback address) | `app/shared/layout.njk` |

How copy works:

- `copyFor({ en, cy })` picks a locale and falls back to English. No language toggle is wired, so every page resolves English today (`app/shared/copy.js`).
- Option values come from services, labels from copy keyed by value: `copy.typeLabels[value]` over `commodities.commodityTypes()` (`features/commodity-type/controller.js`). This matches their label and value split.
- Some leaves are functions so a number is written once: `typeHints.potatoes(days)` takes the timing window from `features/timing-windows.js` (`features/commodity-type/copy/copy.en.js`).
- Some copy is keyed by state: `dateLabels` has one label for potatoes, not yet arrived and already arrived (`features/arrival-details/copy/copy.en.js`).
- A feature owns its words. When two pages show the same string, each holds its own copy and its test checks it against the source (`set/docs/features.md`, "Copy and templates").
- The exception: check answers imports the arrival details and place of destination copy modules directly (`features/check-answers/view-model/index.js`, lines 18 to 21).
- Every Welsh file is a machine draft awaiting translator sign-off. 21 of the 22 `copy.cy.js` files say so in a header. The dashboard's has no header, but `set/docs/copy-status.md` says it is a machine draft too.

Tests that guard copy:

| Test | What it enforces |
| --- | --- |
| `app/copy-convention.test.js` | Every templated feature has `copy/copy.en.js`, `copy.cy.js` and `copy.test.js`, and every leaf is a non-empty string or function |
| `app/copy-parity.test.js` | English and Welsh have the same shape, and no leaf is identical in both unless allow-listed |
| `features/<page>/copy/copy.test.js` | The page's own leaves |

`set/docs/copy-status.md` lists which pages' copy is provisional and where each string came from. All of it is provisional.

Much of that copy was copied by hand out of `journey-spec.json` (for example `pages[arrival-status].provisionalCopy`, `obligations[arrivalDate].input.labelByState`), so the spec is where the words started even though no code reads it.

## Validation

- `app/lib/validate/index.js` exports `validate(schema, payload)` and Joi factories: `requiredText`, `requiredOneOf`, `requiredMaxText`, `requiredEmail`, `postcode`, `ukPhone`, `requiredIntegerInRange`, `requiredDateTextInRange`, `requiredTime` and others.
- `validate` returns `{ value, errors }`. `errors` is a flat `{ fieldId: message }` map, first message per field (`app/docs/validation.md`).
- The field name, input id and error key are the same, so `kit.errorSummary()` links focus the control.
- Messages are passed in from the page's copy: `requiredOneOf('commodityType', commodities.commodityTypes(), copy.errors.commodityType)`.
- Save rules and completion rules are separate. Joi blocks a bad save. Obligation status and `requires` decide completeness for the hub and submission.
- Date bounds are journey policy kept beside the feature, for example `features/arrival-details/arrival-bounds.js`.

Their model is close in spirit: an `errors:` map keyed by situation (`required`, `invalid`, `min`). Ours is keyed by field, then by situation where there is more than one (`errors.arrivalDate.required`, `.invalid`, `.inFuture`).

## Check your answers

`features/check-answers/` is the biggest single page after the picker (1,265 lines).

- `view-model/index.js` builds cards by hand: commodity cards (one per line), party cards (name and address with an "Edit details" link), and section rows.
- `view-model/rows/change-link.js` derives each Change link from the obligation: `pagePath(journeyId, slugOfPage(pageOfObligation(obligationId)))`, carrying the trail.
- Stored codes are shown through copy lookups (`copy.typeLabels[...]`, `copy.statusLabels[...]`), never retyped.
- Unfinished cards come from the same `rowReady` predicate the hub uses, so "no unfinished card" and "ready to submit" always agree (`view-model/incomplete-cards.js`). The card-to-task-row map itself, `REVIEW_CARDS`, is a hand-written list.
- Change targets and unfinished status are the derived parts. Which rows a card shows, their order and their value formatting are code.
- The same page serves a draft, an amendment and a submitted (read-only) notification (`view-model/view-header.js`).

Their check answers rows are YAML in the page file (`key`, `value`, `change`, `when`). Ours could be described that way for simple rows, but the cards, parties and per-line commodities are code.

## Other journey truth

### `set/spec/journey-spec.json`

A 283 KB machine-written journey spec, output of the requirements distil that fed the build. Top-level keys: `specVersion`, `journey`, `sections`, `obligations`, `fieldGroups`, `behaviours` (98), `sources`.

Per page: `id`, `slug`, `title`, `titleCy`, `collects`, `pattern`, `caption`, `taskRow`, `hubGroup`, `shape`, `conditionalFields`, `saveActions`, `provisionalCopy`, long ruling notes, and how it relates to the animals page.

Per obligation: `input.widget`, `input.values`, `valueLabels`, `valueHints`, `label`, `hint`, `errorCopy`, legal provenance.

Page patterns it names: `single-question` (4), `multi-field` (2), `address-picker` (2), `collection-list`, `collection-entry`, `CYA`, `declaration`, `confirmation`, `hub`, `dashboard`.

Status: **not read by any code or test.** Copy modules and obligations cite it in comments only (grep of `journey-spec.json` across `src`, `test`, `fit`, `scripts`). It was last changed on 30 November 2026 (`git log`), but nothing keeps it in step with the code. Its section split (8 sections) already differs from `flow.js` (5 sections).

Beside it: `decisions.json`, `conflicts.json`, `panel/rulings.json`, `backlog-extras.json` (rulings and their history).

### `openspec/specs/plants/` (workspace repo)

28 behaviour specs, of which 14 are page specs under `journey-pages/` (one per page), 7 under `journey-obligations/`, and the rest cross-cutting (flow, captions, page titles, dashboard, lifecycle, addresses, sign-in).

- Each page spec has a `**Maturity**:` line, requirements with `REQ-PLANTS-…` ids and Given/When/Then scenarios with `SCN-PLANTS-…` ids (`openspec/specs/plants/journey-pages/commodity-type/spec.md`).
- Each has a `coverage.json` linking scenarios to the tests that prove them (`openspec/coverage/plants/journey-pages/commodity-type/coverage.json`).
- It quotes some copy ("Select what you are importing") but is behaviour, not content. It is the contract for sign-off.

So the real app has three descriptions of one journey: the code, `journey-spec.json` (stale) and openspec (maintained, behavioural).

## Run modes

- `STUB_MODE` swaps the address book, backend and reference data for stubs and signs a local session. Refused in production (`src/server/common/services/mode.js`, `src/config/config.js` `stubMode`, `app/docs/services.md`).
- This is what lets the plants prototype run the real code standalone.
- `npm run dev` runs the app. `npm run test:fit:features` runs Playwright feature specs (`package.json`).

## Tools that already read the journey as data

| Tool | What it does |
| --- | --- |
| `app/analysis/simulate.js` | Given an answers object, returns the ordered page ids whose gates pass |
| `app/analysis/flow-reachability/` | Proves every in-scope obligation has an owning page that is reachable |
| `app/model/analysis/reachability/` | Checks the gate dependency graph and synthesises answers that open each gate |
| `app/flow/dispatch.js` | Indexes page, slug and obligation owner, used for Change links |

The designer-prototyping service map design already relies on this: it plans to install the set in-process, walk answer states and ask the real navigation where each page goes (`workareas/shared/designer-prototyping/service-map/design.md`, section 0). It is design only.

## How close is it to the content-driven model?

### Concept map

| Content-driven (`content/README.md` in DEFRA/content-driven-prototype) | Our real app | Match |
| --- | --- | --- |
| `pages/<id>.md`: frontmatter settings plus markdown body | `features/<id>/` folder: `copy.en.js` plus `template.njk` plus controller | Words: close. Layout: no |
| `type: radios` and other page types | No page type. Each template is hand-written, but `journey-spec.json` names a `pattern` per page | Partial |
| `options` with `label` and `value` | Values from a service, labels in copy keyed by value | Close |
| `errors: { required, invalid, … }` | `copy.errors.<field>[.<situation>]`, used by Joi in the controller | Close |
| `hint`, `caption`, `button` | Copy leaves, section caption map, `shared/save-actions.njk` | Close |
| Markdown body blocks (`:::inset`, `:::details`, `:::warning`) | GOV.UK macros written in each template | No |
| `{{ answer }}` in copy | Copy functions with arguments, called from the controller | Partial |
| `journey.yaml` `pages` list and `start` | `flow.js` sections, in order | Close |
| `next` rules with `when: { key, equals }` | No next rules. Linear order plus obligation `applyTo` gates | Different model, same effect for simple branches |
| `guard` | Derived prerequisites (`prerequisites.js`) and the entry guard | Derived, not authored |
| `session` keys | Obligations (`name`) and canonical state in the backend | Close in naming |
| `back` rules | The trail, computed from how the trader arrived | Different |
| `check-answers` page with `rows` | Hand-built cards, derived Change links | Partial |
| `handoff: <date>` | `maturity` in `page.js`, `**Signed off**` dates in openspec | Same purpose, different mechanism |
| `page~b.md` copy variants | None | No |
| `preview.data`, scenarios | Test fixtures (`set/journeys/linear/test-support.js` `COMPLETE_NOTIFICATION`), and one seed file, `set/journeys/linear/flow/fixtures/happy-path.json`, read by the journey smoke test and the Lighthouse seeding script (`fit/journey-smoke.fit.spec.js`, `scripts/lighthouse/seed-notification.js`) | Test and tooling only |
| Task list | `task-rows.js` and the hub | They have none in the README's page types |
| Add another (collections) | Commodities list and details, `within` groups | No page type for it in the content-driven README. `nrf-prototypes` builds one as a `type: custom` page with a hand-written view (`content/assume-liability-1/pages/liable-people-check.md`, `app/views/assume-liability-1/liable-people-check.html`) |
| Hooks (`load`, `process`) | Controllers | Code either way |

### Generating a content-driven journey from the real app

Possible, and most of the data is already structured. A generator would import the set in-process, as the tests do, rather than parse files:

| Output | Source in the real app | Difficulty |
| --- | --- | --- |
| Page list and order | `flow.js` sections, `page.js` identities | Easy |
| `type` per page | Not in code. Take `pattern` from `journey-spec.json`, or infer from the template's macro | Medium |
| Heading, hint, option labels, errors | Each `copy.en.js`, imported | Easy for strings |
| Option values | Service calls such as `commodities.commodityTypes()` under `STUB_MODE` | Easy |
| Function copy (`typeHints(days)`) | Call it with the constant the controller passes | Medium: needs each call's arguments |
| State-keyed copy (`dateLabels`) | One page per state, or a copy variant per state | Medium |
| `next` rules | Walk the page order. For each later page, turn its obligations' gate `.metadata` into `when:`. `equalsGate` → `equals`, `includesGate` → `in` | Medium for top-level gates |
| Per-line gates (`allowListed` on a service list) | Resolve the list at generation time | Hard |
| Check your answers rows | Labels from check-answers copy, `change` from `pageOfObligation` | Medium for simple rows, hard for cards |
| Hub, pickers, collections, amend, delete, dashboard | Bespoke behaviour | Would be `type: custom` or hooks |
| `handoff` | `maturity` and openspec signed-off dates | Easy, once pages are signed off |

Rough coverage of the 13 flow pages:

- **Generates cleanly (6):** commodity type, origin, arrival status, identification numbers, declaration, confirmation (patterns `single-question`, `multi-field`, `declaration`, `confirmation`).
- **Generates with work (1):** arrival details (state-keyed labels, potato-only fields, a type-ahead).
- **Needs custom pages or hooks (6):** commodities list, commodity details, the three address-book pickers, check answers. Plus the off-flow hub and dashboard.

The model gap matters more than the page gap. Their flow is per-page `next` rules. Ours is per-obligation scope. A generator can always produce `next` rules from our model. The reverse is not mechanical.

### Compiling content-driven files into the real app

| Part | Could it compile in? | Why |
| --- | --- | --- |
| Words (heading, hint, labels, errors) | Yes | Copy modules are plain nested objects. A page `.md` could be loaded as the copy, or generate `copy.en.js`. The copy tests would still apply |
| Welsh | Only with a parallel `.cy.md` per page | Parity is enforced. Their format has no Welsh |
| Simple page markup | Partly | A template per `type` would replace hand-written templates for single-question pages. Recipes already make these near-identical |
| Flow | No, not mechanically | A `next` rule says where to go. Our model needs what is owed and when. A narrow subset (`when: { key, equals }` → `equalsGate`) maps, but someone must still decide which obligation the condition gates |
| Validation | Partly | `errors` keys map to Joi factories for simple types. Date windows, service lists and cross-field rules stay code |
| Check your answers | Partly | Simple rows yes. Cards, parties and lines no |
| Engineering guarantees | No | Bindings, contract tests, axe checks, Playwright specs and the openspec link are code and test work the recipes describe |

### The realistic middle

Words are the part that can move between the two worlds safely:

1. **Copy as markdown in the real app.** Replace each feature's `copy.en.js` with a `copy.en.md` (frontmatter leaves plus a body), loaded by a small loader into the same object shape. The parity and convention tests keep working. Designers and content designers edit words in the real app's own files.
2. **A generated content-driven view of the real app.** A script that installs the set in-process, reads `flow.js`, `page.js`, copy and gate metadata, and writes `journey.yaml` plus `pages/*.md` for the simple pages. That gives the UCD team a faithful starting copy of today's service in their format.
3. **Handoff by maturity.** Map their `handoff:` date to a page's `maturity: 'agreed'` plus the openspec signed-off date. Our signed-off check in the build loop already notices changes after sign-off.

## Things that look stale or surprising

- `app/docs/README.md` says "The high-risk-plants set above it is empty, so everything these guides describe is live code that currently runs over nothing". The set now has 19 pages and 25 obligations.
- `set/docs/add-a-page.md` says the three registration modules "do already exist, empty". They are full.
- `set/docs/README.md` says "`FLOW_ONLY_KEYS` is empty". `flow.js` has `['declaration']`.
- `set/docs/README.md` says "The dashboard is the only captioned section so far". `section-captions/index.js` captions the dashboard, about the consignment and more.
- `set/docs/add-a-page.md` step 6 says a task row "does not change where Save and continue goes". The code and `app/docs/flow-and-gates.md` say a page in no task row is not a step, so it is never a Save and continue target. The same step 6 also says this a paragraph earlier, so the recipe contradicts itself.
- `journey-spec.json` has 8 sections. `flow.js` has 5. Nothing checks one against the other.
- Every plants page is `exploring`. No plants page is signed off, so no handoff signal exists yet.
- The Welsh is all machine draft, and no language toggle is wired (`app/shared/copy.js`).
- The section-map design names `flow/run.js` and `RUN_STEPS`. Neither exists on plants `main` today (`set/journeys/linear/flow/` holds `flow.js`, `task-rows.js`, `entry-guard.js`, `notification-action-slugs.js`, `section-captions/`, `fixtures/` and their tests).

## The animals twin, briefly

`trade-imports-animals-frontend` runs the same platform (same `app/` layers, docs and recipes). The checkout is on `feat/EUDPA-854-design-release-2-1-germinal-products`.

| | Plants | Animals |
| --- | --- | --- |
| Sets | `high-risk-plants` | `live-animals` on `main`; `germinal-products` on the feature branch |
| Page maturity | 20 page identities, all `exploring` | 11 `agreed`, 34 `detailing`, 2 `exploring` (both sets, feature branch). On `origin/main`, live animals alone: 11 `agreed`, 13 `detailing`, 1 `exploring` |
| Signed-off pages | None | 6 live-animals features with `agreed` pages: transport, additional details, commodities, import reason, documents, origin |
| Shared journey copy | Per-feature only | Adds a `journey-copy` feature holding words several pages show (`sets/live-animals/journeys/linear/features/journey-copy/`) |
| Extra features | — | documents, transport, cph-number, permanent-address, import-reason, a `validation-coverage.test.js` |

The plants engine is a port of the animals engine, synced to a stated commit range (`set/docs/README.md`, "Engine sync"). So any content layer built for plants would serve animals and germinal products too.

## Paths to start from

- Platform guides: `trade-imports-plants-frontend/src/server/app/docs/README.md`
- Set guide and recipes: `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/docs/`
- Smallest page: `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/features/commodity-type/`
- Page order: `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/journeys/linear/flow/flow.js`
- Obligations: `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/obligations/`
- Gate metadata: `trade-imports-plants-frontend/src/server/app/model/obligations/helpers/`
- Journey spec: `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/spec/journey-spec.json`
- Behaviour spec: `openspec/specs/plants/` (workspace repo)

## Added by the checker

### Save and continue: what decides a step

| Rule | Where |
| --- | --- |
| The page sits in a hub task row | `app/flow/navigation.js`, `isStep`, `belongsToTaskRow` |
| The page is not `subPage: true` | same |
| The page applies: its gate, else something it collects is in scope | `app/flow/gates.js`, `pageAppliesTo()` |
| A missing required earlier answer redirects to the page that asks for it | `app/flow/prerequisites.js`, `earliestMissingAnswerPage()` |

So a generator that writes `next` rules must take task-row membership into account, not only `flow.js` order and gate metadata.

### Copy: the share of words

| Measure | Lines |
| --- | --- |
| English copy modules under `features/` | 751 |
| Welsh copy modules under `features/` | 760 |
| All non-test feature source (`.js` and `.njk`) | 8,448 |
| Of which test-support and fixture files | 1,071 |
| Feature tests (`*.test.js`, `*.spec.js`) | 15,245 |

Words in both languages are about 18% of feature source, or about 20% once test-support files are left out.

### Copy guards cover only templated features

`app/copy-convention.test.js` requires a `copy/` folder only for feature folders that contain a `.njk` file. A feature with no template is not checked.

### Behaviour spec maturity matches the code

- Plants: all 14 page specs say `**Maturity**: exploring` (`openspec/specs/plants/journey-pages/*/spec.md`).
- Across every domain: 11 `agreed`, 26 `detailing`, 14 `exploring`. The `**Signed off**` lines sit only in live-animals specs.

### Their add-another is custom code too

`content-driven-prototype` has no task-list or add-another page type (`content/README.md`, "Settings by page type"; no `govukTaskList` or `add-another` anywhere in `app/` or `content/`).

`nrf-prototypes` builds add-another as `type: custom` with a hand-written view and `text:` strings in frontmatter (`content/assume-liability-1/pages/liable-people-check.md`). So for collections both models fall back to code; theirs keeps the strings in content.

### Registering a page: one guard is not automatic

`app/contract.test.js` is a manual table. A new controller missing from it does not fail the suite (`set/docs/add-a-page.md`, step 9). The three boot guards catch a missing obligation, binding or `collects`, but not a missing contract case.
