# Repository Review: trade-imports-routing-proxy

**PR:** #18
**Commit reviewed:** ccef6f61c8418ee99609e6b84b2dba9842224478
**Files Changed:** 0

## Summary
Empty diff for branch coordination only. The PR carries no logging helpers, call sites or guides.

## File Analysis Summary

No files in the ticket-scoped diff.

## Positive Observations
Routing-proxy stays out of the logging rollout until it forwards traffic.

## Test Coverage
- Unit tests: N/A (no diff)
- Integration tests: N/A (no diff)

## Risk Assessment
**Overall Risk:** Low
**Rationale:** No code in the ticket-scoped diff.

| # | File | Line | Severity | Category | Issue | Must | One way | Disposition | Status | Notes |
|---|------|------|----------|----------|-------|------|---------|-------------|--------|-------|
| 1 | package.json | 1 | Major | logging | The pull request changes no files, so the routing proxy has no CDP log pipeline check | npm test runs recorded lines through @defra/cdp-log-pipeline 0.1.0 and fails when a retained field is dropped. | add the exact-pinned devDependency and the ecs-log-lines helper the other Node services use. | Auto-Resolved | — | branch now pins @defra/cdp-log-pipeline 0.1.0 and runs lines through test-helpers/ecs-log-lines.js (verified 17 Dec at bfa4291) |
| 2 | src/server/plugins/request-logger.js | 14 | Major | logging | Request logs still use hapi-pino's default message and still log req and res | completed and failed requests log a fixed message with nested request fields, and do not log req or res. | set the messages Request completed and Request failed and the nested fields the other Node services write. | Fix | Done | Fixed request messages and nested request fields.; 94b3041 |
| 3 | src/server/common/helpers/start-server.js | 10 | Major | logging | The startup log puts the address and port in the message | the startup message is fixed text and the port is in tenant.message. | keep Server started successfully and put the port in tenant.message. | Fix | Done | Port goes in tenant.message.; 94b3041 |
| 4 | src/config/nunjucks/context/context.js | 27 | Major | logging | A missing Vite manifest is logged with the file name in the message | the message is fixed text and the manifest name is in tenant.message. | log Vite manifest not found with the basename in tenant.message. | Fix | Done | Manifest name goes in tenant.message.; 94b3041 |
| 5 | src/server/common/helpers/errors.js | 29 | Major | logging | A server error logs the stack as the message | the message is fixed text and the throwable is logged as the error. | request.logger.error({ err: response }, 'Request failed'). | Fix | Done | Server errors log the throwable.; 94b3041 |
| 6 | src/index.js | 11 | Major | logging | An unhandled rejection logs the error text as the message | the message is fixed text and the rejection is logged as the error. | logger.error({ err: error }, 'Unhandled rejection'). |  | Done | 94b3041 |
| 7 | test-helpers/ecs-log-lines.js | 130 | Major | structure | PR comment #21 (amieljemei): recordLogsWrittenTo is still exported though no service test in this repo imports it (only its own test.fails in ecs-log-lines.test.js), and recordingLogger's onLine option has no caller in this repo | the helper builds and exports only what this repo's service tests reach. | make recordLogsWrittenTo a module helper without JSDoc and drop its self-test, and drop recordingLogger's unused onLine option, or have a routing-proxy service test that needs them | Merged | — | merged into #35 |
| 8 | src/server/plugins/logger-options.js | 26 | Major | coverage-gap | PR comment #15 (amieljemei): errorFieldsOf passes err.code (or cause.code) through untyped, so a numeric code is written as a number though logging.md:38 says error.code is a string, and no test shows a non-string code written as a string | error.code is shown written as the string the guide sets. | write code as String(code) in errorFieldsOf and add a logger.test.js case with a numeric code expecting the string, mirrored in the twin logger-options.js files |  |  |  |
| 9 | src/config/nunjucks/context/context.js | 33 | Major | logging | AC 7: one event, two messages. The Vite manifest read failure logs 'Vite manifest could not be read' here (context.js:33), while its twin in trade-imports-ins-administration, which reads the same .public/.vite/manifest.json with the same fields ({ err, ...tenantFields({ manifestPath }) }), logs 'Asset manifest could not be read, falling back to unhashed asset paths' (ins-administration context.js:47). Support searching by message finds only one service's line. | the routing proxy and ins-administration log a failed Vite manifest read under one fixed message, with the same fields. | pick one of the two messages and use it in both context.js files and their context.test.js assertions. |  |  |  |
| 10 | src/config/nunjucks/context/context.test.js | 45 | Major | comments | '// Return JSON string' at context.test.js:45 and :142 restates the mockReadFileSync.mockReturnValue of a JSON string directly below it. This ticket rewrote this file's logging set-up and assertion; the ins-administration twin deleted the same two comments under its ledger item 2 (feaa176), so the twins now differ. | context.test.js holds no comment that restates the mocked return below it. | delete both comments, as ins-administration did. |  |  |  |
| 11 | src/server/common/helpers/logging/log-fields.js | 5 | Major | duplication | The 'no value' rule now has two homes, and the twins disagree on it. 641db21 copied the empty-string check into definedOnly (log-fields.js:5, value != null && value !== '') beside isNamed (named-values-text.js:2, value != null && value !== '' && not an empty list), so one folder holds two versions of the same rule. Across twins, animals-frontend and plants-frontend log-fields.js:5 still keep '' (value != null), so tenantFields({ organisationId: '' }) writes no tenant here (log-fields.test.js:37 pins it) but tenant.id '' there: the same call gives different fields (AC 7). | one function decides which values are no value for both tenant fields and tenant.message, and every twin copy of log-fields.js applies the same rule. | export isNamed from named-values-text.js (or a shared no-value helper), have definedOnly filter with it, and mirror that in the animals, plants, ins-frontend and ins-administration copies. | Merged | — | merged into #34 |
| 12 | src/server/common/helpers/start-server.test.js | 92 | Major | test-readability | The title 'Should log failed startup message' (start-server.test.js:92) claims a log line, but the test only asserts that startServer rejects with 'Server failed to start' (:95-97); no line is recorded or checked, and start-server.js logs nothing on that path. This ticket rewrote the file's log assertions, so the title now misleads beside the tests that do pin lines. The ins-administration twin replaced it with 'Should reject with the address-in-use error' (ins-administration start-server.test.js:89). | the title states only what the test proves, that a failing server build makes startServer reject with its error. | retitle it 'Should reject with the error the server build failed with', or take the ins-administration twin's port-held test. |  |  |  |

## Repository Verdict
**Status:** NEEDS ATTENTION (refreshed 2026-12-17)

## Refresh Summary (2026-12-17)

**Commit reviewed:** bfa4291c74f90f10c08797c353282cfe78d51b1a
**Files refreshed:** 25 (PR files changed since the last review, plus coverage gaps; files brought in only by merges of origin/main were left out)
**New items added:** 4, before findings that share a root were merged into owner items
**Open items now:** 5 (pending, Discuss, or Fix not done)
**Reviewer PR comments (amieljemei, 10 Dec), checked against this commit:** Fixed 27, Partly fixed 2, Not done 0, Declined 4, Out of ticket 3 (of 36 rows; #34 split: message Fixed, test half Declined, counted Declined). Detail: [comment-check/trade-imports-routing-proxy.md](comment-check/trade-imports-routing-proxy.md)

Scope: EUDPA-808 only. Lines identical on origin/main, or deferred to EUDPA-909, 911 or 912 and confirmed older than this branch, are out of ticket and raise no item.
