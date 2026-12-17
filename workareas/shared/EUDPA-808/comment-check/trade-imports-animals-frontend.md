# PR comment check: trade-imports-animals-frontend #539 @ f66bd0c5
Counts: Fixed 59, Partly fixed 5, Not done 1, Declined 6, Out of ticket 34 (of 105 rows)

## Author claims that do not hold
- #70 and #87, listed under Fixed: the reply says "The names stay". The recorders (`recordingStream`, `recordLogsWrittenTo`, `recordingLogger`, `recordEcsLogLines`) are not renamed, and the reply gives no reason. The naming part of the Must is not done.
- #2, listed under Fixed: the give-up test is fixed. The retry test (get-oidc-config-with-retry.test.js:102-113) still writes the timed-out ECS error by hand, so the expected error fields still live in two places.
- #30 and #81, "every expected journey line uses it": the shape goes through `expectedJourneyLine`, but the unopened-page message is still a literal in cph-number/controller.test.js:263-264 and animal-identification.controller.test.js:1503-1504, not `UNOPENED_PAGE_LOG_MESSAGE`. journey.test.js:463-476 and :496 and transporters.controller.test.js:1104-1119 keep literal hand-written lines on purpose (446883c6, a0718050). They are literal, so the core of #81 holds.
- #27: the reply says the helper takes `{ reason, tenantMessage }`. It takes `{ reason, ...values }` and passes plain values through `expectedJourneyLine`. The Must still holds: one shape, and no raw ECS objects from callers.
- #75: the reply quotes "does not index, loses a field in, or repeats a key in". The recipe says "a line CDP's log pipeline would not keep whole". It does state the pipeline check, so the Must holds.
- #6: context.test.js is fixed. But the branch added a second local recorder in index.test.js:25-31 (`recordLoggedLines` calls `recordLogsWrittenTo` by hand after `vi.resetModules()` and leaves `log.enabled` set).

## Rows still open in this ticket
- #2, src/auth/get-oidc-config-with-retry.test.js:107, Major. The retry test hand-writes the timed-out ECS error instead of using `discoveryFailureLine`/`ecsError(timedOut())`. Ledger 16.
- #6, src/index.test.js:25, Major. A local recorder for a module imported after a reset, beside `recordEcsLogLines({ resetModules })`. Ledger 17.
- #30, .../features/cph-number/controller.test.js:263, Major. The unopened-page message literal is copied in 2 tests instead of using `UNOPENED_PAGE_LOG_MESSAGE`. Ledger 18.
- #85, src/server/common/helpers/logging/log-fields.js:31, Major. The `url` join is now tested but no line can reach it: the only url line goes to `server.logger`, which has no request record. Merged owner is plants-frontend#80. Ledger 19.
- #87 (Partly fixed) and #70 (Not done), src/server/common/test-helpers/ecs-log-lines.js:135, Major. The JSDoc is unified and the exempt-field list is gone, but the recorders' names still say only "record". Ledger 20.

## Declined by the author
- #47: the restart line now carries `tenant.id` (d69bd906). The organisation on the four paging lines is deferred to EUDPA-917 ("we don't add an organisation where the code has none"). Holds: the ticket invariant is "no new data", and SCOPE puts paging behaviour out. The branch did rewrite those paging lines into ECS fields.
- #82: the records-layer refusals now carry `tenant.id`/`user.id` through `refusalIdsFields` (send.js:20-23). Lines with no organisation in scope go to EUDPA-917. Holds, on the same no-new-data ground. `tenantFields` is the shared owner underneath `journeyLogArguments` and `refusalIdsFields`. Its member #53 is Out of ticket.
- #62, #63, #86, #96 (`isNamed`): the rename is left for one change across all 5 Node copies. Holds: `isNamed` is byte-identical to main's message-naming.js. The branch only renamed the file.

## Out of ticket
All are deferred by the author to EUDPA-909, except where noted. The evidence is from `git diff origin/main...f66bd0c5`.
- #7, #8, #92, #93 (context.test.js manifest JSON and "Should use cache"): the JSON and the cache test match main. The branch only deleted `// Return JSON string` comments next to them.
- #9 (auth.test.js:249): the diff touches only line 177.
- #13-#16 (no-set-singletons.test.js): only the `it.each` changed (07d78951). The header, `callsOf`, `declaredMethods`, `wrappedValueOf` and the gateway test match main.
- #17 (stub.js literals): the declarations match main. 10bbf3fe only deleted the comments above them.
- #21: the WYSIWYG title is on main.
- #29, #49, #45: only the logging calls and imports changed. `refreshesWithoutSaving`, `guardedJourneyPath`, `renderCards` and `renderAnsweredCards` match main.
- #31, #32: the dashboard test changed only at 436-450.
- #34, #105: the delete-notification test changed only at 129-135.
- #35-#39 (add-form-session.js, unsaved-claim.js): only `documentsLogArguments` changed to `journeyLogArguments`. The fallback, the names and the JSDoc match main.
- #44: both `escapeRegExp` copies are on main.
- #51, #74, #76, #77, #101 (kit.js): the diff touches only the JSDoc at 154 and 358. The plants divergence (warn level, `STALE_CONCURRENCY_REASON`) came from EUDPA-847 on plants main. Caveat: AC 7 asks the twins to log the same event the same way, so the orchestrator may still count #76, #77 and #79 against AC 7.
- #53, #79 (auth/controller.js): the two `{ err }` lines and the three silent redirects match main. The diff touches only the imports, `signInIdsFields` and the missing-organisationId line.
- #60, #94: `createLogger` is on main.
- #67: `failEveryFlush` is unchanged. external-call-metrics.test.js changed only at 58-76.

## Non-EUDPA-808 commits on the branch
- 34ff1f08, 8003be5e, d3c2d7f7, 119ec599: `Merge remote-tracking branch 'origin/main'`. Branch coordination, not logging.
- Every other subject names EUDPA-808 or inc-001. Of those, these are not logging work: 62eb6010 and 2d0426b6 (cross-spawn audit allow, then the fix), 07d78951 (route modules loaded before the no-set-singletons timeout), a9cc4a35 (transporters fit spec waits for page 2).

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | src/auth/get-oidc-config-with-retry.js:24 | Major | log the give-up once | Fixed 98019fc6 | Fixed | markErrorLogged on throw; index.js drops err when isErrorLogged |
| 2 | src/auth/get-oidc-config-with-retry.test.js:129 | Major | assert each line once; one shared error constant | Fixed f4456259 | Partly fixed | give-up test uses builder; retry test :102-113 hand-writes error. Ledger 16 |
| 3 | src/auth/get-oidc-config.test.js:50 | Major | assert event.action openid-configuration | Fixed | Fixed | expectedExternalCallLine with action at :54, :99 |
| 4 | src/auth/token-exchange-timer.test.js:50 | Major | assert event.action token-exchange | Fixed | Fixed | :50-58, :68-76 whole line |
| 5 | src/auth/verify-token.test.js:73 | Major | one external-call builder, whole-line compare | Fixed | Fixed | ecs-log-lines.js:188; refresh-tokens 400 test :120-121 still piecemeal, unchanged from main |
| 6 | src/config/nunjucks/context/context.test.js:183 | Major | shared recorder after resetModules | Fixed ff843f4a | Partly fixed | context uses recordEcsLogLines({resetModules}); new local copy index.test.js:25-31. Ledger 17 |
| 7 | context.test.js:50 | Major | one manifest JSON | EUDPA-909 | Out of ticket | JSON lines match main |
| 8 | context.test.js:247 | Major | cache test self-contained | EUDPA-909 | Out of ticket | test unchanged vs main |
| 9 | src/plugins/auth.test.js:249 | Major | split providerParams test | EUDPA-909 | Out of ticket | diff only :177 |
| 10 | src/server/app/docs/architecture.md:233 | Major | doc matches journeyLogArguments | Fixed | Fixed | :233-244, :264-269 |
| 11 | src/server/app/engine/journey.js:200 | Major | removal-failure under source journey | Fixed | Fixed | journey.js:196; journey.test.js:468 |
| 12 | journey.js:50 | Major | pass refusal straight through | Fixed 910b50ab | Fixed | journey.js:52-56 |
| 13 | no-set-singletons.test.js:94 | Major | gateway test can fail | EUDPA-909 | Out of ticket | unchanged vs main |
| 14 | no-set-singletons.test.js:221 | Major | one pre-entries helper | EUDPA-909 | Out of ticket | unchanged vs main |
| 15 | no-set-singletons.test.js:1 | Major | remove rationale comments | EUDPA-909 | Out of ticket | unchanged vs main |
| 16 | no-set-singletons.test.js:58 | Major | rename callsOf | EUDPA-909 | Out of ticket | unchanged vs main |
| 17 | cdp-uploader/stub.js:20 | Major | move single-use literals | EUDPA-909 | Out of ticket | declarations match main |
| 18 | cdp-uploader/stub.js:22 | Minor | docs say ceiling and oversize hook | Fixed 0479b1ed | Fixed | testing.md:101-105 |
| 19 | http/get-fulfilment.js:33 | Major | tenant.id on every fulfilment refusal | Fixed | Fixed | refusalIdsFields in send.js:20; get-fulfilment.js:25 |
| 20 | http/send.js:61 | Major | org/user on both refusal lines, same ids | Fixed | Fixed | send.js:32-41, :72-80 |
| 21 | real.requests.test.js:418 | Major | drop WYSIWYG from title | EUDPA-909 | Out of ticket | title on main |
| 22 | address-return/controller.js:118 | Major | warn via journeyLogArguments | Fixed cc7f3ca7 | Fixed | :119-124 |
| 23 | address-return/controller.js:97 | Major | rename tenantValues | Fixed 76ca7cdb | Fixed | returnedAddressIds :94 |
| 24 | address-return/controller.js:107 | Major | tenant.id on both lines | Fixed | Fixed | organisationId passed :108, :121 |
| 25 | address-return/controller.test.js:366 | Major | no literal fulfilment ids | Fixed | Fixed | consignor.id/UNKNOWN_FULFILMENT_ID used |
| 26 | consignment-details.controller.js:91 | Major | via journeyLogArguments | Fixed | Fixed | no eventFields in commodities |
| 27 | consignment-details.controller.test.js:123 | Major | one tenant-context shape | Fixed | Fixed | both helpers take plain values (not tenantMessage as claimed) |
| 28 | remove/post-remove.js:29 | Major | add reason | Fixed 1c0683e3 | Fixed | post-remove.js:31 |
| 29 | search.controller.js:151 | Major | rename refreshesWithoutSaving | EUDPA-909 | Out of ticket | unchanged vs main |
| 30 | cph-number/controller.test.js:258 | Major | one unopened-page builder from constant | Fixed | Partly fixed | uses expectedJourneyLine; message literal at :263, animal-id :1503. Ledger 18 |
| 31 | dashboard/controller.test.js:317 | Major | assert per-row tokens | EUDPA-909 | Out of ticket | diff only :436-450 |
| 32 | dashboard/controller.test.js:289 | Major | exact route list | EUDPA-909 | Out of ticket | diff only :436-450 |
| 33 | declaration/controller.test.js:501 | Major | drop unused token arg | Fixed 4876a7a8 | Fixed | :504-511 |
| 34 | delete-notification/controller.test.js:105 | Major | title matches asserts | EUDPA-909 | Out of ticket | diff only :129-135 |
| 35 | add-form-session.js:46 | Major | log the silent fallback | EUDPA-909 | Out of ticket | fallback unchanged vs main |
| 36 | add-form-session.js:38 | Major | one name for the handle | EUDPA-909 | Out of ticket | names unchanged vs main |
| 37 | add-form-session.js:84 | Minor | JSDoc contract only | EUDPA-909 | Out of ticket | unchanged vs main |
| 38 | unsaved-claim.js:7 | Major | JSDoc contract only | EUDPA-909 | Out of ticket | unchanged vs main |
| 39 | unsaved-claim.js:18 | Major | rename unsavedClaimedUpload | EUDPA-909 | Out of ticket | unchanged vs main |
| 40 | documents/test-support.js:118 | Major | one tenant-shape owner | Fixed | Fixed | via expectedJourneyLine (per #81) |
| 41 | documents/test-support.js:83 | Major | one any-value marker | Fixed | Fixed | ANY_CORRELATION_ID gone |
| 42 | documents/test-support.js:88 | Major | refuse other matchers | Fixed | Fixed | refuseAsymmetricMatchers throws |
| 43 | documents/test-support.js:88 | Major | rename placeholderForMatchers | Fixed | Fixed | now guard refuseAsymmetricMatchers |
| 44 | documents/test-support.js:78 | Major | one escapeRegExp | EUDPA-909 | Out of ticket | both copies on main |
| 45 | permanent-address/controller.js:103 | Major | rename renderCards | EUDPA-909 | Out of ticket | names unchanged vs main |
| 46 | transport/test-support.js:79 | Major | shared journey-line builder | Fixed | Fixed | expectedJourneyLine :81, :154 |
| 47 | transporters.controller.js:175 | Major | tenant.id on all lines incl paging | restart fixed; paging EUDPA-917 | Declined | restart :176-182; paging no org (no new data) |
| 48 | transporters.controller.test.js:711 | Major | literal event fields | Fixed | Fixed | no eventFields in tests |
| 49 | entry-guard.js:22 | Major | rename guardedJourneyPath | EUDPA-909 | Out of ticket | diff only import and :69 |
| 50 | shared/kit.js:153 | Minor | JSDoc says where keys land | Fixed eed37fcc | Fixed | kit.js:154, :358 |
| 51 | shared/kit.js:33 | Minor | drop phase-banner clause | EUDPA-909 | Out of ticket | unchanged vs main |
| 52 | shared/paging.test.js:97 | Major | literal event fields | Fixed | Fixed | uses expectedJourneyLine |
| 53 | auth/controller.js:45 | Major | ids on sign-in refusals | EUDPA-909 | Out of ticket | :53-56, :68-71 match main |
| 54 | backend-fetch.test.js:112 | Major | title names each field | Fixed | Fixed | :112 |
| 55 | errors.test.js:96 | Major | drop single-use constant | Fixed fd71fae1 | Fixed | literal at :106 only |
| 56 | journey-log-arguments.test.js:6 | Major | plain title | Fixed 548901a6 | Fixed | :6 |
| 57 | log-fields.js:31 | Major | url join reachable or tested | Fixed dac8d122 | Fixed | test :119-127 (reviewer's 2nd option) |
| 58 | log-fields.test.js:105 | Major | test url join | Fixed | Fixed | :119-127 |
| 59 | logger-options.js:60 | Major | one format lookup | Fixed 0daab907 | Fixed | outputForFormat :60-70 |
| 60 | logging/logger.js:7 | Major | rename createLogger | EUDPA-909 | Out of ticket | createLogger on main |
| 61 | logger.test.js:40 | Major | move mixin test | Fixed 6cfd8782 | Fixed | logger-options.test.js:4 |
| 62 | message-naming.js:1 | Major | rename isNamed | Declined | Declined | identical to main; rename across 5 copies; holds |
| 63 | named-values-text.js:1 | Major | rename isNamed | Declined | Declined | as #62; holds |
| 64 | request-logger.js:24 | Major | drop ignoreFunc re-run | Fixed af4e2344 | Fixed | :22-27 |
| 65 | request-logger.test.js:115 | Major | title without rationale | Fixed f6f7c18d | Fixed | :115 |
| 66 | publish-metrics.js:32 | Major | pass list to namedValuesText | Fixed e0013a16 | Fixed | :36 |
| 67 | publish-metrics.test.js:20 | Major | shared flush stub | EUDPA-909 | Out of ticket | failEveryFlush unchanged |
| 68 | start-server.js:26 | Major | one true start line | Fixed 2ddca561 | Fixed | :26-29 |
| 69 | start-server.js:27 | Major | test the start line | Fixed | Fixed | start-server.test.js:113-123 |
| 70 | ecs-log-lines.js:116 | Major | names say CDP check | Fixed (names stay) | Not done | names unchanged, no reason. Ledger 20 |
| 71 | ecs-log-lines.js:138 | Minor | one JSDoc wording | Fixed 0e34e11f | Fixed | :127-128, :142-143, :244-245 |
| 72 | ecs-log-lines.test.js:34 | Major | titles without rationale | Fixed ba11c63c | Fixed | :37, :62, :68 |
| 73 | http/send.js:66 | Major | export refusal message | Fixed 3e45eabf | Fixed | send.js:18; ecs-log-lines.js:6 |
| 74 | shared/kit.js:143 | Major | name stale-save message | EUDPA-909 | Out of ticket | unchanged vs main |
| 75 | add-a-page.md:392 | Major | recipe states pipeline check | Fixed 8cbbec1e | Fixed | :393-394 (wording differs from claim) |
| 76 | shared/kit.js:374 | Major | fallback at warn | EUDPA-909 | Out of ticket | unchanged vs main; AC 7 caveat |
| 77 | shared/kit.js:388 | Major | stale-save reason | EUDPA-909 | Out of ticket | unchanged vs main; AC 7 caveat |
| 78 | request-log-fields.js:1 | Major | add unit test | Fixed 067985dd | Fixed | request-log-fields.test.js |
| 79 | auth/controller.js:85 | Major | log 3 redirects | EUDPA-909 | Out of ticket | unchanged vs main; AC 7 caveat |
| 80 | ecs-log-lines.js:1 | Major | external-call builder owner | Fixed | Fixed | expectedExternalCallLine :188 |
| 81 | engine/test-support.js:1 | Major | one literal journey-line builder | Fixed | Fixed | expectedJourneyLine :482; some main-era literal lines kept |
| 82 | journey-log-arguments.js:20 | Major | tenant.id/user.id on decision lines | part fixed; rest EUDPA-917 | Declined | refusalIdsFields; rest no new data |
| 83 | journey-log-arguments.js:20 | Major | only builder of journey lines | Fixed | Fixed | #22, #26 done |
| 84 | documents/test-support.js:83 | Major | one any-value way | Fixed | Fixed | :73-97 |
| 85 | log-fields.js:31 | Major | joins only reachable keys | Fixed | Partly fixed | test added; url not reachable on both sides. Ledger 19 |
| 86 | named-values-text.js:1 | Major | rename isNamed | Declined | Declined | as #62; holds |
| 87 | ecs-log-lines.js:116 | Major | names + JSDoc + exports | Fixed (names stay) | Partly fixed | JSDoc done; names not. Ledger 20 |
| 88 | ecs-log-lines.test.js:34 | Major | titles | Fixed | Fixed | as #72 |
| 89 | ecs-log-lines.js:1 | Major | external-call builder | Fixed | Fixed | as #80 |
| 90 | get-oidc-config-with-retry.js:24 | Major | give-up logged once | Fixed | Fixed | as #1 |
| 91 | get-oidc-config-with-retry.test.js:129 | Major | give-up via one builder | Fixed | Fixed | discoveryFailureLine :42 |
| 92 | context.test.js:247 | Major | cache test alone | EUDPA-909 | Out of ticket | as #8 |
| 93 | context.test.js:50 | Major | manifest helper | EUDPA-909 | Out of ticket | as #7 |
| 94 | logging/logger.js:7 | Major | rename createLogger | EUDPA-909 | Out of ticket | as #60 |
| 95 | logger.test.js:40 | Major | own describe | Fixed | Fixed | as #61 |
| 96 | named-values-text.js:1 | Major | rename isNamed | Declined | Declined | as #62; holds |
| 97 | publish-metrics.js:32 | Major | list to namedValuesText | Fixed | Fixed | as #66 |
| 98 | request-logger.js:24 | Major | ignore decided once | Fixed | Fixed | as #64 |
| 99 | request-logger.test.js:115 | Major | titles | Fixed | Fixed | as #65 |
| 100 | start-server.js:26 | Major | one start line + test | Fixed | Fixed | as #68/#69 |
| 101 | shared/kit.js:374 | Major | fallback level same as twin | EUDPA-909 | Out of ticket | as #76 |
| 102 | shared/kit.js:153 | Minor | JSDoc where keys land | Fixed | Fixed | as #50 |
| 103 | backend-fetch.test.js:112 | Major | tenant.message phrasing | Fixed 4b92e7a3 | Fixed | as #54 |
| 104 | engine/journey.js:50 | Major | pass-through | Fixed | Fixed | as #12 |
| 105 | delete-notification/controller.test.js:105 | Major | titles | EUDPA-909 | Out of ticket | as #34 |
