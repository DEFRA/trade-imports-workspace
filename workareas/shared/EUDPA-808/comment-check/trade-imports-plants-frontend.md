# PR comment check: trade-imports-plants-frontend #191 @ 4f19669
Counts: Fixed 56, Partly fixed 4, Not done 1, Declined 7, Out of ticket 13 (of 81 rows)

The reply mentions all 81 rows.

## Author claims that do not hold
- #63 (and owner #72): the reply says a9b13f9 fixed the `recoverableSave` doc. a9b13f9 changed only `logRefusal`'s `[options]` doc. kit.js:316 still says `[ids] - ids to log beside the journey id.` (as on main), but this branch now sends those ids through `journeyLogArguments` (kit.js:333-337).
- #2 (and owners #66, #76): the reply lists these as fixed by ffcd080 and puts "the expected error in the one-retry test" down as "as on main". The branch edited that same expected line (message, tenant) and added the second copy (`discoveryFailureLine`, test.js:27-42). So the error shape now has two homes in the file because of this branch (test.js:83-97 is written by hand, while the give-up test uses `ecsError`).
- #24: the reply files it as "older than this ticket". The two-homes structure is main's, but this branch rewrote both log lines (notification-actions/controller.js:41-50, kit.js redirectOnStaleAction). So the row is Declined, not Out of ticket.
- #9 / #78: the reply lists both as fixed (2bcb034) and also defers "the manifest test's set-up and describe title". The message is fixed. The set-up (`mockReturnValue(new Error(...))`, context.test.js:197) and the describe title are identical to main.

## Rows still open in this ticket
- #63, src/server/app/shared/kit.js:316, Major. Left: the `[ids]` param doc does not say an organisationId goes to tenant.id and other ids go to tenant.message. Ledger item 18.
- #72, src/server/app/shared/kit.js:158/316, Major. The logRefusal half is done and the recoverableSave half is left (same as #63). Ledger item 18.
- #2, src/auth/get-oidc-config-with-retry.test.js:83-97, Major. Left: the one-retry test writes the timed-out error by hand. It should use `discoveryFailureLine({ level: 'warn', ..., attempt: 1 })`. Ledger item 19.
- #66 / #76, src/server/common/test-helpers/ecs-log-lines.js:47, Major. `ecsError` is generalised, `errorLogged` is gone and saveFallbackLogged uses it. The OIDC one-retry site is left (the publish-metrics part is #60, Out of ticket). Ledger item 19.

## Declined by the author
- #21: the submission path and its tests are main's, and the PR changed only the line's fields. Holds: `refuseDeclaration` is shared, and its line is proven by the review-path test (controller.test.js:146). Only main's call site passes another reason.
- #24: the stale rule's two homes predate the branch. Partly holds: the structure is main's, but the branch rewrote both lines in step.
- #42, #43, #68: `isNamed` is on main in both frontends, and renaming only the copies would give one helper two names. Partly holds: the `isNamed` line is identical to main (message-naming.js:1), though the branch moved and renamed the file around it.
- #53: `tenantFields` writes the tenant.* fields, and the guide makes tenant.message the home for other values. Holds: the name predicts what it returns (tenant.id and tenant.message), so the house "rename only when it mispredicts" rule keeps it.
- #61: three of the four BackendRequestError blocks are on main, and the fourth follows them. Weak: the branch edited all three (adding tenant, http and user) and added the fourth (real.requests.test.js:238,269,295,343), and the twin has `backendRefusalLine`.

## Out of ticket
All of these are deferred to EUDPA-909 and checked against `origin/main`:
- #8: `resolveSession` is identical on main (main context.js:43-46).
- #9: the describe title and the `mockReturnValue(new Error('File not found'))` set-up are identical on main (main context.test.js:188-197). The message part is fixed under #78.
- #18: the title 'against the real address book' is identical on main (main :86).
- #23: the test title is identical on main (:85). The branch changed only the expected line.
- #26: the 'carries no app' test is identical on main (main :263-270).
- #28: the token-verification and permissions lines are identical on main (main controller.js:48-50, 67-69). Note: AC 4/7 arguably reach these lines, because the ins-frontend twin carries user.id and tenant.id on them.
- #33: the title is identical on main (main errors.test.js:145).
- #39: `createLogger` returning the shared logger is on main (main logger.js).
- #47, #81: `pathToIgnore` is identical on main (main request-logger.js:5-9).
- #54: the routeArea/routePage JSDoc is untouched by the branch diff.
- #59: the plants save fallback was at warn on main (main kit.js recoverableSave).
- #60: the publish-metrics error block is identical on main. The branch diff touches only the message and tenant lines.

## Non-EUDPA-808 commits on the branch
- 4738739 "fix(tests): clear httpProxy in start-server.test.js When server starts" is another change, not logging work for this ticket. It is a test-isolation fix to main's "When server starts" block, which is identical on main and asserts no log line. Its keep-alive assertion fails when HTTP_PROXY is set. The branch's logging start test ("When the start is logged", added later) does not rely on it. Its lines were later reworked to `restoreConfigAfterEach` in 70051d3 under row #56.

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | auth/get-oidc-config-with-retry.js:24 | Major | give-up error written once | Fixed cbb792e | Fixed | markErrorLogged throw; index.js:18 isErrorLogged |
| 2 | auth/get-oidc-config-with-retry.test.js:134 | Major | one home for timed-out error | Fixed ffcd080 + older part deferred | Partly fixed | one-retry test :83-97 still hand-written; item 19 |
| 3 | get-oidc-config-with-retry.test.js:95 | Major | each line asserted once, whole | Fixed 7348c91 | Fixed | four discoveryFailureLine entries |
| 4 | auth/get-oidc-config.test.js:50 | Major | pin event.action openid-configuration | Fixed 190e359 | Fixed | expectedExternalCallLine action :57,:103 |
| 5 | auth/refresh-tokens.test.js:77 | Major | shared external-call line builder | Fixed 190e359 | Fixed | expectedExternalCallLine ecs-log-lines.js:187 |
| 6 | auth/verify-token.test.js:73 | Major | same as #5 | Fixed 190e359 | Fixed | jwksLine vs expectedExternalCallLine |
| 7 | config/nunjucks/context/context.js:54 | Major | message true for read and parse | Fixed 2bcb034 | Fixed | 'Webpack manifest could not be read' |
| 8 | context.js:36 | Major | resolveSession name hides count | Not changed, EUDPA-909 | Out of ticket | identical on main :43 |
| 9 | context.test.js:193 | Major | set-up throws a read failure | Fixed + set-up deferred | Out of ticket | set-up and title identical on main |
| 10 | context.test.js:6 | Major | no static import or hook-order reliance | Fixed 5a04490 | Fixed | recordEcsLogLines({ resetModules: true }) |
| 11 | app/engine/journey.js:54 | Major | pass refusal unchanged | Fixed cb9d8b9 | Fixed | journey.js:56-60 |
| 12 | app/engine/journey.test.js:53 | Major | one helper for action-refused line | Fixed 93aa514 | Fixed | expectOneJourneyActionRefusedLogged; exported constant |
| 13 | app/engine/test-support.js:179 | Major | use ecsError, drop errorLogged | Fixed ffcd080 | Fixed | test-support.js:211 ecsError(err) |
| 14 | records/real/http/get-fulfilment.js:23 | Major | user.id on fulfilment refusal | Fixed 8c92a48 | Fixed | refusalIdsFields; test :196 user.id |
| 15 | records/real/http/send.js:58 | Major | http.response.status_code on refusal | Fixed 8c92a48 | Fixed | send.js:66; tests and kit.test.js:288 |
| 16 | real.requests.test.js:188 | Major | tenant id names its source | Fixed be82953 | Fixed | TEST_ORGANISATION_ID import |
| 17 | docs/add-a-page.md:399 | Minor | recipe matches failure rule | Fixed 3d23a1a/7799306 | Fixed | 'would not keep whole' |
| 18 | address-book-picker/save-selection.test.js:89 | Major | drop 'real' from title | Not changed | Out of ticket | identical on main |
| 19 | dashboard/controller.js:109 | Major | log startPlace as animals | Fixed 6afcab8 | Fixed | controller.js:102-111 |
| 20 | declaration/controller.js:59 | Major | tenant.id on Declaration refused | Fixed 39e4538 | Fixed | organisationIdOf; test :153 |
| 21 | declaration/controller.js:125 | Major | test submission-refused line | Declined | Declined | shared refuseDeclaration proven |
| 22 | delete-notification/controller.js:39 | Major | log via kit.logRefusal | Fixed 96bc279 | Fixed | controller.js:39 |
| 23 | delete-notification/controller.test.js:85 | Major | title matches assertions | Not changed | Out of ticket | title identical on main |
| 24 | notification-actions/controller.js:40 | Major | one owner of stale refusal | Not changed, older | Declined | branch rewrote both lines |
| 25 | shared/kit.js:158 | Major | logRefusal doc says where keys go | Fixed a9b13f9 | Fixed | kit.js:158-159 |
| 26 | shared/trail.test.js:270 | Major | no-app test sets up its case | Not changed | Out of ticket | identical on main |
| 27 | server/auth/controller.js:40 | Major | user.id = crn | Fixed cfde22f | Fixed | signInIdsFields crn |
| 28 | server/auth/controller.js:51 | Major | user/tenant ids on two refusals | Not changed | Out of ticket | identical on main (AC4/7 note) |
| 29 | server/auth/controller.test.js:228 | Major | test asserts contact id | Fixed cfde22f | Fixed | title and user.id CRN123 |
| 30 | backend-client/backend-fetch.js:32 | Major | retry names call in event.action | Fixed ce3040f (no category, reason given) | Fixed | event.action via externalCallAction |
| 31 | common/helpers/errors.js:27 | Major | drop data.cause branch | Fixed 5df2a97 | Fixed | err: response |
| 32 | errors.test.js:208 | Major | drop hand-built cause test | Fixed 5df2a97 | Fixed | test gone |
| 33 | errors.test.js:145 | Major | title says what it proves | Not changed | Out of ticket | title identical on main |
| 34 | logging/journey-log-arguments.test.js:34 | Major | name condition and test logged branch | Fixed c6cc282 | Fixed | :34, :46 |
| 35 | logging/log-fields.js:30 | Major | params say which wins | Fixed 46ff136 | Fixed | baseFields, winningFields |
| 36 | log-fields.js:31 | Major | url join and winner tested | Fixed bd01048 | Fixed | log-fields.test.js:119,130 |
| 37 | log-fields.test.js:105 | Major | same as #36 | Fixed bd01048 | Fixed | as #36 |
| 38 | logging/logger-options.js:78 | Major | one lookup for format | Fixed 502502d | Fixed | logOutput.destination :63-86 |
| 39 | logging/logger.js:7 | Major | rename createLogger | Not changed | Out of ticket | on main |
| 40 | logging/logger.test.js:40 | Major | mixin test under loggerOptions | Fixed 36502ab | Fixed | logger-options.test.js:4 |
| 41 | logger.test.js:27 | Major | delete non-failing test | Fixed 5f5a201 | Fixed | replaced by hapi-tags test |
| 42 | logging/message-naming.js:1 | Major | rename isNamed | Declined | Declined | isNamed identical to main |
| 43 | logging/named-values-text.js:1 | Major | rename isNamed and named | Declined | Declined | as #42 |
| 44 | logging/request-log-fields.js:1 | Major | pino guide describes mechanism | Fixed in workspace af122d6d | Fixed | pino-logging.md §9, :277 |
| 45 | request-log-fields.test.js:18 | Major | title says empty object | Fixed abbd868 | Fixed | 'give no fields' |
| 46 | logging/request-logger.js:23 | Major | drop ignoreFunc re-check | Fixed 25ad5a8 | Fixed | onRequest records for every request |
| 47 | request-logger.js:6 | Major | rename pathToIgnore | Not changed | Out of ticket | identical on main |
| 48 | request-logger.test.js:154 | Major | title matches assertion | Fixed 56e1884 | Fixed | status now read from err |
| 49 | request-logger.test.js:118 | Major | title without CDP rename | Fixed b3d45b7 | Fixed | :115 |
| 50 | request-logger.test.js:71 | Minor | refusal fixture at warn | Fixed 56e1884 | Fixed | :71 warn; expected warn |
| 51 | metrics/external-call-metrics.js:46 | Minor | restore JSDoc | Fixed 5641729 | Fixed | :49-58 |
| 52 | external-call-metrics.test.js:58 | Major | title names tenant.message claim | Fixed 057c58c | Fixed | :58 |
| 53 | metrics/publish-metrics.js:34 | Major | rename tenantFields | Declined | Declined | name predicts return |
| 54 | metrics/request-metrics.js:31 | Major | drop internal JSDoc | Not changed | Out of ticket | not in branch diff |
| 55 | helpers/start-server.js:27 | Major | test the start line | Fixed c15cd01 | Fixed | 'When the start is logged' |
| 56 | start-server.test.js:48 | Major | shared config-restore helper | Fixed 70051d3 | Fixed | restoreConfigAfterEach(['httpProxy']) |
| 57 | test-helpers/ecs-log-lines.js:138 | Major | one statement of failure rule | Fixed 3d23a1a | Fixed | JSDoc :86-89 only lists reasons |
| 58 | ecs-log-lines.test.js:68 | Major | tokenizer tests for brace/colon/quote | Fixed 32c5ff4 | Fixed | test.each :79-97, :99 |
| 59 | shared/kit.js:333 | Major | one save-fallback level | Not changed | Out of ticket | warn on main |
| 60 | publish-metrics.test.js:85-89 | Major | use ecsError | Not changed | Out of ticket | error block identical on main |
| 61 | real.requests.test.js:225 | Major | one refusal-line builder | Declined | Declined | branch edited 3, added 4th |
| 62 | backend-fetch.test.js:112 | Major | one tenant.message phrasing | Fixed 35fac94 | Fixed | no 'tenant message' left |
| 63 | shared/kit.js:316 | Major | [ids] doc says where ids go | Fixed a9b13f9 | Not done | :316 unchanged; item 18 |
| 64 | app/docs/architecture.md:262-266 | Major | name userFields, user.id, journeyLogArguments | Fixed 8c92a48, c256363 | Fixed | architecture.md:271-277 |
| 65 | request-metrics.js:116 | Major | restore JSDoc | Fixed 5641729 | Fixed | :116-123 |
| 66 | ecs-log-lines.js:47 | Major | one ecsError, used at all sites | Fixed ffcd080 | Partly fixed | OIDC one-retry left; item 19 |
| 67 | ecs-log-lines.js:— | Major | external-call line builder | Fixed 190e359 | Fixed | as #5 |
| 68 | named-values-text.js:1 | Major | rename isNamed | Declined | Declined | as #42 |
| 69 | log-fields.test.js:105 | Major | url join and winner tested | Fixed bd01048 | Fixed | as #36 |
| 70 | external-call-metrics.js:46 | Major | restore both JSDocs | Fixed 5641729 | Fixed | as #51, #65 |
| 71 | server/auth/controller.js:40 | Major | crn as user.id | Fixed cfde22f | Fixed | as #27 |
| 72 | shared/kit.js:158 | Major | both kit docs say where keys go | Fixed a9b13f9 | Partly fixed | recoverableSave left; item 18 |
| 73 | ecs-log-lines.js:138 | Major | failure rule stated once | Fixed 3d23a1a | Fixed | as #57 |
| 74 | errors.js:27 | Major | drop cause branch | Fixed 5df2a97 | Fixed | as #31 |
| 75 | ecs-log-lines.test.js:68 | Major | tokenizer tests | Fixed 32c5ff4 | Fixed | as #58 |
| 76 | ecs-log-lines.js:47 | Major | one ecsError helper | Fixed ffcd080 | Partly fixed | as #66; item 19 |
| 77 | auth/get-oidc-config.test.js:50 | Major | pin event.action | Fixed 190e359 | Fixed | as #4 |
| 78 | context.js:54 | Major | message names read or parse | Fixed 2bcb034 | Fixed | message fixed; set-up part as #9 |
| 79 | errors.js:27 | Major | what catchAll logs as err | Fixed 5df2a97 | Fixed | as #31 |
| 80 | log-fields.test.js:105 | Major | url join test | Fixed bd01048 | Fixed | as #36 |
| 81 | request-logger.js:6 | Major | rename pathToIgnore | Not changed | Out of ticket | as #47 |
