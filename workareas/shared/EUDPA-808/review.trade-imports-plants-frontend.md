# Repository Review: trade-imports-plants-frontend

**PR:** #191
**Commit reviewed:** f8cf1ad1019ddcf7fdfaaeace7a1c2b70bc4d3a3
**Files Changed:** 72

## Summary
Plants frontend maps most journey lines through journeyLogArguments, but the missing-organisationId sign-in has no user.id (no userFields helper), catchAll inlines the Boom instead of journeyLogArguments, and architecture.md still shows the old eventFields spread. Nested-keys stay inside mergeLineFields; metric names join with +.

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
| `src/config/nunjucks/context/context.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/config/nunjucks/context/context.test.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/app/docs/architecture.md` | SAFE | 0 | 0 | 0 |
| `src/server/app/engine/journey.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/app/engine/journey.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/engine/test-support.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/app/services/persistence/records/real/http/get-fulfilment.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/services/persistence/records/real/http/send.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/app/services/persistence/records/real/real.requests.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/docs/add-a-page.md` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/address-book-picker/paging-test-support.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/address-book-picker/picker-routes.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/address-book-picker/render.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/address-book-picker/save-selection.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/address-book-picker/save-selection.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/amend/controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/amend/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/cancel-amend/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/commodity-type/controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/commodity-type/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/confirmation/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/dashboard/controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/dashboard/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/declaration/controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/declaration/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/delete-notification/controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/delete-notification/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/notification-actions/controller.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/features/notification-actions/controller.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/flow/entry-guard.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/sets/high-risk-plants/journeys/linear/flow/save-and-continue.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/shared/kit.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/shared/kit.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/shared/trail.js` | SAFE | 0 | 0 | 0 |
| `src/server/app/shared/trail.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/auth/controller.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/auth/controller.test.js` | SAFE | 0 | 1 | 0 |
| `src/server/common/helpers/backend-client/backend-fetch.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/common/helpers/backend-client/backend-fetch.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/errors.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/common/helpers/errors.test.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/common/helpers/logging/journey-log-arguments.js` | NEEDS ATTENTION | 0 | 2 | 0 |
| `src/server/common/helpers/logging/journey-log-arguments.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/log-fields.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/log-fields.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/logger-options.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/logger.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/logger.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/message-naming.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/message-naming.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/named-values-text.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/named-values-text.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/request-log-fields.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/request-log-fields.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/request-logger.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/logging/request-logger.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/metrics/external-call-metrics.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/common/helpers/metrics/external-call-metrics.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/metrics/publish-metrics.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/metrics/publish-metrics.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/metrics/request-metrics.js` | NEEDS ATTENTION | 0 | 1 | 0 |
| `src/server/common/helpers/metrics/request-metrics.test.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/helpers/start-server.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/test-helpers/ecs-log-lines.js` | SAFE | 0 | 0 | 0 |
| `src/server/common/test-helpers/ecs-log-lines.test.js` | SAFE | 0 | 0 | 0 |

## Positive Observations
logDestination is always exported. Nested-keys and JSON tokens live inside the functions that use them. Declaration refused uses the same message as animals. journeyLogArguments already exists and is used on declaration, delete, dashboard and kit.

## Test Coverage
- Unit tests: Present for log-fields, journey-log-arguments, errors, auth
- Integration tests: N/A
- Gap: the missing-organisationId log test is titled with no crn and asserts no user object, locking in the missing user.id

## Risk Assessment
**Overall Risk:** Medium
**Rationale:** Sign-in refusal cannot be searched by user, and catchAll logs a different error object from animals (AC7).

| # | File | Line | Severity | Category | Issue | Must | One way | Disposition | Status | Notes |
|---|------|------|----------|----------|-------|------|---------|-------------|--------|-------|
| 1 | src/auth/get-oidc-config-with-retry.js | 19 | Major | logging | The exhausted-retry throw interpolates discoveryUrl and attempt into Error text (lines 19-22), same as ins-frontend get-oidc-config-with-retry.js:19-22. A later { err } line puts the URL and count in error.message. | the exhausted discovery error has fixed text; the URL and attempt live in mapped fields on the log line. | throw new Error('OIDC discovery failed', { cause: err }). | Merged | — | merged into #12 |
| 2 | src/config/nunjucks/context/context.js | 29 | Major | comments | activeNavigationItem JSDoc explains dashboard section-wide navigation rather than only this function's return, same as animals context.js:29. | the JSDoc states only this function's contract. | delete it; the name and return already say which nav item is active. | Merged | — | merged into #13 |
| 3 | src/config/nunjucks/context/context.test.js | 202 | Major | test-readability | Title says the Webpack Manifest file is not available; the assertion is message Webpack manifest not found with tenant.manifestName assets-manifest.json. | the title states the fixed message and mapped field the assertion proves. | Should log Webpack manifest not found with tenant.manifestName assets-manifest.json. | Fix | Done | 69190a7 |
| 4 | src/server/app/engine/journey.js | 19 | Major | comments | registerJourneyCookie JSDoc tells the caller when to call it (after registerSetMount and configureSession) instead of stating only this function's contract, same as animals journey.js:18. | the JSDoc states only the exported function's contract, with no caller schedule. | drop the Call it inside... sentence. | Merged | — | merged into #14 |
| 5 | src/server/app/engine/test-support.js | 142 | Major | comments | expectOneLogged JSDoc restates the assertion (exactly one ECS line). refusalLogged JSDoc at 146 describes event/tenant layout instead of only this helper's return. | test-support helpers have no comments that restate assertions or the ECS layout. | delete both JSDoc blocks; the names expectOneLogged and refusalLogged already say it. | Fix | Done | 051866e |
| 6 | src/server/app/services/persistence/records/real/http/send.js | 13 | Major | structure | BACKEND_REFUSAL_LOG_MESSAGE sits at module scope though only refuseUnlessOk (line 60) reads it. Animals send.js:67 writes the same 'Backend refused request' string in the function. | a literal used by one function lives in that function. | put the message string in refuseUnlessOk as animals does. | Won't Fix | — | send.js:13 exported and imported by kit.test.js:30 and real.requests.test.js:16 (allowed by code-quality.md:60) |
| 7 | src/server/app/sets/high-risk-plants/journeys/linear/features/address-book-picker/paging-test-support.js | 39 | Major | comments | describePaging JSDoc narrates every picker's stub list and Denmark search instead of only this helper's contract. | the JSDoc states only this helper's contract, with no stub-list story. | delete the JSDoc; the function name and parameters already say it. | Fix | Done | 1bc8020 |
| 8 | src/server/auth/controller.js | 36 | Major | logging | The missing-organisationId sign-in refusal logs only the fixed message (plants auth/controller.js:36-38). Animals auth/controller.js:35-37 puts user.id through userFields({ userId: profile.sub }) on the same message, and ins-frontend auth/controller.js:57-59 puts user.id through userFields({ userId: profile.crn }). Support cannot search the plants line by user. | the plants missing-organisationId sign-in line carries user.id in user.id, as the animals and INS frontend twins do. | log userFields({ userId: profile.sub }) beside the fixed message, and add userFields to plants log-fields.js. | Fix | Done | ea5d0f4 |
| 9 | src/server/auth/controller.test.js | 228 | Major | test-readability | The missing-organisationId log test is titled 'with no crn' and asserts no user object (controller.test.js:228-238). Animals controller.test.js:206-217 is titled 'with the token subject as user.id' and asserts user.id. The plants test locks in the missing user.id on the production line. | the plants missing-organisationId log test proves user.id is on the line, matching animals. | copy the animals title and user.id assertion, once the production line carries userFields. | Merged | — | merged into #8 |
| 10 | src/server/common/helpers/backend-client/backend-fetch.js | 39 | Major | comments | The JSDoc on backendFetch (lines 39-44) describes the caller (any other failure is thrown to the caller) rather than only this function's contract. | the doc comment states only the exported contract, with no mention of callers. | drop the thrown-to-the-caller sentence; the @throws or the name fetchRetryingConnection already says the rest. | Merged | — | merged into #15 |
| 11 | src/server/common/helpers/errors.js | 31 | Major | duplication | catchAll assembles the request-failed line inline with errFieldUnlessLogged, eventFields and tenantFields (plants errors.js:31-39). Animals errors.js:36-47 builds the same line through journeyLogArguments, including the cause (response.data?.cause ?? response). Two homes for one catchAll rule, and plants logs the Boom response rather than its cause. | one helper owns the journey catchAll failure line in both twins, and the logged error is the cause when present. | plants catchAll calls journeyLogArguments with journeyId, err: response.data?.cause ?? response, and dataset, as animals does. | Merged | — | merged into #11 |
| 12 | src/server/common/helpers/errors.test.js | 47 | Major | test-readability | Title Should provide expected Not Found page does not say the 404 page title or status the assertions prove. The INS twin names Page not found with a 404 for an unknown path. | the title states the 404 Page not found outcome the assertions prove. | match the INS twin title. | Fix | Done | ce1c82c |
| 13 | src/server/common/helpers/logging/journey-log-arguments.js | 8 | Major | duplication | errorFieldsOf decides an already-logged error via errFieldUnlessLogged (plants journey-log-arguments.js:8-12). Animals journey-log-arguments.js:8-11 decides the same rule via isErrorLogged. Both helpers exist in each twin's logged-error.js, so the already-logged rule has two homes. | one helper owns the already-logged decision; both journey frontends call it from errorFieldsOf. | both twins call errFieldUnlessLogged, or both call isErrorLogged, and delete the unused helper. | Merged | — | merged into #10 |
| 14 | src/server/common/helpers/logging/journey-log-arguments.js | 8 | Major | duplication | errorFieldsOf uses errFieldUnlessLogged then checks .err; animals uses isErrorLogged from the same helper for the same rule | both journey frontends decide whether an error is already logged the same way. | both call errFieldUnlessLogged, or both call isErrorLogged. | Merged | — | merged into #10 |
| 15 | src/server/common/helpers/metrics/external-call-metrics.js | 46 | Major | comments | recordExternalCallInBackground JSDoc lists EMF metric names, CloudWatch tags and a one-minute availability publish rather than only this function's contract. | the JSDoc states only this function's contract. | delete it; the name and parameters already say it records a finished external call. | Fix | Done | 92a2d57 |
| 16 | src/server/common/helpers/metrics/request-metrics.js | 116 | Major | comments | requestMetrics JSDoc lists http.server.requests tags, journey.validation.failure and call-count config rather than only the plugin's contract. | the plugin JSDoc states only this plugin's contract. | delete it; register already logs Request metrics registered with callCountMetrics. | Fix | Done | db58a68 |
| 17 | src/server/app/docs/architecture.md | 303 | Major | comments | The canonical declaration refusal still spreads eventFields / tenantFields. declaration/controller.js:59-67 already calls journeyLogArguments. Animals architecture.md:294-305 already shows that helper. | the example is the call the controller makes. | copy the animals architecture.md journeyLogArguments block. | Fix | Done | 864992b |
| 18 | src/server/app/shared/kit.js | 316 | Major | comments | PR comment #63 (amieljemei): recoverableSave's @param [ids] still says 'ids to log beside the journey id', though this branch now writes them through journeyLogArguments (organisationId as tenant.id, other ids in tenant.message); a9b13f9 only changed logRefusal's doc | the [ids] param doc says where the ids go, as logRefusal's doc now does. | '@param {object} [ids] - named in tenant.message, except an organisationId, written as tenant.id.' |  |  |  |
| 19 | src/auth/get-oidc-config-with-retry.test.js | 85 | Major | duplication | PR comment #2 (amieljemei): the one-retry test still hand-writes the timed-out ECS error block (type, message, code, stack_trace) beside discoveryFailureLine, which builds the same error through ecsError; this branch edited that expected line and added the second copy, so the shape has two homes in the file | the expected timed-out error line has one home in this file and both tests use it. | expect(logger.entries).toEqual([discoveryFailureLine({ level: 'warn', message: 'OIDC discovery failed, retrying', attempt: 1 })]) in the one-retry test. | Merged | — | merged into #38 |
| 20 | src/auth/get-oidc-config-with-retry.test.js | 105 | Major | test-readability | The give-up title ends 'records four failed defra-id openid-configuration calls, marked as logged', so 'marked as logged' reads as a claim about the recorded calls; the assertion it stands for is isErrorLogged(error) on the thrown error (:114). Same title in animals get-oidc-config-with-retry.test.js:123; ins-frontend :109 puts it after 'throws an error'. | the title says the thrown error is marked as logged, in both journey-frontend twins. | '...logs the discovery URL and final attempt, throws an error marked as logged, and records four failed defra-id openid-configuration calls'. |  |  |  |
| 21 | src/server/app/docs/architecture.md | 316 | Major | comments | Regression of #17: the canonical declaration-refusal example (architecture.md:316-325) passes journeyId, reason and concurrencyToken, but the call it names now also passes organisationId: organisationIdOf(request) (declaration/controller.js:64, added by 39e4538 for item 20). The same section (:248-250) says 'Declaration refused' carries tenant.id, so the example contradicts the paragraph above it and is not the call the controller makes. | the example is the call declaration/controller.js makes, organisationId included. | add 'organisationId: organisationIdOf(request),' to the example's object. |  |  |  |
| 22 | src/server/app/services/persistence/records/real/real.requests.test.js | 214 | Major | duplication | The new user.id test (:214-246) copies the next test's set-up (503 'Unavailable' mock, the same replaceFulfilment call, :248-260) and asserts the same whole 'Backend refused request' line (:262-276) apart from user.id. Nothing says why both exist: the second test's title ('Should log a refused write with its error, ... and the status') does not say it is the case with no signed-in user, so the pair reads as one test written twice. | the 503 refused-write case has one test with the signed-in user's user.id, or two tests whose titles name the case each sets up (signed in, not signed in) and share the set-up. | fold the user.id assertion into the refused-write test by running it under withUserId, and delete :214-246. | Merged | — | merged into #40 |
| 23 | src/server/app/sets/high-risk-plants/journeys/linear/features/declaration/controller.test.js | 153 | Major | test-readability | The Declaration refused expectation writes tenant.id as the bare literal organisationId: '5900001' (:153). The value is the organisation journeyRequest signs in with, which test-support.js:43 names authenticatedCredentials.organisationId; the sibling tests assert it by that name (amend/controller.test.js:86, confirmation/controller.test.js:167). A reader cannot tell where '5900001' comes from, the gap comment row #16 closed in real.requests.test.js. | the expected tenant.id names the fixture it comes from. | import authenticatedCredentials from engine/test-support.js and write organisationId: authenticatedCredentials.organisationId. | Merged | — | merged into #39 |
| 24 | src/server/auth/controller.js | 15 | Major | structure | signInIdsFields spreads tenantFields({ organisationId }) (controller.js:15-18), but its only call (:43-45) sits inside if (!profile.organisationId), so tenant.id is written only for an empty-string organisationId and never for a real one. The animals twin (auth/controller.js:17-20, :42-44) has the same dead half. | the missing-organisationId sign-in line builds only the fields its branch can carry, in both twins. | log userFields({ userId }) directly on that line and delete signInIdsFields. | Merged | — | merged into #36 |
| 25 | src/server/auth/controller.js | 16 | Major | duplication | The sign-in refusal derives user.id from profile.crn (controller.js:16), while every other line derives it from userIdOf -> buildActor(credentials).id, String(contactId) (user-id.js:7, actor-helpers.js:10). One rule, the signed-in user's id, has two homes and two names (crn, contactId); profile.crn is payload.contactId unconverted (plugins/auth.js:42), so the two can differ in type. | one function owns how the signed-in user's id is derived, and the sign-in line calls it. | userFields({ userId: buildActor(profile)?.id }) or a userIdOf variant that takes credentials. |  |  |  |
| 26 | src/server/common/helpers/logging/logged-error.js | 8 | Major | duplication | Deleting errFieldUnlessLogged left its rule written twice: index.js:18 inlines isErrorLogged(error) ? {} : { err: error } (added in cbb792e after the helper was removed), and journey-log-arguments.js:9 writes the same decision in errorFieldsOf. The 'err only when not already logged' rule now has two homes. | one function owns whether err goes on a line for a possibly already-logged error, and both index.js and journeyLogArguments call it. | keep an exported errFieldUnlessLogged in logged-error.js and have errorFieldsOf and index.js use it. |  |  |  |
| 27 | src/server/common/helpers/start-server.test.js | 53 | Minor | structure | The httpProxy isolation of the 'When server starts' block (restoreConfigAfterEach(['httpProxy']) at :53 and config.set('httpProxy', null) at :56), from commit 4738739 'fix(tests): clear httpProxy in start-server.test.js', is still in the net diff. It is a test-isolation fix to main's block, not EUDPA-808 logging work. | the httpProxy isolation change ships in its own PR, and this PR's diff of start-server.test.js holds only logging work. | revert those two lines here and raise them on their own branch. |  |  |  |
| 28 | src/server/common/helpers/user-id.js | 5 | Major | structure | user-id.js adds a second AsyncLocalStorage (storage, currentUserId, withUserId at :5-11) that mirrors organisation-id.js's (storage, currentOrganisationId, withOrganisationId at organisation-id.js:3, :24-27). runInRequestContext (set-context.js:81-84) always enters both together, so one request's identity is held by two parallel mechanisms. The animals twin does the same. | the request's organisation and user ids are bound by one mechanism, mirrored in both journey frontends. | one request-identity store holding { organisationId, userId }, with currentOrganisationId and currentUserId reading from it. | Merged | — | merged into #37 |

## Repository Verdict
**Status:** NEEDS ATTENTION

## Refresh Summary (2026-12-17)

**Commit reviewed:** 4f196690c7e3e385430400780cbcec8896b30f7b
**Files refreshed:** 68 (PR files changed since the last review, plus coverage gaps; files brought in only by merges of origin/main were left out)
**New items added:** 9, before findings that share a root were merged into owner items
**Open items now:** 6 (pending, Discuss, or Fix not done)
**Reviewer PR comments (amieljemei, 10 Dec), checked against this commit:** Fixed 56, Partly fixed 4, Not done 1, Declined 7, Out of ticket 13 (of 81 rows). Detail: [comment-check/trade-imports-plants-frontend.md](comment-check/trade-imports-plants-frontend.md)

Scope: EUDPA-808 only. Lines identical on origin/main, or deferred to EUDPA-909, 911 or 912 and confirmed older than this branch, are out of ticket and raise no item.
