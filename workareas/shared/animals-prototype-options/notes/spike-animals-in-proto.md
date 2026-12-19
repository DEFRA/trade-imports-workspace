# Spike: the live-animals journey inside the plants prototype

Date: 1 December 2026. Time spent: 12:09 to 12:36 by the shell clock, about 27 minutes of
tool time, plus a 7.4-minute Playwright run that falls inside it.

Inputs, read-only clones of main:

- `trade-imports-plants-prototype` at `2a34ca0`
- `trade-imports-animals-frontend` at `c4f43d44` (1 Dec 2026)

Work copy: `<scratchpad>/spike-animals-in-proto` (a `cp -R` of the prototype clone). Nothing was
committed or pushed. No repo under `repos/` was touched.

`<scratchpad>` is
`/private/tmp/claude-501/-Users-samfarrington-git-defra-trade-imports-workspace/f5e1a2d4-cd3e-4332-82eb-8a1c9ef62283/scratchpad`.
Logs are in `<scratchpad>/spike-tools/`.

## Verdict

**Yes, the real live-animals journey runs inside the plants prototype, in one process, at
`/live-animals`, beside the plants sets.** It works if animals-frontend's whole `src/` tree goes
in as a vendored copy at `src/vendor/animals-frontend/`, with its own platform. It does not work
if the animals set is dropped onto the prototype's (plants) platform.

What I verified on the final spike:

| Check | Result |
|---|---|
| Boot, `npm run fit:start` (NODE_ENV=development, STUB_MODE=true) | starts |
| Boot, `npm start` (NODE_ENV=production, STUB_MODE=true, the CDP mode) | starts |
| animals-frontend's own journey smoke (`fit/journey-smoke.fit.spec.js`), run against the prototype host | **10/10 passed** (16.4 s) |
| animals-frontend's own 32 feature FIT specs (documents and scan outcomes, declaration, confirmation, amend, cancel-amend, delete, addresses, transporters and the rest) | **828/828 passed** (7.4 min) |
| The prototype's own plants FIT suite (journeys and features projects) on a server that also mounts animals | **382/382 passed** (1.6 min) |
| The prototype's unit suite (vendored tree excluded) | 4,473 passed, 1 failed (see below), 12 skipped |
| The chooser at `/` | lists `/live-animals` once the mount is registered in the prototype's registry |
| In-process walk (`server.inject`), dev and production | chooser 200; `/live-animals` anonymous 302 to sign-in; stub sign-in 302; dashboard 200; "Start a new notification" POST 302 to `/origin`; origin 200; origin POST 302; "What are you importing?" 200; `/high-risk-plants` and `/plants-working` 200 |

curl was refused by the permission system, so the walk used Hapi's `server.inject` in a vitest
spec, with real stub sign-in cookies. That is in-process and needs no network. The browser runs
used Playwright against a live server on port 3217 (and 3219 for the plants suite).

## Attempt A: the animals set on the prototype's platform. Blocked.

Steps: copy `sets/live-animals/` (499 files) and `routes-live-animals.js`, mount them in
`src/server/prototype-sets/index.js`, boot, and copy each missing module from animals.

- The set reaches 77 modules outside itself directly: 16 identical in the prototype, 38
  different and 23 missing (`<scratchpad>/spike-tools/direct-status.txt`).
- I copied the missing ones and their missing dependencies until the boot stopped reporting
  `ERR_MODULE_NOT_FOUND`. That took **39 new platform files**:
  - whole services: cdp-uploader, certification-purposes, document-types, document-uploads,
    import-reason-purpose, transport-reference and transporters/stub
  - `services/http/*`, `records/real/http/{send,refusal-code}.js`, `backend-client/*`
  - helpers: frontend-url, ins-address-book-urls, table-cells, remove-action-button,
    visually-hidden-text, logged-error, welsh-results-available, autocomplete-text and others
  - the list is in `<scratchpad>/spike-tools/attemptA-status.txt` (42 paths)
- The boot then failed at ESM link time:
  `SyntaxError: The requested module '../../../../../../../../bridge/applicability.js' does not provide an export named 'appliesForGateValue'`.

It is an API split, not one missing name. Comparing exported names across the 38 differing
modules (`export-diff.txt`, `needed-by-animals.txt`, `needed-by-proto.txt`) shows two things.

**The animals set needs 36 names that the prototype's modules do not export, spread over 17
modules.** Examples:

- `kit.js`: readDateAnswer, nextTargetKeepingTrail, requestSaveChoice, returnedSaveChoice,
  hubEntryReturn, dateTextOf
- `render-macro.js`: renderMacro
- `lib/validate`: pageValidation, hasErrors
- `navigation.js`: askingPagePath
- `dispatch.js`: validationOf
- `engine/journey.js`: amendableJourney
- `records.js`: isStaleConcurrencyRefusal
- `session.js`: two cookies
- `countries`: UNITED_KINGDOM and others
- `transporters`: 8 names

**The prototype's own code uses 34 names that animals' versions of those modules do not
export.** Examples:

- `kit.js`: readDate, chromeFor, serverWideBase
- `render-macro.js`: templateMacros
- `navigation.js`: rowGatePasses, sectionEntry
- `obligation-source.js`: obligationByName (9 users)
- `mode.js`: isStubDataMode (14 users)
- `transporters`: listTransporters, createTransporter and 5 more (the path clash that
  git-multi-upstream.md reported)

So overwriting the 38 modules with animals' versions would break plants, and keeping the
prototype's versions breaks animals. Getting past this means porting function by function, and
same-named functions with different signatures would still be hidden underneath. I stopped at
about 40 files, as the brief asked, and reset the copy (`git clean -fd`).

## Attempt B: vendor animals' whole `src/` beside the prototype's. Works.

Steps and fixes, in order:

1. `cp -R animals/src src-animals`, then import the set's gateway from there. **It booted
   first time.** Every relative import in the animals tree resolves inside its own copy, so no
   file in the set changed.
2. `/live-animals` returned 500: `View file not found: live-animals/.../dashboard/template.njk`.
   The prototype's Vision paths cover only its own `sets/`. My first fix added the animals
   paths to the prototype's Nunjucks environment, which I reverted later (see step 6).
3. The chooser did not list the set. Each platform copy has its own `set-context.js` registry.
   Fix: one `registerSetMount('live-animals', '/live-animals')` call on the prototype's
   registry.
4. `production-run.test.js` failed with `Cannot find module '../../../src-animals/...'`.
   That test copies only `src/`, and the Dockerfile ships only `src/` (`Dockerfile:43
   COPY ... /home/node/src ./src/`). Fix: move the tree to `src/vendor/animals-frontend/`.
5. In production mode the dashboard returned 500, with `Backend connection for
   list-notifications did not open` and then `fetch failed`. Animals' `mode.js` refuses stub
   mode when `isProduction`, so in CDP's mode its services call the real animals backend. Fix:
   a 1-line patch to the vendored `mode.js`, `stubMode || isProduction`, which is the
   prototype's `isStubDataMode` rule. That is safe in this setup: the vendored copy's sign-in
   routes are never registered, because the prototype's `server.js` owns auth.
6. In the browser, saving "What are you importing?" returned 500:
   `Unable to call 'withReveals', which is undefined` in `shared/error-summary.njk` and
   `page-maturity/banner.njk`. With one shared Nunjucks environment, the first match wins, so
   animals' `{% from "shared/..." %}` loaded the prototype's same-named macros. Fix: a wrapper
   plugin calls `server.views(animalsNunjucksConfig.options)`. Hapi Vision scopes a view
   manager to a plugin's realm, so the animals routes render through animals' own environment,
   layout, context and globals. I reverted the global path edit from step 2.
7. The animals layout then looked for `src/vendor/.public/assets-manifest.json`. Fix:
   - add `webpack.animals.config.js`, a copy of animals' config with 6 paths changed. It writes
     to `.public/animals/`, which the prototype's static route already serves at
     `/public/animals/`.
   - chain it into `build:frontend`
   - make a 2-line patch to the vendored `context.js` (manifest path and assetPath)
8. The animals SCSS build failed: `@use '../../../../node_modules/govuk-frontend'` is
   depth-relative and now pointed at `src/vendor/node_modules`. Fix: add `../../` in 8 vendored
   `.scss` files with sed. That is mechanical, and a sync would have to redo it. A Sass
   `loadPaths` or importer would avoid it.
9. 3 of 10 smoke tests failed. The document upload redirected to
   `/stub-upload-and-scan/<id>`, which returned 404, because animals' `server.js` registers its
   cdp-uploader stub routes server-wide. Fix: register `documentUploadRoutes()` from the
   prototype-sets plugin. After that: 10/10, then 828/828.

The vendored set reused the prototype's session cookie, sign-in, Redis or memory cache, static
route and error page with no change. No Hapi route or cookie-name clash came up at boot.

## Final change list (attempt B)

Prototype files changed (2):

- `src/server/prototype-sets/index.js`, +28 lines:
  - import the vendored gateway, `SET_BASE`, `nunjucksConfig` and `documentUploadRoutes`
  - a `live-animals-own-views` wrapper plugin
  - register the wrapper at `/live-animals`
  - `registerSetMount` on the prototype's registry
  - register `documentUploadRoutes()`
- `package.json`: `build:frontend` also runs `webpack --config webpack.animals.config.js`

Prototype files added (2):

- `webpack.animals.config.js`, a copy of animals' `webpack.config.js` with 6 path edits
- `src/vendor/animals-frontend/`: animals' `src/` at `c4f43d44`
  - 1,065 files, 6.6 MB, 50,615 lines of non-test JS, 282 test files
  - 10 files patched against animals main, 22 changed lines:
    - `server/common/services/mode.js` (1 line)
    - `config/nunjucks/context/context.js` (2 lines)
    - 8 SCSS files (the govuk-frontend `@use` path depth):
      - `client/stylesheets/components/` `_commodity-total`, `_date-picker`,
        `_notification-list`, `_notifications-pagination`, `_summary-card-error`
      - `client/stylesheets/helpers/_icon-button`
      - `server/common/components/` `accessible-autocomplete`, `multi-select-search`

Spike-only harness, not part of the solution:

- `src/server/prototype-sets/spike-walk.test.js`
- `.spike-fit/` (animals' `fit/` plus a Playwright config with no webServer). Its `src` symlink
  and the `src/vendor/fit` symlink were removed after the runs.

## What is still open after the spike

- **One prototype unit test fails.** `co-residency.test.js`, "Should register no set route at
  the root", has an allow-list of root routes, and `/stub-upload-and-scan/{uploadId}` is now
  one of them. Either add it to the list, which is a test-assertion change, or set animals'
  `STUB_UPLOAD_PATH` under `/live-animals`.
- **The vendored tests must be excluded from the prototype's tooling.** Run under the
  prototype's vitest config, they give 172 failed files and 171 failed tests out of 1,879. The
  causes are animals' `test/fixtures`, `fit/` paths, its vitest setup files and `nock`.
  `vitest.config.js`, ESLint, Prettier, stylelint, depcruise and Sonar all need
  `src/vendor/**` excluded (not done). Those tests belong to animals-frontend's own CI.
- **Dependencies.** The prototype has ioredis 6.0.0 and undici 8.12.4, where animals pins
  6.1.0 and 8.13.1. In stub mode these did no harm. Animals' devDependencies `nock`,
  `sass-loader`, `postcss-loader` and `autoprefixer` were present enough for the build. Real
  mode was not tried.
- **Examples and seed data.** The chooser shows example links for the plants sets only.
  `prototype-seed` knows nothing about live-animals, so the animals dashboard starts empty and a
  restart wipes it. That gap is unchanged from animals-standalone.md.
- **Sync.** The weekly `sync-upstream` merges plants-frontend only. Updating the vendored
  animals tree needs a separate step: copy animals `src/` at a SHA, then re-apply the 10
  patches. That is option D in git-multi-upstream.md, but scoped to `src/vendor/`.
  `overrides.json` also needs `src/vendor/**` and `webpack.animals.config.js` as `ours`, so the
  plants sync never touches them. Not done.
- **Designer tooling** (release, hand-off, `research-mode`, the boot check in CI) still assumes
  high-risk-plants (proto-mechanics.md). An animals design release would be a `cp -R` of the
  vendored set into a second vendored set id. Not tried.
- **INS links** (service-nav Address book, the origin Back link) still point at
  `TRADE_IMPORTS_INS_FRONTEND_URL`. Not clicked.
- **Two platform copies in one process** means two `AsyncLocalStorage` set contexts, two
  setKeyed registries and two config (convict) instances. Each set sees only its own, which is
  why it works. Anything server-wide that resolves a set by path (the prototype's error page,
  its Nunjucks context, the chooser) knows animals only through the extra `registerSetMount`.
  The prototype's 500 page rendered for animals errors during the spike, so error pages work,
  in the prototype's style.

## What the spike means for the options

- "Treat the plants prototype as the overall prototype repo" is **technically sound today**,
  but only with each journey's platform kept separate: vendor the whole animals `src/`. That
  is about 4 prototype files plus a 10-file patch set over the vendored tree. Measured as above:
  real animals journey 838/838 FIT, plants 382/382 FIT, one CDP service, one URL, one password
  gate.
- A set-only import onto a shared platform is **blocked until the platforms converge**. That
  matches platform-parity.md and git-multi-upstream.md, now with export-level evidence.
- This puts the **real animals-frontend journey** in the prototype, not the Heroku Kit designs
  (`/testing3`, `/testing4`, `/entry`). For the booked research, the Kit content still needs
  re-hosting (hosting.md option c1) or porting.
