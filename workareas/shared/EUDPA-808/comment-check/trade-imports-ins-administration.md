# PR comment check: trade-imports-ins-administration #10 @ be84287
Counts: Fixed 45, Partly fixed 2, Not done 0, Declined 11, Out of ticket 22 (of 80 rows)

The author's reply covers all 80 rows by number (46 + 22 + 7 + 5). It names no row it skips. Several rows are answered as a group ("older than this ticket", "tenantFields stays"), and a few rows of that group are wrong about which code is older (below).

## Author claims that do not hold
- #6 is listed as "older than this ticket, EUDPA-909". But this branch rewrote the title at context.test.js:138 ("...and the path it tried" became "...and the manifest path") and its assertion, so it is not out of ticket. The title still says "read failure" while the set-up (:133, mockReturnValue(new Error)) causes a JSON parse failure (SyntaxError at :146). Reclassified as Declined, and the reason is weak.
- #10 and #68 are listed as "older, only reuses main's doing key". On main, dlq-client.js threw through a local failed(). This branch added the three `doing:` call sites at dlq-client.js:33, :59 and :83. The key name is main's (log-and-throw-when-refused.js:25 and :28 on main), but the branch spread it. Reclassified as Declined, and the reason holds in part.
- #31 is deferred to EUDPA-912 as an existing key. But eventFields({ notificationReference }) is new in this repo on this branch (log-fields.js:13 is a new file), and the caller renames referenceNumbers[0] to it (log-and-throw-when-refused.js:23). pino-logging.md:112 records the split and does not resolve it. Declined, and the reason is weak.
- #37 is listed as Fixed. Only the error line carries server.address (redis-client.js:62-66, test :89-97). 'Connected to Redis server' (:59) still has no endpoint. The author says so, and that line is identical on main:61. Partly fixed, and the rest is outside the ticket.
- #76 is listed as Fixed (f6bcbaf). #55 and #58 are done, but the Must's "recorders named for keeping and checking lines" part is the rename the author declined under #57. Partly fixed, and the rest is declined.

## Rows still open in this ticket
None that need a ledger item. The two Partly fixed rows leave only remainders that are outside the ticket or declined:
- #37, src/server/common/helpers/redis-client.js:59, Major: the connect line carries no server.address. The line is identical on origin/main:61, so it is outside the ticket. No ledger item.
- #76, test-helpers/ecs-log-lines.js:130/145/185, Major: the recorder names do not say they check lines. This is the remainder the author declined under #57. No ledger item.

## Declined by the author
- #1, #13, #29, #30, #69: tenantFields puts named values in tenant.message. Reason: logging.md:28 maps "any other value" to tenant.message, and :44 names tenantFields. Holds: the guide and code-quality.md "Logging and errors" both say tenant.message.
- #6: the title wording and parse-failure set-up are older (EUDPA-909). Does not hold: the branch rewrote the title line (context.test.js:138).
- #10, #68: `doing` is main's key, and renaming only new sites would split it (EUDPA-909). Holds in part: the key is on main, but the branch added 3 new call sites in dlq-client.js.
- #31: notificationReference differs per service, as pino-logging.md §4 records (EUDPA-912). Weak: the helper is new here, and the repo calls the value referenceNumber.
- #36: isNamed is main's name in the animals and plants frontends. Holds: animals origin/main message-naming.js:1 has `const isNamed`.
- #57: the recorder names match main in the frontends. Holds: animals origin/main ecs-log-lines.js:131 and :200. The doc comments now state the CDP check (ecs-log-lines.js:123, :138 and :172).

## Out of ticket
The author grouped all of these as "older than this ticket" and left them for EUDPA-909. For each row, the lines it is about are identical on origin/main, or its file is not in the branch diff:
- #3: get-sign-out-url.test.js:39 and :50. The titles are unchanged; the branch only renamed the restoreConfigAfter import.
- #7, #8, #9, #77: context.test.js:34-37, :174-177 and :182-188. The fixtures and cache tests are unchanged; the branch only deleted the `// Return JSON string` comments.
- #14: log-and-throw-when-refused.js:34 and :37. `call.doing` is the same on main:25 and :28.
- #16, #17, #22, #23, #65, #74, #75: the notification-client.js and plants-notification-client.js doc comments, headers and messages are unchanged. The branch changed only the logAndThrowWhenRefused call arguments.
- #28: errors.test.js:42, "Should provide expected Not Found page", is on main:25.
- #34: the name createLogger is main's. The branch only moved the export.
- #43: the pathToIgnore line in request-logger.js is unchanged.
- #48: the pageOf and backendServing set-up in the controller tests is unchanged.
- #49: auth/controller.js. The sign-in and sign-out cache and cookie lines are unchanged. Adding lines there would be new logging.
- #54: plants/notifications/controller.js:62-75 is unchanged.
- #60, #80: setup-proxy.test.js and cache-engine.test.js are not in the branch diff. The plants-frontend half is claimed done in 70051d3, which is not verified here.
- #66: the double refusal line existed on main. On main, dlq-client failed() logged and logAndThrowWhenRefused logged, then the controllers logged again. The dlq-events and outbox-events controller.js files are not in the diff.

## Non-EUDPA-808 commits on the branch
- 5e3bcd9, 6ca3965, 0ca95c5, a8cef5d: "Merge remote-tracking branch 'origin/main'". These are merges of main, not logging work.
- Every other commit's subject names EUDPA-808. Their "item N" numbers are our ledger's numbering, not the reviewer's.

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | get-oidc-config-with-retry.js:22 | Major | attempt out of tenant.message | Kept (tenantFields) | Declined | :22 tenantFields({attempt}); guide :28 |
| 2 | get-oidc-config-with-retry.test.js:32 | Major | one builder for all OIDC lines | Fixed 44d6a6e | Fixed | discoveryFailureLine :32, used ×4 :116-137 |
| 3 | get-sign-out-url.test.js:39 | Major | titles state outcome | Older | Out of ticket | titles identical on main |
| 4 | wreck-agent.js:20 | Major | drop serverAddress fallback | Fixed 3a0295c | Fixed | inline `${host}:${port}` :20 |
| 5 | context.js:45 | Major | full manifestPath or none | Fixed 5085cc5 | Fixed | tenantFields({manifestPath}); test regex :152 |
| 6 | context.test.js:138 | Major | title matches parse failure | Older, EUDPA-909 | Declined | branch rewrote title :138; set-up still parse failure |
| 7 | context.test.js:34 | Major | Vite-shaped fixture | Older | Out of ticket | fixture unchanged vs main |
| 8 | context.test.js:190 | Major | one fixture/expected context | Older | Out of ticket | unchanged vs main |
| 9 | context.test.js:186 | Major | order-independent cache tests | Older | Out of ticket | unchanged vs main |
| 10 | dlq-client.js:33 | Major | rename doing | Older, EUDPA-909 | Declined | branch added `doing:` :33/:59/:83 |
| 11 | dlq-client.test.js:77 | Major | prove no body | Fixed 3252726 | Fixed | bodyOf(0) toBeNull :77, :110 |
| 12 | dlq-client.test.js:55 | Major | shared refusal line helper | Fixed f20beb1 | Fixed | notOkAnswerLine backend-answers.js:66 |
| 13 | log-and-throw-when-refused.js:28 | Major | no tenant.* for backend/status | Kept | Declined | tenantFields :28; guide :28 |
| 14 | log-and-throw-when-refused.js:34 | Major | rename call.doing | Older | Out of ticket | main :25, :28 same |
| 15 | log-and-throw-when-refused.js:11 | Minor | JSDoc contract or remove | Fixed 291b3e6 | Fixed | no doc comment |
| 16 | notification-client.js:13 | Major | contract-only JSDoc | Older | Out of ticket | comments unchanged |
| 17 | notification-client.js:98 | Major | one header builder | Older | Out of ticket | headers unchanged |
| 18 | notification-client.test.js:82 | Major | assert every header | Fixed 1ba52a7 | Fixed | headerOf :82-84, :120-122, :164-166, :206 |
| 19 | notification-client.test.js:232 | Major | shared refusal helper | Fixed f20beb1 | Fixed | imports notOkAnswerLine |
| 20 | notification-client.test.js:224 | Major | one word for not-ok line | Fixed f20beb1 | Fixed | notOkAnswerLine; refusal/failure = level |
| 21 | plants-notification-client.js:58 | Major | user.id on refusal | Fixed ae6b0d7 | Fixed | userId passed; test :162 user.id |
| 22 | plants-notification-client.js:10 | Major | client factory | Older | Out of ticket | only call args changed |
| 23 | plants-notification-client.js:11 | Major | contract-only JSDoc | Older | Out of ticket | comments unchanged |
| 24 | plants-notification-client.test.js:159 | Major | shared refusal helper | Fixed f20beb1 | Fixed | notOkAnswerLine :159 |
| 25 | errors.js:32 | Major | drop data.cause branch | Fixed c082fe8 | Fixed | err: response :32 |
| 26 | errors.test.js:104 | Major | test cause or drop branch | Fixed c082fe8 | Fixed | branch removed |
| 27 | errors.test.js:76 | Major | assert error level | Fixed 78f4c10 | Fixed | whole ecsLine level 'error' :84 |
| 28 | errors.test.js:42 | Major | Not Found title | Older | Out of ticket | title on main :25 |
| 29 | log-fields.js:16 | Major | tenantFields → messageNaming | Kept | Declined | guide :28, :44 |
| 30 | log-fields.js:16 | Major | tenantFields name | Kept | Declined | guide names tenantFields :44 |
| 31 | log-fields.js:13 | Major | referenceNumber param | EUDPA-912 | Declined | new helper; pino-logging.md:112 |
| 32 | log-fields.test.js:123 | Major | url join test | Fixed e9e1072 | Fixed | test :123-131 |
| 33 | log-fields.test.js:33 | Major | one no-event table | Fixed f6f118f | Fixed | test.each :33-41 |
| 34 | logger.js:10 | Major | rename createLogger | Older | Out of ticket | name on main |
| 35 | logger.test.js:51 | Major | cause code test | Fixed 4c3d037 | Fixed | :51-55 |
| 36 | named-values-text.js:1 | Major | rename isNamed | Kept | Declined | animals main message-naming.js:1 |
| 37 | redis-client.js:59,62 | Major | endpoint on every line | Fixed cbec72a | Partly fixed | error line has server.address; connect line (main) does not |
| 38 | auth.test.js:352 | Major | exact expected error | Fixed bf0d7f9 | Fixed | ecsError(new Error('Token expired')) |
| 39 | logger-options.js:27 | Major | cause code + stack tests | Fixed 4c3d037 | Fixed | logger.test.js :51-63 |
| 40 | logger-options.test.js:50 | Major | use shared recorder | Fixed 5119882 | Fixed | recordLogsWrittenTo :50 |
| 41 | logger-options.test.js:72 | Major | no not.toHaveProperty | Fixed 6473363 | Fixed | streamSym toBe :72 |
| 42 | logger-options.test.js:33 | Major | honest title | Fixed 04f3d78 | Fixed | "...exported log destination" |
| 43 | request-logger.js:6 | Major | rename pathToIgnore | Older | Out of ticket | line unchanged |
| 44 | request-logger.test.js:107 | Major | drop "for CDP to rename" | Fixed 75a8229 | Fixed | title :107 |
| 45 | request-logger.test.js:38 | Major | one handler | Fixed a3d8ff0 | Fixed | pageShownHandler :38 |
| 46 | request-logger.test.js:36 | Major | inline PAGE_FAILED | No longer applies | Fixed | used :75 and :142 |
| 47 | animals controller.js:85 | Major | user.id on delete-all | Fixed f45b6f3 | Fixed | deletedEveryNotificationFields; test :332 |
| 48 | animals controller.test.js:31 | Major | shared page helper | Older | Out of ticket | pageOf unchanged |
| 49 | auth/controller.js:40 | Major | log sign-in/out | Older | Out of ticket | lines unchanged; new logging |
| 50 | auth/controller.test.js:28 | Major | real key mismatch | Fixed 17bf13e | Fixed | RS256, two key pairs :21-36 |
| 51 | auth/controller.test.js:95 | Major | assert named error | Fixed bf0d7f9 | Fixed | ecsError :95, :120 |
| 52 | auth/controller.test.js:95 | Major | shared error shape | Fixed bf0d7f9 | Fixed | ecsError ecs-log-lines.js:43 |
| 53 | plants controller.js:89 | Major | user.id on delete-all | Fixed f45b6f3 | Fixed | test :240 |
| 54 | plants controller.js:62 | Major | log selective delete | Older | Out of ticket | lines unchanged |
| 55 | ecs-log-lines.js:120 | Major | own-contract doc comments | Fixed f6bcbaf | Fixed | no restated rule; no caller |
| 56 | ecs-log-lines.js:88 | Major | Set inside function | Fixed c73260e | Fixed | inside reasonsCdp... :88 |
| 57 | ecs-log-lines.js:130 | Major | rename recorders | Kept | Declined | twins' names on main |
| 58 | ecs-log-lines.js:113 | Major | unexport recordingStream | Fixed f6bcbaf | Fixed | not exported, no JSDoc |
| 59 | restore-config-after.js:5 | Major | no JSDoc; restoreIn | Fixed 31bb353 | Fixed | :5 restoreIn, no comment |
| 60 | restore-config-after.js:12 | Major | no hand-rolled resets | Older, EUDPA-909 | Out of ticket | files not in diff |
| 61 | use-auth-disabled-server.js:12 | Major | one auth-off helper | Fixed c432e3e | Fixed | auth-disabled-config.js deleted |
| 62 | use-auth-disabled.js:10 | Major | one mechanism | Fixed c432e3e | Fixed | no vi.mock config left |
| 63 | use-running-server.js:14 | Major | no local hook pairs | Fixed c432e3e | Fixed | no createServer in route tests |
| 64 | auth.js:103 | Major | one user.id identifier | Fixed 0676ab65 | Fixed | crn = payload.contactId auth.js:38; guide :27 |
| 65 | notification-client.js:33 | Major | messages name journey | Older | Out of ticket | messages unchanged |
| 66 | log-and-throw-when-refused.js:19 | Major | one line per refusal | Older, EUDPA-909 | Out of ticket | double log on main; controllers not in diff |
| 67 | test-helpers (notOkAnswerLine) | Major | one refusal-line owner | Fixed f20beb1 | Fixed | backend-answers.js:66 |
| 68 | log-and-throw-when-refused.js:34 | Major | rename doing everywhere | Older | Declined | as #10 |
| 69 | log-fields.js:16 | Major | tenant.* only org | Kept | Declined | as #29 |
| 70 | animals controller.js:85 | Major | user.id on delete-all | Fixed f45b6f3 | Fixed | as #47/#53 |
| 71 | ecs-log-lines.js:43 | Major | ecsError owner | Fixed bf0d7f9 | Fixed | used in 8 tests |
| 72 | use-running-server.js:14 | Major | one server owner | Fixed c432e3e | Fixed | as #61-63 |
| 73 | logger-options.js:27 | Major | cause tests | Fixed 4c3d037 | Fixed | as #35 |
| 74 | notification-client.js:98 | Major | client factory | Older | Out of ticket | as #17/#22 |
| 75 | notification-client.js:13 | Major | contract-only docs | Older | Out of ticket | as #16/#23 |
| 76 | ecs-log-lines.js:130 | Major | recorder names/docs/export | Fixed f6bcbaf | Partly fixed | #55, #58 done; rename declined (#57) |
| 77 | context.test.js:34 | Major | one Vite fixture | Older | Out of ticket | as #7/#8 |
| 78 | errors.js:32 | Major | one decision on cause | Fixed c082fe8 | Fixed | branch removed |
| 79 | logger-options.js:27 | Major | cause tests (+ routing-proxy) | Fixed 4c3d037 | Fixed | here yes; routing-proxy unverified |
| 80 | restore-config-after.js:12 | Major | no hand-rolled resets | Older, EUDPA-909 | Out of ticket | files not in diff; plants unverified |
