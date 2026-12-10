# Consistency Check: trade-imports-animals-frontend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #539 | **Commit:** d3c2d7f

Compared against the twin `trade-imports-plants-frontend` (#191) file by file, the other Node services (ins-frontend #135, ins-administration #10, routing-proxy #18) on the shared logging helpers, and the Java backends on the field contract (`event.reference`, `event.reason`, `tenant.id`, `tenant.message`, `user.id`).

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `@defra/cdp-log-pipeline@0.1.0` devDependency | plants-fe ✅, ins-fe ✅, ins-admin ✅, routing-proxy ✅ | ✅ `package.json:102` | CONSISTENT |
| `ecs-log-lines.js` test helper that runs each line through the pipeline (not indexed, dropped field, repeated key) | plants-fe ✅, ins-fe ✅ | ✅ | CONSISTENT |
| `log-fields.js` (`eventFields`, `tenantFields`, `userFields`, `responseStatusFields`, `mergeLineFields`) | plants-fe identical; ins-fe, ins-admin, routing-proxy same apart from the `eventFields` parameter name | ✅ | CONSISTENT (parameter name: see Unique Changes) |
| `named-values-text.js` replacing `message-naming.js` | plants-fe, ins-fe, ins-admin, routing-proxy identical | ✅ | CONSISTENT |
| `request-log-fields.js`, `request-logger.js`, `logger.js`, `logger-options.js`, `logged-error.js`, `journey-log-arguments.js` | plants-fe identical | ✅ | CONSISTENT |
| Same contract in the Java backends: `tenant.message` as `name value, name value`, `tenant.id` the organisation, `user.id` the actor | animals-backend `EcsEventEncoder`, `NamedValuesText` ✅ | ✅ `log-fields.js` | CONSISTENT |
| `start-server.js` "Frontend is available on localhost" with `tenant.message: port N` | plants-fe ✅ | ✅ | CONSISTENT |
| `request-log-fields.test.js` unit test | plants-fe ✅, ins-fe ✅, ins-admin ✅ | ❌ Not found | INCONSISTENT |
| Save fallback line (`SAVE_FALLBACK_LOG_MESSAGE`) level | plants-fe `warn` (`kit.js:333`) | `info` (`kit.js:374`) | INCONSISTENT |
| Stale-save line carries `event.reason: 'stale-concurrency-token'` | plants-fe ✅ (`kit.js:354`) | ❌ (`kit.js:388-399`) | INCONSISTENT |
| "Backend refused request" message held in one exported constant | plants-fe `BACKEND_REFUSAL_LOG_MESSAGE` (`send.js:13`) | ❌ literal in `send.js:66` and `ecs-log-lines.js` | INCONSISTENT |
| Auth controller logs the no-session sign-out branches and the organisation-route redirect | plants-fe ✅ (`auth/controller.js:102`, `:134`, `:142`) | ❌ silent (`auth/controller.js:85-87`, `:116`, `:120-125`) | INCONSISTENT |
| Testing recipe describes the pipeline check | plants-fe `add-a-page.md:398-400` updated | ❌ `add-a-page.md:393-394` not updated | INCONSISTENT |

## Missing Changes

1. **`src/server/app/shared/kit.js:374`** logs the save fallback at `info`; the twin logs the same message at `warn` (`plants-frontend kit.js:333`), and its JSDoc says "logging the fallback taken once at warn". AC 7 asks equivalent services to log the same event with the same message and fields, and a level split makes a warn-level OpenSearch filter miss one domain. The fallback follows another service refusing what this one accepted, which `code-quality.md` ("Logging and errors") says logs at warn. `architecture.md:275-276` states "at info", so it moves with the code.
2. **`src/server/app/shared/kit.js:388-399`** (`redirectOnStaleAction`) writes the stale-save line with `event.reference` and `tenant.message: postedConcurrencyToken N` but no `event.reason`. The twin writes `reason: STALE_CONCURRENCY_REASON` (`'stale-concurrency-token'`) on the same line, and animals already uses that reason elsewhere (diff line 2722). Without it, stale refusals in animals cannot be grouped by `event.reason` the way they can in plants. The `kit.test.js` expectation (`:229-235`) changes with it.
3. **`src/server/common/helpers/logging/request-log-fields.test.js`** is missing. `request-log-fields.js` is in this PR's diff and identical to the twin's, and plants-frontend, ins-frontend and ins-administration each ship a unit test for it (`recordRequestLogFields` / `requestLogFieldsOf`, per-logger isolation). Add the same test here.
4. **`src/server/auth/controller.js`**: in the twin, the signout with no session (`:102`), the OIDC sign-out callback with no session (`:134`) and the organisation route after the Defra ID strategy (`:142`, `warn` with `tenantFields({ redirect })`) each log once. Here the same three redirect branches (`:85-87`, `:116`, `:120-125`) log nothing. `code-quality.md` says every branch that changes an outcome (a redirect) logs once, and AC 7 asks the twins to log the same events. This gap was there before the PR, but the PR rewrote this file's logging and left it.

## Unique Changes

- **`refuseUnlessOk` puts other ids in `tenant.message`** (`send.js:50`, `:65`): the twin takes `{ journeyId }` only. Expected: animals' document-uploads adapter passes `uploadId` through it (`document-uploads/real.test.js:405-440`), and plants has no document uploads.
- **`journey.js` copy-carry failure lines** (`logCopyCarryFailed`, `logCopyRemovalFailed`) exist only here. Expected: carried answers on copy is an animals-only feature.
- **`backendRefusalLine` in `ecs-log-lines.js:174-198`** exists only here. Expected as a helper, but see Naming and Reuse about the message literal.
- **JSDoc on `recordExternalCall` (`external-call-metrics.js:46`) and the request-metrics plugin (`request-metrics.js:116`)** exists only here. It does no harm in this repo; the twin is the one out of step.
- **`eventFields({ journeyId })`** here and in plants, but **`eventFields({ notificationReference })`** in ins-frontend, ins-administration and routing-proxy, both writing `event.reference`. Expected for now: the ticket defers the frontend rename to EUDPA-848 ("If it lands first, use `referenceNumber`"). It must be one name across the Node services once EUDPA-848 lands.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/server/app/services/persistence/records/real/http/send.js:66`, `src/server/common/test-helpers/ecs-log-lines.js:189` | The backend refusal message is the literal `'Backend refused request'` in both the code and the test helper. The twin holds it once, as `export const BACKEND_REFUSAL_LOG_MESSAGE = 'Backend refused request'` (`plants-frontend send.js:13`), and its tests import it. The same message has one owner in one twin and two copies in the other. | One owner for the message, the same in both twins. | Export `BACKEND_REFUSAL_LOG_MESSAGE` from `send.js` as plants does, and have `backendRefusalLine` use it. |
| `src/server/app/shared/kit.js:143` vs `plants-frontend kit.js:357` | The stale-save message is the constant `STALE_SAVE_LOG_MESSAGE` here and an inline literal in the twin. Both are the same text, so one twin has a name the other lacks. Minor, raised against plants too. | The same name in both twins. | Keep `STALE_SAVE_LOG_MESSAGE` here; plants adopts it. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `src/server/app/sets/live-animals/docs/add-a-page.md:392-394` | "The logger keeps each line as the ECS JSON CDP receives, and fails the test on a field CDP's logging schema drops." | `ecs-log-lines.js` now runs each line through `@defra/cdp-log-pipeline` and fails on a line that is not indexed, loses a field, or repeats a top-level key (`ecs-log-lines.js:86-103`, `:141-142`). The twin updated its recipe to say so (`plants-frontend add-a-page.md:398-400`). | The recipe states the new behaviour. | Use the twin's wording: "fails the test on a line CDP's log pipeline does not index, loses a field in, or repeats a key in". |

Searched with no further stale hits: `messageNaming`, `message-naming`, `journeyEventFields`, `named in the message`, `ids named`, `Access your frontend`, `logging schema drops`, `tenant.message`, `event.reference` across `src/**/*.md`, `AGENTS.md`, `README.md`, JSDoc and test titles. `architecture.md:229-282` matches the code, apart from the fallback level in Missing Changes 1.

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 7 inconsistencies found
**Summary:** The animals frontend uses the same ECS helpers, pipeline check and field contract as its Node and Java peers. It differs from its plants twin on the save-fallback level, the stale-save `event.reason`, the backend-refusal message constant, three silent auth redirects and a missing `request-log-fields` test, and one testing recipe still describes the old schema check.
