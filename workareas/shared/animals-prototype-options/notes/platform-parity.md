# Platform parity: animals-frontend against plants-frontend

Can one codebase host both the `live-animals` set and the `high-risk-plants` set?
This note compares the shared journey platform in the two frontends and
measures how far apart they are.

Snapshots read (fresh clones of `main`, read-only, in the session scratchpad):

| Repo | HEAD | Date | Commits | First commit |
|---|---|---|---|---|
| trade-imports-animals-frontend | `c4f43d44` | 2026-12-01 | 565 | 2026-03-02 |
| trade-imports-plants-frontend | `3ae5090` | 2026-11-30 | 231 | 2026-09-04 |
| trade-imports-plants-prototype (for context) | `2a34ca0` | 2026-11-27 | | |

The methods were `diff -rq`, `cmp`, `git diff --no-index --no-renames --numstat`
and `git log --since=60.days`. The working files are in
`/private/tmp/claude-501/-Users-samfarrington-git-defra-trade-imports-workspace/f5e1a2d4-cd3e-4332-82eb-8a1c9ef62283/scratchpad/parity/`
(`buckets.txt`, `files.txt`, `prod-diff.txt`, `numstat.txt`).

## Short answer

- **The platform is built to host several sets.** Running two sets in one
  process is a written, tested contract in both repos: the eight per-set
  `configure*` seams, AsyncLocalStorage set context, `co-residency.test.js`
  with a `test/fixtures/second-set.js` fixture, `no-set-singletons.test.js`
  and a stub store keyed by set. See
  `src/server/app/docs/add-a-set.md` → "The co-residency contract". The
  plants prototype already uses it: it mounts four sets in one process
  (`high-risk-plants`, `plants-working`, `routing`, `sample-journey`) through
  `src/server/prototype-sets/index.js`, with a chooser at `/`. Nothing in the
  architecture stops a `live-animals` set from mounting next to them.
- **The two copies of the platform have drifted far apart.** Each set
  compiles only against its own repo's version. Outside `sets/`, only **220 of
  458 shared files are byte-identical (48%)**. 118 production files differ, by
  2,905 changed lines. Animals has **108 platform files plants lacks** (7,959
  lines), and plants has 12 that animals lacks (511 lines).
- **What the live-animals set needs from the platform** (production code
  only): it imports 56 platform modules. 10 are identical in plants, **28
  differ** and **18 do not exist** in plants. The high-risk-plants set imports
  37: 12 identical, **24 differ** and 1 missing in animals.
- **The differences are mostly API changes, not just wording.** Several
  shared modules export different names in each repo (table below), and some
  shared functions take different arguments: `requiredOneOf`'s message option
  is `only` in animals and `unknown` in plants. Both repos were given the same
  features separately and implemented them differently.
- **Hosting both sets needs a platform convergence first.** Animals'
  platform is broadly the larger of the two: it has more services, more helper
  functions and newer flows such as copy-as-new carrying answers and the
  save-choice trail. So the cheapest single platform is **animals' platform
  plus the plants-only additions, with the plants set ported onto it**, not
  the other way round. I infer this from the export and file counts. I have
  not tried the port.
- **Keeping one merged platform in step:** both repos change their platform
  every week. Over the last 60 days, animals made 61 platform commits and
  plants 50, in 2 to 14 commits a week each. 21 commit subjects appear in
  both repos, and 19 ticket keys (for example EUDPA-690/691/692/696/720/774/845,
  the Design Release 2.1 work) touched the platform in both. So platform
  changes are already copied by hand between the two repos, and the copies
  come out different. A merged platform is not new work that a sync would
  create. It would end work that is already being done twice.

## 1. Divergence, by area

Areas are under `src/` (`app/*` = `src/server/app/*`). "Differ" means a file
with the same path in both repos but different content, and "lines" counts the
added plus deleted lines between the two versions.

| Area | Animals files | Plants files | In both | Identical | Differ | Lines changed | Only in animals (files/lines) | Only in plants (files/lines) |
|---|---|---|---|---|---|---|---|---|
| app/engine | 39 | 35 | 34 | 13 | 21 | 1,941 | 5 / 227 | 1 / 104 |
| app/flow | 8 | 7 | 7 | 3 | 4 | 64 | 1 / 72 | 0 |
| app/model | 73 | 67 | 67 | 35 | 32 | 4,256 | 6 / 184 | 0 |
| app/shared | 23 | 23 | 23 | 7 | 16 | 1,816 | 0 | 0 |
| app/lib | 16 | 12 | 12 | 4 | 8 | 604 | 4 / 345 | 0 |
| app/bridge | 41 | 38 | 37 | 19 | 18 | 1,812 | 4 / 235 | 1 / 64 |
| app/services | 147 | 90 | 86 | 30 | 56 | 3,877 | **61 / 4,916** | 4 / 115 |
| app/page-maturity | 10 | 10 | 10 | 7 | 3 | 407 | 0 | 0 |
| app/analysis | 7 | 7 | 7 | 6 | 1 | 2 | 0 | 0 |
| app/auth | 2 | 2 | 2 | 0 | 2 | 27 | 0 | 0 |
| app/docs | 16 | 16 | 16 | 1 | 15 | 1,040 | 0 | 0 |
| app top-level files (`*.test.js`, `routes*.js`, purity/completeness) | 15 | 15 | 14 | 3 | 11 | 1,886 | 1 / 107 | 1 / 102 |
| server/common | 84 | 73 | 69 | 50 | 19 | 465 | 15 / 674 | 4 / 125 |
| server/auth, router.js, server.js | 8 | 9 | 8 | 3 | 5 | 78 | 0 | 1 / 1 |
| server/health | 3 | 3 | 3 | 3 | 0 | 0 | 0 | 0 |
| auth (OIDC) | 23 | 23 | 23 | 17 | 6 | 142 | 0 | 0 |
| plugins | 4 | 4 | 4 | 3 | 1 | 95 | 0 | 0 |
| client (common, javascripts, stylesheets) | 36 | 26 | 26 | 11 | 15 | 287 | 10 / 1,145 | 0 |
| config (+ nunjucks) | 7 | 6 | 6 | 1 | 5 | 235 | 1 / 54 | 0 |
| **All outside `sets/`** | **566** | **470** | **458** | **220** | **238** | **19,034** | **108 / 7,959** | **12 / 511** |
| app/sets | 499 | 294 | 0 | n/a | n/a | n/a | 499 / 72,175 | 294 / 38,927 |

How the 238 differing files split:

- production code (`.js`, `.njk`, `.scss`): **118 files, 2,905 lines**
- tests and test support: 103 files, 14,947 lines. The largest is
  `model/obligations/evaluator.test.js` at 1,513 lines, and test fixtures are
  written around each repo's own set
- docs (`*.md`): 17 files, 1,182 lines

The production files with the most changed lines are:
`model/analysis/reachability/witness/synthesise.js` (248),
`shared/kit.js` (192), `lib/validate/validators.js` (129),
`bridge/collection-complete.js` (89), `services/address-book/client.js` (89),
`bridge/scope.js` (82), `engine/journey.js` (75),
`bridge/status/completeness/invariants.js` (72) and `src/config/config.js` (70).
The full list is in `prod-diff.txt`.

Build and tooling:

- `package.json`: the runtime `dependencies` are the same apart from
  `govuk-frontend` (`6.6.0` pinned in animals, `^6.6.0` in plants). Animals
  adds the dev dependencies `lint-staged` and `mongodb`. The scripts differ in
  set names, ports, and animals' `pre-push` hook against plants' `pre-commit`
  hook.
- `webpack.config.js`: animals adds one entry,
  `documents: sets/live-animals/journeys/linear/features/documents/client/index.js`.
- `.dependency-cruiser.cjs`: animals adds a `client-never-server` rule and
  allows `lib/object.js` from the model. `eslint.config.js`: animals adds
  `SET_CODES = ['GBN-AG']` to the `no-set-vocabulary` rule, and plants adds
  `sonarjs/no-empty-test-file`. `vitest.config.js`: plants adds
  `test/setup-organisation-context.js`.

### Is the drift generic, or specific to one journey?

From reading the diffs, most of it is **generic platform drift**: the same
feature implemented twice in different shapes. Examples:

- **Stub store keyed by set.** `services/persistence/records/stub/store/state.js`
  does the same job in both repos with different code: `storeOf(setId)` in
  animals, `storeFor()` in plants.
- **Copying a notification.** `engine/journey.js`: animals carries answers
  over when a notification is copied (`carriedFulfilmentsFrom`,
  `removeCopyLeftByFailedCarry`). Plants checks `isKnownJourney` and
  re-exports cookies instead.
- **Save choice and return trail.** `shared/kit.js`: animals has
  `requestSaveChoice`, `returnedSaveChoice`, `hubEntryReturn`,
  `nextTargetKeepingTrail` and `logRefusal({level})`. Plants has
  `SERVER_WIDE_LAYOUT`, `serverWideBase`, `chromeFor` and a simpler
  `hubExitTarget`.
- **Validators.** `lib/validate/validators.js`: `number.min`/`number.max`
  error codes in animals, `number.range` in plants. `requiredOneOf` names its
  message `{required, only}` in animals and `{required, unknown}` in plants.

Exports that differ in the modules both sets import:

| Module | Only in animals | Only in plants |
|---|---|---|
| shared/kit.js | dateTextOf, hubEntryReturn, nextTargetKeepingTrail, readDateAnswer, requestSaveChoice, returnedSaveChoice, setlessBase | chromeFor, readDate, SERVER_WIDE_LAYOUT, serverWideBase |
| shared/render-macro.js | renderMacro | templateMacros |
| flow/navigation.js | askingPagePath | rowGatePasses, sectionEntry |
| bridge/obligation-source.js | ENTRY_CAP_FIELD_BY_COLLECTION | flowOnlyObligations, MAX_ENTRIES_FROM, obligationByName |
| model/obligations/helpers/index.js | allowListedPairs, anyNotInUnionOf, moreThanOne | |
| lib/validate/index.js | hasErrors, pageValidation | |
| lib/http-status.js | HTTP_STATUS_PAYLOAD_TOO_LARGE, HTTP_STATUS_UNPROCESSABLE_CONTENT | |
| engine/test-support.js | 19 helpers, some named for the journey (`itahcAnswers`, `completeCommodityLine`) | 10 helpers (`addressBookAnswering`, `useFreshDraftJourney` and others) |

Some journey-specific code has leaked into the shared platform, mostly in
animals:

- `bridge/obligation-source.js:34` hard-codes
  `ENTRY_CAP_FIELD_BY_COLLECTION = { animalIdentifiers: 'numberOfAnimalsQuantity' }`.
- `engine/test-support.js` exports `itahcAnswers`.
- `services/persistence/records/notification-mapper/` is "Mapper A", which
  maps answers to the animals backend's GBN-AG fields
  (`mapper-a/sections/transport.js`, `origin.js`, `commodity.js` and others).
  Plants' version is a one-line `({ referenceNumber })`, because the plants
  backend round-trips opaque fulfilments.
- `services/_capture/fixtures/commodities.json` (776 lines) is animals-only
  MDM capture data.

The `routes-<set>.js` gateways are the same apart from set names, and the one
seam each repo has that the other lacks. Animals calls
`configureCommodityReference(SET_ID, commodities)` and
`assertPartyBindingsAreScalar()`. Plants calls neither, and
`services/persistence/records/notification-mapper/commodity-reference.js` does
not exist in plants. `routes.js` and `router.js` differ only in which set they
import.

## 2. What each set needs that the other repo lacks

### live-animals needs, and plants-frontend lacks

Platform modules imported by `sets/live-animals` production code that do not
exist in plants-frontend (verified by resolving each import against plants):

| Need | Files | Mode notes |
|---|---|---|
| Transporters service | `services/transporters/{index,client,records,to-wire-transporter,wire-types,commercial-country}.js`, `stub/index.js` | has a stub |
| Accompanying documents | `services/document-uploads/{index,real,stub,claim-contract}.js`, `services/document-types/{index,stub}.js` | has a stub |
| cdp-uploader | `services/cdp-uploader/{index,real,stub,upload-statuses,file-error-codes}.js`. `server.js` also registers `documentUploadRoutes()` server-wide, and these are stub upload routes, only when `isStubMode()` | has a stub, with routes server-wide |
| Reference lists | `services/certification-purposes/`, `services/import-reason-purpose/`, `services/transport-reference/` (each an `index.js` plus `stub.js`) | stub only |
| Commodity reference seam | `services/persistence/records/notification-mapper/commodity-reference.js` (`configureCommodityReference`), Mapper A sections, `shared/lines/*` | needed for the real backend. The stub list rows also use commodity lines |
| Shared server components and helpers | `common/components/remove-action-button.js`, `common/constants/table-cells.js`, `common/visually-hidden-text.js`, `common/helpers/frontend-url.js`, `common/helpers/ins-address-book-urls.js`, `common/helpers/transport-routing.js`, `common/components/multi-select-search/` | |
| Platform helpers | `lib/object.js`, `lib/validate/page-validation.js`, `bridge/carried-answers.js`, `model/obligations/helpers/{more-than-one,allow-listed-pairs,any-not-in-union-of}.js`, `services/http/{organisation-headers,trace-headers}.js`, `services/address-book-request.js` | |
| Browser JS | `client/javascripts/components/{multi-select-search,transporter-filter,region-code-prefix,autocomplete-text}.js`, `client/common/helpers/welsh-results-available.js`, the webpack `documents` entry | `application.js` runs `createAll` for three more components |
| Config keys | `tradeImportsAnimalsBackendApi.baseUrl` (`TRADE_IMPORTS_ANIMALS_BACKEND_URL`, default 8085), `cdpUploader.{baseUrl,scanResultCallbackUrl,documentsBucket}` | real mode only |
| Lint vocabulary | `SET_CODES = ['GBN-AG']` | |

Plus the 28 shared modules whose content differs, which live-animals would
use in their animals shape: bridge/applicability, collection-complete,
obligation-source, status; common/helpers/organisation-id,
common/services/mode; engine/journey, persistence/session, store,
test-support; flow/dispatch, navigation, section-status; lib/http-status,
validate; model/obligations/helpers; services/_capture/fixtures,
address-book, address-book/to-wire-address, countries,
persistence/records/errors, ports, reference-data/request; shared/copy*,
kit, render-macro.

### high-risk-plants needs, and animals-frontend lacks

- `common/helpers/ins-frontend-url.js` (`buildInsFrontendUrl`), the only
  platform module the set imports that animals lacks.
- Other plants-only platform files: `services/http/request-dependency.js`,
  `services/reference-data-unavailable.js`,
  `services/persistence/records/fulfilment-codec/shape/object.js`,
  `server/auth/page.js`, and the test helpers
  `dependency-answers.js` and `reset-modules-stub-mode-and-globals.js`.
- Config: `tradeImportsPlantsBackendApi.baseUrl`
  (`TRADE_IMPORTS_PLANTS_BACKEND_URL`, default 8091), and `session.cookie.name`
  defaults to `plants-sid` in development. Each set's own cookie names live
  in its `SESSION_COOKIE_NAMES`.
- Plus the 24 shared modules whose content differs, which plants would use
  in its plants shape (listed in `files.txt`).

### Services they share, and what to watch for

- **Both** use countries, ports, reference-data, the address book (org-scoped
  through `organisation-id.js`), Defra ID OIDC, Redis or Catbox sessions and
  page-maturity. The address-book client differs by 89 lines, and the INS
  address-book link helper differs (`ins-address-book-urls.js` against
  `ins-frontend-url.js`).
- **Backends differ** (animals-backend on 8085 with Mapper A, plants-backend
  on 8091 with opaque fulfilments). Each set already wires its own records
  object through `configureRecords(SET_ID, records)`, so two real adapters
  could co-exist. But `services/persistence/records/index.js` is one module
  that picks stub or real, so a merged repo would need two of them
  (`records-animals`, `records-plants`). **For a prototype this does not
  matter:** the plants prototype runs every set on stubs in every environment
  (prototype `README.md`, lines 21 to 30). `mode.js` keeps the stub sign-in
  bypass on in production for the prototype, by the maintainer's decision.
- Each set's stub store (`stub/store/state.js`) keeps its drafts separate, so
  in a prototype the animals and plants drafts would not mix.

## 3. Could one codebase host both?

**Architecturally, yes. In practice, not without converging the platform
first.** I verified the following:

1. Sets mount at `/<set-id>`, and each has its own cookies, stub store,
   obligation manifest, fulfilment registry, flow and dispatch, behind
   `setKeyed`. `co-residency.test.js` boots the production router with a
   second set and checks that the two sets stay isolated.
2. The plants prototype runs four sets in one process today. Its overrides
   (`overrides.json` → `ours`) keep `src/server/prototype-sets/**` and its
   chooser through the weekly upstream sync.
3. The live-animals set imports 18 modules that plants lacks and 28 that
   differ. Several of those differ in exported names and argument shapes. The
   set would fail to import on the plants or prototype platform as it stands.

Three routes to one codebase. Their costs are my estimates, not measured:

- **A. Animals' platform becomes the shared one.** Copy plants' 12 extra
  files into animals' platform, and port the plants set onto animals'
  versions of the 24 differing modules. The plants set is the smaller one
  (294 files, 38.9k lines, against live-animals' 499 files, 72.2k lines), and
  it imports fewer platform modules. This is the cheapest direction. The
  prototype's upstream would then need to be that converged platform. That
  means changing one of the real repos, so it is not a tactical fix.
- **B. Bring animals' platform into the prototype.** Add animals' 108
  platform-only files (about 8k lines, most of them services with stubs) and
  reconcile the 28 differing modules so that both the plants set and the
  animals set run. The prototype's weekly sync from plants-frontend
  overwrites everything under `src/server/app/` that is not in `ours`. So
  every reconciled module would have to be marked `ours`, which ends the sync
  for those files, or would have to land upstream in plants-frontend first,
  which is route A in disguise.
- **C. Two copies of the platform in one process.** Vendor animals'
  `src/server/app` as a separate tree (for example `src/server/animals-app/`)
  and register its `liveAnimals` plugin under `/live-animals`. The set-keyed
  registries would be separate per copy, so the sets would not collide. But
  the server-wide pieces exist once: `setContextExtension`, the error page,
  the Nunjucks global context (`setIdForPath`), the search paths for views,
  the static assets and webpack entries, and the auth plugin. Each of those
  resolves sets through **its own** copy of `shared/set-context.js`, so the
  plants copy would not recognise `/live-animals`. This is unverified, and it
  is the riskiest route. Running animals-frontend as a second app in stub mode
  is the clean form of the same idea.

On "one repo pulling from several git parents": git can fetch from two
upstream remotes, and the prototype's `scripts/sync-upstream` could be given
a second upstream limited to certain paths, such as
`src/server/app/sets/live-animals/**` and animals' platform-only services.
But the set compiles only against its own platform. So pulling animals' set
into a plants-based tree only works once the platform modules the two sets
share are the same, which means converging the platform first (route A).
Otherwise, every animals sync would need the 28 differing modules re-ported
by hand.

## 4. How often the platform changes (last 60 days, since 2026-10-02)

Commit counts by directory (`git rev-list --count --since=60.days HEAD -- <dir>`).
"Files" is distinct files touched, and "lines" is added plus deleted.

| Dir | Animals commits / files / lines | Plants commits / files / lines |
|---|---|---|
| app/engine | 21 / 26 / 2,971 | 14 / 16 / 1,903 |
| app/flow | 6 / 8 / 324 | 6 / 8 / 357 |
| app/model | 9 / 31 / 2,685 | 1 / 3 / 18 |
| app/shared | 28 / 20 / 3,393 | 20 / 21 / 2,563 |
| app/lib | 11 / 12 / 1,214 | 6 / 7 / 876 |
| app/bridge | 12 / 16 / 1,234 | 2 / 4 / 160 |
| app/services | 37 / 123 / 15,482 | 23 / 64 / 5,332 |
| app/page-maturity | 7 / 12 / 1,290 | 6 / 12 / 1,247 |
| app/analysis | 0 | 0 |
| app/docs | 35 / 12 / 1,177 | 19 / 10 / 643 |
| app/sets | 65 / 526 / 84,717 | 49 / 259 / 30,933 |
| server/common | 23 / 75 / 5,947 | 22 / 65 / 6,049 |
| server/auth | 3 / 2 / 142 | 5 / 4 / 153 |
| client | 14 / 29 / 2,113 | 13 / 22 / 1,102 |
| config | 12 / 6 / 411 | 8 / 4 / 289 |
| auth (OIDC) | 4 / 16 / 1,823 | 5 / 17 / 1,921 |
| package.json | 26 | 62 |
| webpack.config.js | 0 | 0 |

Platform-only commits (`src/server/app` excluding `sets/` and `docs/`, plus
`server/common`, `client` and `config`): **animals 61, plants 50.** By ISO week
from W41 to W49:

- animals: 5, 6, 3, 13, 7, 14, 5, 6, 2
- plants: 6, 11, 5, 7, 1, 7, 5, 5, 3

All commits in 60 days: animals 101 and plants 144. Plants' total is higher
because of Dependabot, with 62 `package.json` commits.

**Evidence of copying by hand.** 21 platform commit subjects are word for
word the same in both repos once the PR number is removed. Examples: "EUDPA-691:
Design Release 2.1 journey foundation", "EUDPA-774: Save and continue always
goes on through the rest of the journey", "Page maturity lives in each page's
folder, and a Signed-off pages check", and "fix(NO_JIRA): give every outbound
connection one second per address…". 19 ticket keys touched the platform in
both repos. Even so, the files those commits touched still differ, as the
`kit.js`, `journey.js` and `validators.js` diffs above show.

What this means for keeping a merged platform in step: each repo moves its
platform about 5 to 7 commits a week. Today that work is partly done twice,
and the two copies keep drifting apart. With one platform, the same change
would land once. With two platforms plus a sync into a combined prototype,
every week would bring conflicts in the about 28 modules where the copies
already differ. That repeats the merge work week after week. So a combined
prototype is only cheap to keep up if the platform converges upstream first.

## Verified and inferred

**Verified** by command output or by reading the file: every count and
table above, the export differences, the module lists each set imports
(using grep on production files), the four sets mounted in the prototype,
stub-only running in the prototype, and the commit subjects and tickets the
two repos share.

**Inferred, not tried:**

- that route A is the cheapest direction
- that route C would break in the server-wide set resolution
- that the 21 shared subjects are hand ports rather than a scripted sync

I have not run either test suite against a combined tree. The import scan
covers static `from '…'` imports in production files only, so dynamic
imports, Nunjucks `{% from %}`/`{% include %}` paths and imports in tests are
not counted. Nunjucks templates are another way a set depends on the
platform, through `shared/*.njk` and `common/components/*`.
