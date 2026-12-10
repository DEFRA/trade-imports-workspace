# Consistency Check: trade-imports-plants-frontend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #191 | **Commit:** 8df29600

Compared mainly against its twin, trade-imports-animals-frontend (#539), by diffing the pinned clones file by file. The other Node peers (ins-frontend, ins-administration, routing-proxy) were checked for the shared helpers and the pipeline dependency. The Java peers share no code with this repo. Under AC 7 they matter only for the message and field mapping, which `docs/best-practices/logging.md` owns.

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `@defra/cdp-log-pipeline` `0.1.0` devDependency | animals-frontend ✅, ins-frontend ✅, ins-administration ✅, routing-proxy ✅ | ✅ `package.json` | CONSISTENT |
| `log-fields.js` exports `eventFields`, `tenantFields`, `userFields`, `responseStatusFields`, `mergeLineFields` | animals-frontend ✅, ins-frontend ✅, ins-administration ✅, routing-proxy ✅ | ✅ identical to the twin | CONSISTENT |
| `journey-log-arguments.js`, `logged-error.js`, `logger.js`, `logger-options.js`, `request-log-fields.js`, `request-logger.js`, `named-values-text.js` | animals-frontend ✅ | ✅ byte-identical to the twin | CONSISTENT |
| `message-naming.js` renamed to `named-values-text.js`, and its test replaced | animals-frontend ✅ | ✅ no `messageNaming` / `journeyEventFields` left anywhere in `src/` | CONSISTENT |
| `test-helpers/ecs-log-lines.js` (pipeline-backed recorder, `ecsLine`, `ecsError`) | animals-frontend ✅, ins-frontend ✅ | ✅ present, but without `backendRefusalLine` | INCONSISTENT (see Naming and Reuse) |
| External call line: fixed `External call completed`, `interfaceId` in `tenant.message` | animals-frontend ✅, ins-frontend ✅ | ✅ `external-call-metrics.js:38` | CONSISTENT |
| Journey refusal lines through `journeyLogArguments` (`event.reference`, `event.reason`, `tenant.id`, `tenant.message`) | animals-frontend ✅ | ✅ every `request.logger` call in `src/server/app` | CONSISTENT |
| Backend refusal line `Backend refused request` with `err` + `event.reference` | animals-frontend ✅ (also spreads `tenantFields(otherIds)`, though no caller passes any) | ✅ `send.js:58` (journeyId only) | CONSISTENT in output |
| `Backend refused fulfilment read` with organisation as `tenant.id` | animals-frontend ✅ | ✅ `get-fulfilment.js:23` | CONSISTENT |
| Sign-in rejection carries `user.id` via `userFields` | animals-frontend ✅ | ✅ `auth/controller.js:40` | CONSISTENT |
| Save fallback (`SAVE_FALLBACK_LOG_MESSAGE`) log level | animals-frontend: **info** (`kit.js:374`, `test-support.js saveFallbackLogLine`) | **warn** (`kit.js:333`, `test-support.js:168`, `architecture.md:285`) | INCONSISTENT |
| JSDoc on exported `recordExternalCallInBackground` and `requestMetrics` | animals-frontend ✅ kept | ❌ deleted in this PR | INCONSISTENT |
| `architecture.md` logging section names `userFields` / `user.id` and describes `journeyLogArguments` | animals-frontend ✅ | ❌ neither | INCONSISTENT |
| Wording for the field in test titles and JSDoc | animals-frontend: "its tenant message", "the tenant message" | "`tenant.message`" | INCONSISTENT |

## Missing Changes

1. **`src/server/app/docs/architecture.md:262-268`**: the twin's version of this paragraph also lists `userFields` (the signed-in user as `user.id`) and gives a paragraph on `journeyLogArguments` (journey id and reason as event fields, every other value in `tenant.message`, under the fixed message). Plants uses `userFields` (`src/server/auth/controller.js:40`), and every journey line goes through `journeyLogArguments`. Its architecture doc names neither. The first paragraph (around line 243) also leaves out the "signed-in user as `user.id`" mapping that the twin and `docs/best-practices/logging.md:27` state. Expected here because the twin frontends share this doc, and the recipe it backs (`add-a-page.md`) points at these helpers.

2. **JSDoc on the exported `recordExternalCallInBackground` (`src/server/common/helpers/metrics/external-call-metrics.js:46`) and `requestMetrics` (`src/server/common/helpers/metrics/request-metrics.js:116`)**: this PR deleted both blocks. The twin kept them in the same files and the same PR (`animals-frontend external-call-metrics.js:46-55`, `request-metrics.js:116-123`). The house rule allows a doc comment on an exported API, so either both twins keep these blocks or both drop them. This PR also dropped JSDoc in `context.js` (the navigation-item helper) and in `paging-test-support.js`. Those are unrelated to logging, and so is this one.

## Unique Changes

- `src/server/common/helpers/logging/request-log-fields.test.js` exists only here. The twin has the same `request-log-fields.js` and no test for it. The gap is in animals, not plants. Not suspicious for this repo.
- `src/server/auth/controller.js:142` carries a `warn` for "Organisation route hit after Defra ID strategy finished", with `tenantFields({ redirect })`, and two info lines for sign-out with no session. The twin has none of these. All three predate this PR, which only moved the existing warn from `messageNaming` to `tenantFields`. Intentional.
- `send.js` exports `BACKEND_REFUSAL_LOG_MESSAGE` and the tests import it. The twin inlines `'Backend refused request'` in `send.js:67` and its `backendRefusalLine` helper. Both predate this PR. The text is the same.
- `kit.js` `logRefusal` takes `journeyId`/`message` options where the twin takes `level`. Both predate this PR, and the twins diverged there earlier.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/server/app/shared/kit.js:333`, `src/server/app/engine/test-support.js:168`, `src/server/app/docs/architecture.md:285-286` | The same event (`SAVE_FALLBACK_LOG_MESSAGE`, a save answered by the page's fallback after a recoverable backend failure) logs at **warn** here and at **info** in the twin (`animals kit.js:374`: `request.logger.info(...journeyLogArguments({ journeyId, err: error, ...ids }, SAVE_FALLBACK_LOG_MESSAGE))`). AC 7 says equivalent services log the same event with the same message and fields, and level is part of that. | Both twins log the save fallback at one level, with the tests and docs saying the same. | Decide the level once (warn fits the house rule "another service refusing what this one accepted ... log it at warn"). Change animals, or this repo, so `kit.js`, the `saveFallback…` test helper and `architecture.md` match. |
| `src/server/common/helpers/metrics/publish-metrics.test.js:85-89` | Spells out the ECS error shape `{ type: 'Error', message: 'agent unavailable', stack_trace: expect.stringMatching(/^Error: agent unavailable\n/) }` inline. `ecsError(message)` in `src/server/common/test-helpers/ecs-log-lines.js:47` builds exactly this, and the twin's test uses it (`error: ecsError(FLUSH_FAILURE)`). | The test uses the shared helper. | Import `ecsError` and assert `error: ecsError('agent unavailable')`, with the literal in a `FLUSH_FAILURE` constant as the twin has it. |
| `src/server/app/services/persistence/records/real/real.requests.test.js:225`, `:249`, `:292` | The `Backend refused request` line's `error` block (`type: 'BackendRequestError'`, `stack_trace: expect.stringMatching(/^BackendRequestError: /)`) is written out three times. The twin promoted it to `backendRefusalLine({ tenant, error, ...fields })` in `ecs-log-lines.js:174-198` and uses it in `real.requests.test.js`, `kit.test.js` and `document-uploads/real.test.js`. House rule: set-up used by two tests goes in the shared test helper. | One shared builder for the backend refusal line, in both twins. | Copy `backendRefusalLine` into this repo's `ecs-log-lines.js`, with `message: BACKEND_REFUSAL_LOG_MESSAGE`, and use it at the three sites. |
| `src/server/common/helpers/backend-client/backend-fetch.test.js:112`, `publish-metrics.test.js:64,94`, `src/server/app/shared/kit.js:159` | One field, two phrasings across the twins. Here: "in tenant.message" / "named in `tenant.message`". Twin: "in its tenant message" / "put in the line's tenant message" in the same test titles and the same `logRefusal` JSDoc. | One phrasing for the field in both twins' test titles and JSDoc. | Use the schema name `` `tenant.message` `` (as here and in `architecture.md`) and change the twin's titles, or the reverse, in one sweep. |
| `src/server/app/shared/kit.js:316` | The `recoverableSave` JSDoc says `@param {object} [ids] - ids to log beside the journey id.` This PR changed the sibling `logRefusal` doc (`:159`) to name `tenant.message`, and the twin changed this exact param to "ids put in the line's tenant message". Here it was left vague: the ids now go to `tenant.message`, and `organisationId` goes to `tenant.id`, not "beside the journey id". | The param doc says where the ids go, matching the twin. | `@param {object} [ids] - ids put in \`tenant.message\`; an \`organisationId\` is written as \`tenant.id\`.` |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `src/server/app/docs/architecture.md:262-266` | "`eventFields`, `tenantFields` and `responseStatusFields` in `log-fields.js` put the journey id and a refusal reason, the organisation and every other value, and a dependency's status in their schema fields." Read as the full list. | `log-fields.js` also exports `userFields` (the signed-in user as `user.id`), which `auth/controller.js:40` uses, and journey lines are built by `journeyLogArguments`. | The doc names every helper the repo logs through and the `user.id` mapping, as the twin's does. | Bring across the twin's wording: "`eventFields`, `tenantFields`, `userFields` and `responseStatusFields` ... the user and a dependency's status ...", plus its `journeyLogArguments` sentence. |

Searched for: `messageNaming`, `message-naming`, `journeyEventFields`, `errFieldUnlessLogged`, `named in the message`, `in the message text`, `in the message` (src, README.md, AGENTS.md, the `add-a-*.md` recipes, `architecture.md`, `flow-and-gates.md`). The only hits are the renamed `namedValuesText`, which is current. `add-a-page.md:399` and `AGENTS.md:17` already state the new behaviour.

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 7 inconsistencies found
**Summary:** The logging plumbing is byte-identical to the twin and matches the other Node peers. Seven gaps remain: the save fallback logs at warn here and at info in animals (AC 7); this PR deleted JSDoc the twin kept; the architecture doc omits `userFields`/`user.id`; two test files re-spell error shapes the shared ECS helpers already build; and the twins word `tenant.message` differently.
