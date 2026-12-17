# Repository Review: trade-imports-ins-administration

**PR:** #10
**Commit reviewed:** 6a6da0676e67284d666053834b32966f45a5b84c
**Files Changed:** 55

## Summary
Administration adopted ecsFormat, log-fields and a pipeline check. logDestination is still ecs-only and async, so logger.js rebuilds a destination; the three frontends always export one. Nested-keys and JSON token literals stayed at module scope. A single notification reference is written as tenant.message referenceNumbers rather than event.reference.

## File Analysis Summary

| File | Verdict | Critical | Major | Minor |
|------|---------|----------|-------|-------|
| `package-lock.json` | SAFE | 0 | 0 | 0 |
| `package.json` | SAFE | 0 | 0 | 0 |
| `src/auth/get-oidc-config-with-retry.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/auth/get-oidc-config-with-retry.test.js` | SAFE | 0 | 0 | 0 |
| `src/auth/get-oidc-config.test.js` | SAFE | 0 | 0 | 0 |
| `src/auth/get-sign-out-url.test.js` | SAFE | 0 | 0 | 0 |
| `src/auth/wreck-agent.js` | SAFE | 0 | 0 | 0 |
| `src/auth/wreck-agent.real.test.js` | SAFE | 0 | 0 | 0 |
| `src/config/nunjucks/context/context.js` | SAFE | 0 | 0 | 0 |
| `src/config/nunjucks/context/context.test.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/index.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/clients/dlq-client.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/clients/dlq-client.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/clients/log-and-throw-when-refused.js` | NEEDS ATTENTION | 0 | 2 | 0 |
| `src/server/common/clients/notification-client.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/clients/notification-client.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/clients/plants-notification-client.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/clients/plants-notification-client.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/errors.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/errors.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/log-fields.js` | NEEDS ATTENTION | 0 | 2 | 0 |
| `src/server/common/helpers/logging/log-fields.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/logger.js` | NEEDS ATTENTION | 0 | 2 | 0 |
| `src/server/common/helpers/logging/logger.test.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/common/helpers/logging/named-values-text.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/named-values-text.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/request-log-fields.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/request-log-fields.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/redis-client.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/redis-client.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/start-server.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/start-server.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/plugins/auth.js` | SAFE | 0 | 0 | 0 |
| `src/server/plugins/auth.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/plugins/logger-options.js` | NEEDS ATTENTION | 0 | 2 | 0 |
| `src/server/plugins/logger-options.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/plugins/request-logger.js` | SAFE | 0 | 0 | 0 |
| `src/server/plugins/request-logger.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/routes/animals/notifications/controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/routes/animals/notifications/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/routes/auth/controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/routes/auth/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/routes/plants/notifications/controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/routes/plants/notifications/controller.test.js` | SAFE | 0 | 0 | 0 |
| `test-helpers/backend-answers.js` | SAFE | 0 | 0 | 0 |
| `test-helpers/ecs-log-lines.js` | NEEDS ATTENTION | 0 | 2 | 0 |
| `test-helpers/ecs-log-lines.test.js` | SAFE | 0 | 0 | 0 |
| `test-helpers/module-logger-lines.js` | SAFE | 0 | 0 | 0 |
| `test-helpers/restore-config-after-each.js` | SAFE | 0 | 0 | 0 |
| `test-helpers/restore-config-after.js` | SAFE | 0 | 0 | 0 |
| `test-helpers/use-auth-disabled-server.js` | SAFE | 0 | 0 | 0 |
| `test-helpers/use-auth-disabled.js` | SAFE | 0 | 0 | 0 |
| `test-helpers/use-auth-enabled-server.js` | SAFE | 0 | 0 | 0 |
| `test-helpers/use-running-server.js` | SAFE | 0 | 0 | 0 |
| `vitest.config.js` | SAFE | 0 | 0 | 0 |

## Positive Observations
userFields exists and is used on auth. catchAll unwraps the Boom cause. setAuditDestination on the ecs destination is unique and justified.

## Test Coverage
- Unit tests: Present for log-fields, logger-options, clients, ecs-log-lines
- Integration tests: N/A (service unit tests cover the lines)
- Gap: logger.test.js claims the recording logger matches the module logger ECS shape but does not log through createLogger

## Risk Assessment
**Overall Risk:** Medium
**Rationale:** ECS shape is in place, but destination ownership and field mapping for a single notification reference still diverge from the frontends and logging.md.

| # | File | Line | Severity | Category | Issue | Must | One way | Disposition | Status | Notes |
|---|------|------|----------|----------|-------|------|---------|-------------|--------|-------|
| 1 | src/auth/get-oidc-config-with-retry.js | 19 | Major | logging | The exhausted-retry throw interpolates discoveryUrl and attempt into Error text (lines 19-22), same as the three frontend helpers. A later { err } line puts the URL and count in error.message. | the exhausted discovery error has fixed text; the URL and attempt live in mapped fields on the log line. | throw new Error('OIDC discovery failed', { cause: err }). | Merged | — | merged into #12 |
| 2 | src/config/nunjucks/context/context.test.js | 37 | Major | comments | // Return JSON string at lines 37 and 184 restates the mocked return below. Animals context.test.js had the same comments and this ticket deleted them. | the file holds no comment that restates the mocked return. | delete both comments. | Fix | Done | feaa176 |
| 3 | src/server/common/clients/log-and-throw-when-refused.js | 9 | Major | comments | The JSDoc on logAndThrowWhenRefused (lines 9-17) describes callers (a route answering with its own status) and restates the warn/error branch below, so the name still needs the comment. | the exported helper's contract is in its name and, if a doc comment remains, only @param/@returns. | delete the prose about routes and levels. | Fix | Done | 6ae08c2 |
| 4 | src/server/common/clients/log-and-throw-when-refused.js | 28 | Major | logging | A single notification reference is written as tenant.message referenceNumbers rather than event.reference. logging.md maps the notification the line is about to event.reference; getOutboxEvents and replay pass one reference (notification-client.js:58, :88). | a line about one notification carries that reference in event.reference. | when referenceNumbers has one value, pass it through eventFields and leave lists of many in tenant.message. | Fix | Done | f7a69c6 |
| 5 | src/server/common/helpers/logging/log-fields.js | 30 | Major | structure | NESTED_KEYS_JOINED_ONE_LEVEL_DEEP is module-scoped; animals and plants keep it inside mergeLineFields | the nested-keys list lives in mergeLineFields. | move the const into mergeLineFields as animals-frontend does. | Merged | — | merged into #13 |
| 6 | src/server/common/helpers/logging/log-fields.js | 30 | Major | structure | NESTED_KEYS_JOINED_ONE_LEVEL_DEEP sits at module scope though only mergeLineFields reads it. Animals log-fields.js:31 and plants log-fields.js:28 keep the list inside mergeLineFields. | the nested-keys list lives in mergeLineFields. | move the const into that function as the journey frontends do. | Merged | — | merged into #13 |
| 7 | src/server/common/helpers/logging/logger.js | 8 | Major | structure | createLogger rebuilds a destination from loggerOptions.transport when logDestination is undefined; the three frontend twins pass logDestination straight to pino | the module logger writes only to the destination logger-options exports. | pino(loggerOptions, logDestination) as animals-frontend logger.js. | Merged | — | merged into #10 |
| 8 | src/server/common/helpers/logging/logger.js | 9 | Major | structure | The logger strips transport from loggerOptions and rebuilds destination when logDestination is missing (lines 8-13). Animals logger.js:5, plants logger.js:5 and ins-frontend logger.js:5 pass loggerOptions and logDestination straight to pino. The fallback exists because logger-options.js:82-85 does not export a destination for every format. | the module logger writes to the destination logger-options exports, with no second destination builder. | const logger = pino(loggerOptions, logDestination) as the frontend twins do, once logger-options always exports a destination. | Merged | — | merged into #10 |
| 9 | src/server/common/helpers/logging/logger.test.js | 28 | Major | test-readability | Title claims the recording logger matches the module logger's ECS shape but the test only logs through recordingLogger; animals logs through createLogger for that case | the module logger itself is asserted to write the ECS shape. | createLogger().info as animals-frontend logger.test.js. | Fix | Done | 2bc23d3 |
| 10 | src/server/plugins/logger-options.js | 82 | Major | structure | logDestination is pino.destination({ fd: 1, sync: false }) only for ecs and undefined for pretty; animals/plants/ins frontends always build a destination (pino.destination(1) or pino.transport) so every format shares one writer | one destination is built synchronously for every log format, and pretty is that destination not a loggerOptions.transport. | copy animals-frontend logger-options.js logDestination and optionsForFormat. | Fix | Done | a591c97 |
| 11 | src/server/plugins/logger-options.js | 82 | Major | structure | logDestination is built only for ecs, asynchronously (pino.destination({ fd: 1, sync: false })), and is undefined for pino-pretty. Animals logger-options.js:78-81, plants logger-options.js:78-81 and ins-frontend logger-options.js:78-81 always export a destination (pino.destination(1) or the pretty transport). Administration logger.js:9-11 then rebuilds the missing destination, so two modules own one rule. | one module owns the log destination for every format, built the same way as the frontend twins. | export logDestination for both formats as the three frontend logger-options modules do, using a synchronous ecs destination, and pass it straight to pino. | Merged | — | merged into #10 |
| 12 | test-helpers/ecs-log-lines.js | 55 | Major | structure | JSON_TOKENS, OPENERS and CLOSERS sit at module scope; animals/plants/ins ecs-log-lines.js keep those literals inside topLevelKeysOf | a literal used by one function lives in that function. | move the three values into topLevelKeysOf as the frontend twins do. | Fix | Done | d885767 |
| 13 | test-helpers/ecs-log-lines.js | 55 | Major | structure | JSON_TOKENS, OPENERS and CLOSERS (lines 55-57) and FIELDS_THE_FORMATTER_WRITES_AND_THE_SERVICE_CANNOT_STOP (lines 46-48) sit at module scope though each is used by one function. Animals ecs-log-lines.js:58-61 keeps the token pattern and opener/closer sets inside topLevelKeysOf, and :91-93 keeps the formatter-owned field set inside reasonsCdpWouldNotKeepTheLine. | each one-function literal lives inside the function that uses it. | move the token pattern and opener/closer sets into topLevelKeysOf, and the formatter-owned field set into reasonsCdpWouldNotKeepTheLine, matching the journey-frontend twins. | Merged | — | merged into #12 |
| 14 | src/index.test.js | 90 | Major | coverage-gap | This branch rewrote the unhandled-rejection line in index.js:10 to one 'Unhandled rejection' error line carrying { err }, but no test reads it: 'marks the process as failed on an unhandled rejection' (index.test.js:90-97) asserts only process.exitCode. Delete the err, change the level or change the message and every test stays green, and the line is never run through the CDP pipeline check (AC 6). | a test records the line an unhandled rejection writes and asserts it whole: level error, the fixed message and error as ecsError of the rejection. | in the unhandled-rejection test, boot with recordLoggedLines(lines) and assert lines with message 'Unhandled rejection' equal one ecsLine with that error. |  |  |  |
| 15 | src/index.test.js | 11 | Major | structure | The new entry-point test mocks the service's own module: vi.mock('#/server/common/helpers/start-server.js') at lines 9-13 replaces startServer, so the two start-failure logging tests (lines 53 and 71) prove index.js against a hand-built error, not against what startServer really throws. The house rule says never mock your own modules; mock only at the boundary. | the entry-point tests drive a start failure through a boundary the service does not own (the network, a held port or the OIDC provider), with no vi.mock of a src module. | hold the configured port, as start-server.test.js holdPort does, for the not-yet-logged failure, and answer OIDC discovery with a refusal through the @hapi/wreck boundary for the already-logged one. |  |  |  |
| 16 | src/server/common/helpers/logging/log-fields.js | 5 | Major | duplication | Commit 0888c8c made definedOnly (log-fields.js:3-6) drop '' as well as null, so 'what counts as no value' now has two homes: definedOnly here and isNamed in named-values-text.js:1-2 (null, '' and an empty list). The twins also disagree: animals-frontend log-fields.js:5 still keeps '' (value != null), so the same empty reference or user id is written as event.reference/user.id there and left off here (AC 7). | one function decides whether a value is written to a log field, used by both log-fields.js and named-values-text.js, and every Node twin applies the same rule. | export isNamed (or a renamed hasValue) from named-values-text.js, filter definedOnly through it, and make the same change in the animals and plants frontends. | Merged | — | merged into #34 |
| 17 | test-helpers/ecs-log-lines.test.js | 121 | Major | test-readability | The two test.fails tests (lines 121 and 133), titled 'Should fail the running test on a line CDP would not keep whole', pass whenever anything in their body fails: a thrown TypeError, a broken import or a renamed export turns them green just as the CDP check's soft assertion does. Nothing asserts that the failure is the 'what CDP would not keep' one for dropped cdp-fields. | each test passes only when the recorder fails the test for the dropped cdp-fields path, and fails for any other error. | drop test.fails and read the soft failure the recorder raised (for example through an onTestFailed handler or by having the recorder report into a supplied expect), then assert it names 'dropped cdp-fields'. | Merged | — | merged into #35 |

## Repository Verdict
**Status:** NEEDS ATTENTION

## Refresh Summary (2026-12-17)

**Commit reviewed:** be84287701bc39a8c9293a9aaf5e7a9c3854cf89
**Files refreshed:** 53 (PR files changed since the last review, plus coverage gaps; files brought in only by merges of origin/main were left out)
**New items added:** 4, before findings that share a root were merged into owner items
**Open items now:** 2 (pending, Discuss, or Fix not done)
**Reviewer PR comments (amieljemei, 10 Dec), checked against this commit:** Fixed 45, Partly fixed 2, Not done 0, Declined 11, Out of ticket 22 (of 80 rows). Detail: [comment-check/trade-imports-ins-administration.md](comment-check/trade-imports-ins-administration.md)

Scope: EUDPA-808 only. Lines identical on origin/main, or deferred to EUDPA-909, 911 or 912 and confirmed older than this branch, are out of ticket and raise no item.
