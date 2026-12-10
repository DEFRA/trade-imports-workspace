# Consistency Check: trade-imports-routing-proxy

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #18 | **Commit:** 8a7070c

Closest peer: `trade-imports-ins-administration`, which shares this repo's template layout (`src/server/plugins/logger-options.js`, `src/server/plugins/request-logger.js`, root `test-helpers/`). The other Node frontends keep the same modules under `src/server/common/helpers/logging/` and `src/server/common/test-helpers/`. That is a template difference, so it is expected. The Java peers do not share this code, and the shared message text (`Request completed`, `Request failed`) is checked only for AC 7.

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `@defra/cdp-log-pipeline` `0.1.0` devDependency | animals-fe ✅, plants-fe ✅, ins-fe ✅, ins-admin ✅ | ✅ `package.json` | CONSISTENT |
| `log-fields.js` (`eventFields`, `tenantFields`, `userFields`, `responseStatusFields`, `mergeLineFields`) | all four Node peers ✅ | ✅ byte-identical to ins-admin | CONSISTENT |
| `named-values-text.js`, `request-log-fields.js` | all four Node peers ✅ | ✅ identical to ins-admin | CONSISTENT |
| `logger-options.js`: ECS formatter, `err` → ECS `error` with `code` and `stack_trace`, `requestScopeMixin`, `logDestination` | all four ✅ | ✅ identical to ins-admin, except ins-admin's `setAuditDestination` (it uses `@defra/cdp-auditing` and this repo does not) | CONSISTENT |
| `request-logger.js` on the module logger, `Request completed` / `Request failed` fixed messages | all four ✅ | ✅ identical to ins-admin | CONSISTENT |
| `test-helpers/ecs-log-lines.js` + its test | all four ✅ | ✅ identical to ins-admin | CONSISTENT |
| `start-server.js` → `tenantFields({ port })`, `'Frontend is available on localhost'` | all four ✅ | ✅ | CONSISTENT |
| `catchAll` 5xx → `{ err: response.data?.cause ?? response, http.response.status_code }`, `'Request failed'` | all four ✅ | ✅ | CONSISTENT |
| `unhandledRejection` → `error({ err }, 'Unhandled rejection')` | ins-admin ✅ | ✅ | CONSISTENT |
| `vitest.config.js` `env.LOG_FORMAT: 'ecs'` | ins-admin ✅ (others already had it) | ✅ (plus `LOG_ENABLED`) | CONSISTENT |
| Unit tests for `log-fields.js`, `named-values-text.js`, `request-log-fields.js` | ins-admin ✅ (all new), ins-fe ✅ (all new), animals-fe / plants-fe ✅ (`log-fields.test.js`, `named-values-text.test.js`) | ❌ none. The three modules are new in this PR and have no test file | INCONSISTENT |
| `logger.test.js`: `err` → ECS `error` (type, message, own `code`, cause `code`, `stack_trace`, non-Error `err`) | ins-admin ✅ (new), ins-fe ✅, animals-fe ✅, plants-fe ✅ | ❌ no `logger.test.js`. `errorFieldsOf` / `withErrorFields` in `logger-options.js` are untested | INCONSISTENT |
| `start-server.test.js` asserts the `Server started successfully` and `Frontend is available on localhost` lines (with `tenant.message`) through `recordEcsLogLines` | ins-admin ✅, ins-fe ✅ | ❌ file not in diff. It asserts no log line | INCONSISTENT |
| `context.test.js` / `errors.test.js` assert the written ECS line through the recording logger (and so through `@defra/cdp-log-pipeline`) | ins-admin ✅ (`recordLogsWrittenTo` / `recordEcsLogLines`) | ❌ both still assert a spy on a mocked logger (`mockLoggerError`, `mockErrorLogger` `toHaveBeenCalledWith`) | INCONSISTENT |
| Repo docs on logging and testing updated | animals-fe, plants-fe, ins-fe (`src/server/app/docs/*.md`) | n/a: this repo has no docs that mention logging (searched README.md and all `*.md`) | CONSISTENT (expected) |

## Missing Changes

1. **No unit tests for the three new logging modules.** `src/server/common/helpers/logging/log-fields.js`, `named-values-text.js` and `request-log-fields.js` are new files in this PR, and the PR adds no test for any of them. ins-administration ships byte-identical modules with new `log-fields.test.js`, `named-values-text.test.js` and `request-log-fields.test.js` (ins-admin diff lines 2007, 2273, 2340), and ins-frontend does the same (ins-fe diff lines 3847, 4260, 4327). Here, `tenantFields`' `namedValuesText` formatting (array joining, empty-value filtering, object JSON), `eventFields` / `userFields` and `mergeLineFields`' one-level `http` / `url` join are reached only incidentally, or not at all (`eventFields`, `userFields`). Expected here: copy the peers' tests, which hold for this repo unchanged.

2. **No `logger.test.js`, so the ECS error serialiser is unproven.** `src/server/plugins/logger-options.js:327-342` (`errorFieldsOf`, `withErrorFields`) writes `error.code` from `err.code ?? err.cause?.code`, writes `error.stack_trace`, and turns a non-Error `err` into `error.message`. No test in this repo writes an `err` through the real logger: `errors.test.js` and `context.test.js` mock it, and `request-logger.test.js` checks only the levels on `/broken`. ins-admin's new `src/server/common/helpers/logging/logger.test.js` covers exactly this (“Should write an err as the ECS error with its type, message, own code and stack trace”, “Should write a field named error that is not an err as it was given”). The same file applies here unchanged.

3. **`start-server.test.js` asserts no log line.** `src/server/common/helpers/start-server.js:11-12` now writes `tenant: { message: 'port <n>' }` under `'Frontend is available on localhost'`. ins-admin's `start-server.test.js:50` (“Should log that it started, and the port it listens on in tenant.message”) and ins-frontend's updated test both assert it through `recordEcsLogLines`. This repo's `start-server.test.js` is unchanged and asserts only `/health`, so AC 6 ("runs sample log lines through `@defra/cdp-log-pipeline`") does not cover this line.

4. **`context.test.js` and `errors.test.js` assert spies, not the written line.** `src/config/nunjucks/context/context.test.js:110-117` asserts `mockLoggerError` `toHaveBeenCalledWith(...)`, and `src/server/common/helpers/errors.test.js:116-122` asserts `mockErrorLogger` `toHaveBeenCalledWith(...)`. Neither the `Vite manifest not found` line nor the 5xx `Request failed` line from `catchAll` reaches `@defra/cdp-log-pipeline`. ins-admin moved both tests onto `recordLogsWrittenTo(logDestination, …)` / `recordEcsLogLines()` / `recordingLogger()` (ins-admin diff lines 484-540, 1738-1764), so the whole ECS line is compared and passes through the pipeline. The house rules also forbid spy assertions on this repo's own logger ("No spy assertions unless the call is itself the external side effect"). The `response.data?.cause` branch of `catchAll` (`errors.js:31`) also has no test here. ins-frontend has “Should log the Boom cause in place of the Boom when Request failed” (ins-fe diff line 3760).

## Unique Changes

- `vitest.config.js` sets `LOG_ENABLED: 'true'` as well as `LOG_FORMAT: 'ecs'`. ins-admin sets only `LOG_FORMAT`, though its `config.js:82` has the same `default: process.env.NODE_ENV !== 'test'`. This is intentional here: `recordEcsLogLines` needs an enabled logger. Not suspicious for this repo. ins-admin's reviewer should confirm how its recording tests get lines with logging disabled.
- `sonar-project.properties` adds `test-helpers/**` to `sonar.exclusions`, `sonar.coverage.exclusions` and `sonar.cpd.exclusions`. ins-admin, which also has root `test-helpers/`, adds none of these. `sonar.sources=src/` already leaves `test-helpers/` out of analysis, so the additions are redundant but harmless. Not counted as suspicious.
- The request-logger tests use `/auth/sign-in` and `/notifications/NOT-26-1` as sample paths, copied from ins-admin. This repo has neither route. The test registers its own routes, so the test is still sound. Noted only.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|

*None identified.* The helper names (`tenantFields`, `eventFields`, `userFields`, `responseStatusFields`, `mergeLineFields`, `namedValuesText`, `recordRequestLogFields`, `requestLogFieldsOf`, `recordEcsLogLines`) match all four Node peers. The message `'Frontend is available on localhost'` matches the peers word for word, although CLAUDE.md calls this repo a service rather than a frontend. It replaces "Access your frontend on …", so the wording is unchanged in substance.

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|

*None identified (searched: `ignorePaths`, `Access your frontend`, `manifest.json not found`, `response?.stack`, `messageNaming`, `cdp-fields`, `logger`, `logging`, `LOG_FORMAT`, `pino`, `ecs` across README.md, all `*.md`, `src/`, `test-helpers/` and `compose/`; the only hit, `cdp-fields` in `test-helpers/ecs-log-lines.test.js:42`, is a deliberate example of a dropped field. `config.js` `log.*` docs and the `redact` paths are unchanged and match the peers).*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 4 inconsistencies found
**Summary:** The production logging code is identical to ins-administration and in step with every Node peer, but the routing proxy leaves out the peers' tests: none for the three new logging modules or for the ECS error serialiser, and the startup, Vite-manifest and 5xx lines are never run through `@defra/cdp-log-pipeline` because their tests still assert spies.
