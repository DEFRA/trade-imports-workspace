# Repository Review: trade-imports-ins-frontend

**PR:** #135
**Commit reviewed:** 610cead480e559fe0a715444d719937ace7b811c
**Files Changed:** 77

## Summary
INS frontend has userFields on the missing-organisationId sign-in, an always-exported logDestination, and parseFailureWithoutInput for JSON refusal bodies. Metric names are joined with ', ' (the tenant.message pair separator). NESTED_KEYS_JOINED_ONE_LEVEL_DEEP is still module-scope; this PR owns that one-rule item. logDestination as a function name collides with the pino stream.

## File Analysis Summary

| File | Verdict | Critical | Major | Minor |
|------|---------|----------|-------|-------|
| `package-lock.json` | SAFE | 0 | 0 | 0 |
| `package.json` | SAFE | 0 | 0 | 0 |
| `src/auth/get-oidc-config-with-retry.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/auth/get-oidc-config-with-retry.test.js` | SAFE | 0 | 0 | 0 |
| `src/auth/get-oidc-config.test.js` | SAFE | 0 | 0 | 0 |
| `src/auth/refresh-tokens.test.js` | SAFE | 0 | 0 | 0 |
| `src/auth/token-exchange-timer.test.js` | SAFE | 0 | 0 | 0 |
| `src/auth/verify-token.test.js` | SAFE | 0 | 0 | 0 |
| `src/auth/wreck-agent.js` | SAFE | 0 | 0 | 0 |
| `src/auth/wreck-agent.real.test.js` | SAFE | 0 | 0 | 0 |
| `src/config/nunjucks/context/context.js` | SAFE | 0 | 0 | 0 |
| `src/config/nunjucks/context/context.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/docs/add-a-page.md` | SAFE | 0 | 0 | 0 |
| `src/server/app/docs/architecture.md` | SAFE | 0 | 0 | 0 |
| `src/server/app/docs/features.md` | SAFE | 0 | 0 | 0 |
| `src/server/app/docs/testing.md` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/add/add.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/add/add.controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/address-type/address-type.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/address-type/address-type.controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/delete/delete.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/edit/edit.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/handshake-context.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/handshake-context.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/list/list.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/list/list.controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/list/list.tabs.controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/list/list.type-filter.controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/record-id-params.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/return-to.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/return-to.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/transporter-navigation.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/transporter-save.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/transporter/commercial-transporter.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/transporter/commercial-transporter.controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/transporter/delete.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/transporter/edit.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/transporter/private-transporter.controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/transporter/transporter-type.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/transporter/view.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-book/view/view.controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-lookup-spike/controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/address-lookup-spike/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/dashboard/view-model/list.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/dashboard/view-model/list.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/features/notification-type/controller.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/app/features/notification-type/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/services/dependency-operations.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/services/http/request-dependency.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/services/http/request-dependency.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/auth/controller.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/auth/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/auth/idm-sign-in.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/auth/idm-sign-in.proxy.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/auth/idm-sign-in.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/errors.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/errors.test.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/common/helpers/logging/log-fields.js` | NEEDS ATTENTION | 0 | 3 | 0 |
| `src/server/common/helpers/logging/log-fields.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/logger-options.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/logger.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/logger.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/named-values-text.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/named-values-text.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/request-log-fields.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/request-log-fields.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/request-logger.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/request-logger.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/metrics/external-call-metrics.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/common/helpers/metrics/external-call-metrics.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/metrics/publish-metrics.js` | NEEDS ATTENTION | 0 | 2 | 0 |
| `src/server/common/helpers/metrics/publish-metrics.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/start-server.js` | SAFE | 0 | 1 | 0 |
| `src/server/common/helpers/start-server.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/test-helpers/ecs-log-lines.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/test-helpers/ecs-log-lines.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/test-helpers/module-logger-lines.js` | SAFE | 0 | 0 | 0 |

## Positive Observations
userFields matches animals. parseFailureWithoutInput is the right sanitiser for this client's JSON parse. ecs-log-lines keeps JSON_TOKENS inside topLevelKeysOf. catchAll unwraps the cause.

## Test Coverage
- Unit tests: Present for log-fields, logger, metrics, errors, auth
- Integration tests: N/A
- Gap: errors.test.js title claims support can see why a reference-data outage happened, but only asserts error.message connect ECONNREFUSED

## Risk Assessment
**Overall Risk:** Medium
**Rationale:** Mapped fields are in place, but metric-name joining and a colliding helper name can mislead support, and idm-sign-in swallows decode failures.

| # | File | Line | Severity | Category | Issue | Must | One way | Disposition | Status | Notes |
|---|------|------|----------|----------|-------|------|---------|-------------|--------|-------|
| 1 | src/auth/get-oidc-config-with-retry.js | 19 | Major | logging | The exhausted-retry throw interpolates discoveryUrl and attempt into Error text (lines 19-22). A later { err } line therefore puts the URL and count in error.message. Plants get-oidc-config-with-retry.js:19-22 is the same. | the exhausted discovery error has fixed text; the URL and attempt live in mapped fields on the log line. | throw new Error('OIDC discovery failed', { cause: err }) and log url.full plus tenant.message attempt where the throw is logged. | Merged | — | merged into #12 |
| 2 | src/server/app/features/notification-type/controller.js | 94 | Major | naming | logDestination (lines 94-109) writes a notification-type choice line; the name predicts the pino stream exported from logger-options.js as logDestination. | the helper that logs the chosen type and URL is named for that, not for the process log destination. | rename to logChosenNotificationType or similar and leave logger-options.logDestination as the stream. | Fix | Done | 5120a39 |
| 3 | src/server/auth/controller.js | 23 | Major | comments | renderUnableToSignIn JSDoc describes the unauthorised page copy rather than only this function's contract. | the JSDoc states only the exported function's contract, with no page copy. | delete the JSDoc; the function name already says it renders unable-to-sign-in. | Fix | Done | 232bd96 |
| 4 | src/server/auth/idm-sign-in.js | 71 | Major | error-handling | unverifiedClaimsOf swallows every decode failure with an empty catch (lines 69-73) and returns {}. The decode failure that led to IDM ID token refused is then logged without that cause. | a failure to decode the ID token is not swallowed. | let claimsOf throw and log { err } on that path, or log the decode failure before returning empty claims. | Fix | Done | 162dfad; Reversed by the re-review's IF M1: the token is decoded once before verifyToken and a decode failure is refused with { err }; the extra warn line is gone. Uncommitted. |
| 5 | src/server/common/helpers/errors.test.js | 219 | Major | test-readability | Title says a reference data outage is logged so support can see why; the assertion only checks error.message connect ECONNREFUSED. dataset countries is in the set-up and never asserted, and catchAll does not write tenant.dataset. | the title states only what the assertions prove. | title it Should log the Boom cause in place of the Boom when Request failed, and drop the unused dataset set-up. | Fix | Done | 74c045c |
| 6 | src/server/common/helpers/logging/log-fields.js | 30 | Major | structure | NESTED_KEYS_JOINED_ONE_LEVEL_DEEP is module-scoped; animals and plants keep it inside mergeLineFields, the only function that reads it | the nested-keys list lives in mergeLineFields in every frontend log-fields.js. | move the const into mergeLineFields as animals-frontend does. | Merged | — | merged into #13 |
| 7 | src/server/common/helpers/logging/log-fields.js | 30 | Major | structure | NESTED_KEYS_JOINED_ONE_LEVEL_DEEP (line 30), PARSE_FAILURE_MESSAGE (line 42) and STACK_FRAME (line 43) sit at module scope though each is used by one function. Animals log-fields.js:31 and plants log-fields.js:28 keep the nested-keys list inside mergeLineFields. | each one-function literal lives inside the function that uses it. | move the nested-keys list into mergeLineFields as the journey frontends do, and the parse-failure constants into parseFailureWithoutInput. | Fix | Done | c70ae61 |
| 8 | src/server/common/helpers/logging/log-fields.js | 45 | Major | comments | The JSDoc on parseFailureWithoutInput (lines 45-53) explains why the parser's message quotes input, rather than only stating the exported contract, so the name still needs the comment to be understood. | the exported helper's contract is in its name and, if a doc comment remains, only in @param/@returns. | delete the rationale sentences, or delete the JSDoc if the name is enough. | Fix | Done | 5ed5ef1 |
| 9 | src/server/common/helpers/metrics/external-call-metrics.js | 12 | Major | comments | The ExternalCall typedef JSDoc names address-book and get-address as examples rather than stating only this type's contract. Plants and animals twins omit those service names. | the typedef JSDoc states only the ExternalCall contract, with no other-service examples. | drop the address-book and get-address sentence; keep the fields. | Fix | Done | 5cc4a7a |
| 10 | src/server/common/helpers/metrics/publish-metrics.js | 32 | Major | logging | Metric names are joined with ', ', the same separator tenant.message uses between pairs; animals and plants join with '+' so the list cannot be read as extra pairs | metric names in tenant.message use a separator that is not ', '. | join with '+' as animals-frontend publish-metrics.js. | Fix | Done | aa648e0 |
| 11 | src/server/common/helpers/metrics/publish-metrics.js | 32 | Major | logging | Metric names are joined with ', ' before they go in tenant.message, the same separator logging.md uses between name-value pairs. Animals publish-metrics.js:32 and plants publish-metrics.js:32 join with '+'. Support cannot tell metric names from other tenant pairs. | metric names in tenant.message use a separator that cannot be confused with the pair join. | join names with '+' as the animals and plants publishers do. | Merged | — | merged into #10 |
| 12 | src/server/common/helpers/start-server.js | 13 | Major | logging | The HTTP-proxy start line adds tenantFields({ reason: 'httpProxy' }) (start-server.js:12-15). Animals start-server.js:14 and plants start-server.js:14 log the same fixed message with no extra field. logging.md maps reason to event.reason, and the ticket forbids new data. | the HTTP-proxy start line is the same fixed message as the journey-frontend twins, with no extra tenant or event field. | drop tenantFields from that line as animals-frontend start-server.js:14 does. | Fix | Done | 8580d3d |
| 13 | src/server/common/helpers/logging/log-fields.js | 30 | Major | structure | One rule, 4 findings: ins-frontend #6, ins-frontend #7, ins-administration #5, ins-administration #6 — NESTED_KEYS_JOINED_ONE_LEVEL_DEEP sits at module scope. | one owner holds the nested-keys list; every other place calls it or is deleted. | move the list into mergeLineFields as animals-frontend log-fields.js:31 does; administration matches. | Fix | Done | 326cda4 |
| 14 | src/server/common/helpers/logging/log-fields.js | 3 | Major | duplication | PR comment #27 (amieljemei): the caller guard is gone and both now drop '', but 'a blank value is absent' still has two homes that disagree: definedOnly (log-fields.js:3-6) keeps an empty list, isNamed (named-values-text.js:1-2) drops it | one helper decides that a blank value is absent, for event.*, tenant.*, user.* and the tenant.message pairs alike. | export the one predicate (e.g. hasContent) from named-values-text.js, use it in definedOnly, and delete the second copy |  |  |  |
| 15 | src/server/app/features/notification-type/controller.test.js | 358 | Major | test-readability | PR comment #57 (amieljemei): the refusal tests (204, 216) and two hand-over/return tests now assert levelledMessages(), but 'logs no warning' (358-366) still checks one message is absent, and the returning hand-over test.each (132-157) checks per message with an absence check at 142, so another line under another message still passes | the 'logs no warning' test and the returning hand-over test.each assert the exact set of lines the request writes, with no per-message absence check. | expect(levelledMessages()).toEqual([...]) in both, as the refusal tests at 204 and 216 do, and drop expect(loggedWith(RETURN_MESSAGE)).toEqual([]) |  |  |  |
| 16 | src/server/app/features/address-book/transporter/transporter-type.controller.js | 62 | Major | logging | PR comment #48 (amieljemei): the start line now goes through request.logger (url.path, http.request.id from the binding), but it still carries no user.id. The reply counts #48 fixed under #106, whose Must leaves user.id out. Note: main logged no user here, so adding it may break the ticket's 'no new data' rule | decide whether the 'Starting a new transporter' line carries user.id beside tenant.id (record-id-params.js:36 now does). If yes: spread userFields({ userId: request.auth.credentials.crn }) and assert it in transporter-type.controller.test.js. If no: reply on the PR saying why (no new data) |  |  |  |  |
| 17 | src/server/app/features/address-book/add/add.controller.test.js | 221 | Major | naming | One reader has two names in this file: the top-level describe added by 453da94 takes recordEcsLogLines().linesWithMessage as linesWithMessage (:221, and the expectAddressAddedLine/expectCreateFailedLine parameters at :105, :119), while the five nested describes alias the same reader as loggedWith (:440, :527, :932, :1189, :1390). | the reader of lines written with a message has one name throughout add.controller.test.js. | destructure linesWithMessage: loggedWith at :221 and name the two expect helpers' parameter loggedWith, or drop the loggedWith alias in every describe. |  |  |  |
| 18 | src/server/app/features/address-book/address-type/address-type.controller.test.js | 161 | Major | duplication | The hand-over test spells out the organisation info line by hand (ecsLine with url.path, ecsRequestFields('POST'), tenant.id and tenant.message, :161-173), though organisationInfoLine in organisation-info-line.test-support.js builds exactly that shape from method and tenantMessage, and this file already uses it for the start line at :199. N-9 (00f4655) promoted the builder and left this local copy. | every address-book test that expects an organisation info line builds it through organisationInfoLine; no hand-built copy of that shape remains in this file. | organisationInfoLine({ method: 'POST', path: addressTypePath(), message, organisationId: ORGANISATION_ID, tenantMessage: `addressType ${ADDRESS_TYPES.TRANSPORTER}` }), and drop the ecsLine and ecsRequestFields imports if unused. | Merged | — | merged into #26 |
| 19 | src/server/app/features/address-book/list/list.test-support.js | 175 | Major | duplication | Two test builders make the same expected address-book refusal: addressBookUnavailableError here (:175-191, a RefusedCallError for address-book with 503 Service Unavailable and a title equal to the status text, so the same message) and addressBookRefusalError in common/test-helpers/address-book-requests.js:338-350 (the same RefusedCallError, 503 by default, wrapped in ecsError). Both came in with this ticket's fix commits (9def418, ccc756c); the list tests call ecsError(addressBookUnavailableError(...)) where ecsError is already inside addressBookRefusalError. | one builder owns the expected ECS error of an address-book refusal, and the list, delete, edit and add tests all call it. | drop addressBookUnavailableError and have the list tests call addressBookRefusalError('list-addresses') / addressBookRefusalError('list-transporters'), keeping the tab-to-operation choice in one small helper if it is needed twice. |  |  |  |
| 20 | src/server/app/features/address-book/record-id-params.test.js | 56 | Major | duplication | The new log test (:56-89, added by 65aad7f) copies the redirect test's set-up line for line: the redirectingRecordIdRouteOptions call, the toolkit stub and the malformed-id request with the same credentials (:39-49 and :58-68), differing only in the fallback path. | the failAction set-up both tests use is written once in this file. | a local failActionCall(fallbackPath, err) that builds the options, toolkit and request and returns the response, called by both tests. |  |  |  |
| 21 | src/server/app/features/address-book/transporter/private-transporter.controller.test.js | 37 | Major | naming | expectRefusedCallErrorLine is renamed on import to expectOrganisationRefusalLine (37-38), a second name for one helper. The name also mispredicts: it asserts 'Failed to create transporter' on a 503 (262-266), which is the address book failing, not an organisation refusing, and the organisation is only the tenant.id the line carries. Added in c3d65c2 (item 41) | the helper is called by the one name address-book-requests.js gives it, and that name predicts every line it is used for. | const { expectRefusedCallErrorLine } = expectationsForRecordLines({}) and call it by that name at 241 and 262 |  |  |  |
| 22 | src/server/app/features/address-book/transporter/transporter-type.controller.test.js | 57 | Major | duplication | The start-line test (57-67) spells the organisation info line out by hand (url.path, ecsRequestFields(), tenant.id) though organisationInfoLine in organisation-info-line.test-support.js:6 builds exactly that line and N-9 (00f4655) made it the one builder the address-book tests share; d03972a added this copy and 00f4655 did not move it over | every address-book test that expects an organisation info line builds it through organisationInfoLine. | expect(linesWithMessage(message)).toEqual([organisationInfoLine({ path: transporterTypePath(), message, organisationId: ORGANISATION_ID })]) and drop the ecsLine/ecsRequestFields imports | Merged | — | merged into #26 |
| 23 | src/server/common/helpers/start-server.test.js | 90 | Major | duplication | Four describes repeat the same start-and-stop set-up: config.set('port', 0), serveOidcDiscovery(), await startServer(), await server.stop({ timeout: 0 }) at 69-74, 90-94, 123-128 and 149-153. N-2/N-3 (7b90631) added two of the copies | the start-then-stop set-up is written once and every test that needs it calls it. | a local startedThenStopped() helper (or a beforeEach in one describe holding the ECS recorder) that sets port 0, serves discovery, starts and stops the server and returns it |  |  |  |
| 24 | src/server/common/helpers/start-server.test.js | 89 | Major | test-readability | The title 'Should log one start line with the port it listens on in tenant.message' claims only the start line, but the test also pins every line a start and stop write, in order (levelledMessages at 103-114, including the Server stopped line). The N-3 claim 'the start test asserts every line it writes' lives in an assertion the title does not name. Animals start-server.test.js:113 is the same | each test's title states what its assertions prove. | split it into 'Should log one start line with the port it listens on in tenant.message' and 'Should write these lines, in order, when it starts and stops', or retitle the one test to name both |  |  |  |
| 25 | src/server/common/test-helpers/address-book-requests.js | 338 | Major | naming | addressBookRefusalError(operation, ...) returns the expected ECS error fields (ecsError(new RefusedCallError(...)): type, message, stack_trace matcher), not an error. The name predicts a RefusedCallError a test could throw or serve; the sibling builders of expected ECS shapes are named for that (ecsError, ecsParseFailure, ecsLine in ecs-log-lines.js). add.controller.test.js:125 and :1347 pass it as a line's error field | the builder's name says it returns the expected ECS error of an address book refusal. | rename it ecsAddressBookRefusal (or expectedAddressBookRefusalError) and update its two add.controller.test.js callers and expectRefusedCallErrorLine |  |  |  |
| 26 | src/server/app/features/address-book/organisation-info-line.test-support.js | 6 | Major | duplication | One rule, 2 findings across 1 repo: trade-imports-ins-frontend#18, trade-imports-ins-frontend#22 — the address-type hand-over test and the transporter-type start-line test spell the organisation info line out by hand though organisationInfoLine builds exactly that line | every expected organisation info line in ins-frontend is built by organisationInfoLine, with no hand-written copy. | replace the ecsLine literals in address-type.controller.test.js:161-173 and transporter-type.controller.test.js:57-67 with organisationInfoLine(...). |  |  |  |

## Repository Verdict
**Status:** NEEDS ATTENTION

## Refresh Summary (2026-12-17)

**Commit reviewed:** 3baee97bc15f1d65197638281ed81b21374dda81
**Files refreshed:** 76 (PR files changed since the last review, plus coverage gaps; files brought in only by merges of origin/main were left out)
**New items added:** 9, before findings that share a root were merged into owner items
**Open items now:** 11 (pending, Discuss, or Fix not done)
**Reviewer PR comments (amieljemei, 10 Dec), checked against this commit:** Fixed 86, Partly fixed 3, Not done 0, Declined 13, Out of ticket 12 (of 114 rows). Detail: [comment-check/trade-imports-ins-frontend.md](comment-check/trade-imports-ins-frontend.md)

Scope: EUDPA-808 only. Lines identical on origin/main, or deferred to EUDPA-909, 911 or 912 and confirmed older than this branch, are out of ticket and raise no item.
