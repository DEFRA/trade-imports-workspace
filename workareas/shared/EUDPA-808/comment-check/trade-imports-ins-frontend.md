# PR comment check: trade-imports-ins-frontend #135 @ 3baee97
Counts: Fixed 86, Partly fixed 3, Not done 0, Declined 13, Out of ticket 12 (of 114 rows)

## Author claims that do not hold
- #57: the reply says "each notification type test asserts the exact set of lines the request writes". Only the refusal tests (:204, :216) and two hand-over/return tests (:126, :244) do. 'logs no warning' still checks one message is absent (`loggedWith(GET_NOT_RECOGNISED_MESSAGE).toEqual([])`), and the returning hand-over test.each checks per message, with an absence check at :142. notification-type/controller.test.js:358-366, :132-157
- #48 (counted fixed under 106): the line now goes through request.logger, but the user.id that #48's Must asks for was not added. transporter/transporter-type.controller.js:62-67
- #27: the reply's claim (definedOnly drops '') is true, but the Must's "one helper decides a blank value is absent" is not met. definedOnly (log-fields.js:3-6) and isNamed (named-values-text.js:1-2) still both decide, and they disagree on an empty list.

## Rows still open in this ticket
- #27, src/server/common/helpers/logging/log-fields.js:3, Major: the blank-value rule has two homes (definedOnly and isNamed), and they disagree on []. Ledger #14
- #57, src/server/app/features/notification-type/controller.test.js:358, Major: 'logs no warning' and the returning hand-over test.each do not assert the exact set of lines. Ledger #15
- #48, src/server/app/features/address-book/transporter/transporter-type.controller.js:62, Major: no user.id on the start line. Main logged no user here, so this is a decision against "no new data" first. Ledger #16

## Declined by the author
- #33: both load-failed expectations "only had their fields changed". Partly holds: the duplication is on main, but the branch rewrote both copies (list.type-filter.controller.test.js:248, list.controller.test.js:401), so one builder was in reach.
- #37: "older than this ticket". Weak: the `refuse` name is on main, but the branch rewrote its body, which now returns the logged entries (return-to.test.js:162-166). It is still called for an honoured return at :205.
- #40, #55, #77, #109, #111: tenantFields stays, and other values go in tenant.message. Holds: logging.md:28 sends "any other value the line decided on" to tenant.message, and tenantFields writes both tenant.id and tenant.message.
- #73: catchAll logs `response.data?.cause ?? response`. Weak: the Boom's own message ('Reference data unavailable', countries/index.js:17) and its dataset no longer reach the line, though main logged both the Boom stack and the cause (errors.js:27-31).
- #76, #94, #100: the eventFields key stays `notificationReference`, and the rename goes to EUDPA-912. Partly holds: pino-logging.md:112 now records which key each service takes, but log-fields.js is new on this branch, so the split across twins is this ticket's.
- #83: isNamed is kept to match the animals/plants message-naming.js on main. Holds as a twin-consistency reason, but named-values-text.js is new on this branch (named-values-text.js:1), and the test title "no value is named" (:49) keeps the wrong word.
- #91: the recorder names stay "the same in all five services". Weak: recordingLogger and recordLogsWrittenTo are new on this branch, and the "would not keep whole fails the running test" sentence is still written twice in JSDoc (ecs-log-lines.js:137-138, :151-152).

## Out of ticket
- #13 (EUDPA-909): add-a-page.md:74-83 are the same as on origin/main. The branch changed only :137. Caveat: the log-fields.js builders the recipe should name are new in this ticket.
- #31 (EUDPA-909): the list.controller.test.js:351 title is the same as on main. Only the body changed.
- #34 (EUDPA-909): the list.type-filter.controller.test.js:227 title and its log assertion are on main (main :223, :242).
- #43, #47 (EUDPA-909): both NO_TYPE_CHOSEN_MESSAGE constants are on main (commercial :28, private :29).
- #45 (EUDPA-909): the transporterSummaryLines JSDoc (transporter/delete.controller.js:35-37) is untouched by the branch diff.
- #50 (EUDPA-909): `transporterId: id` and `const { id }` are on main (transporter/view.controller.js main `{ organisationId, transporterId: id }`).
- #52 (EUDPA-909): `const { id } = request.params` is on main. Note: the branch added the `addressId: id` rename at view.controller.js:82, :91.
- #81 (EUDPA-909): createLogger() is unchanged against main (logger.js diff only rewires the destination).
- #96 (EUDPA-909): `crn: payload.contactId` is on main (plugins/auth.js:47).
- #98 (EUDPA-909): this repo's part is fixed (#102). The twins' raw SyntaxError logging is on main (animals real.requests.test.js:597 at origin/main).
- #99 (EUDPA-909): the animals twin's lines are `{ err }` only, both on main and at PR head (animals controller.js:54, :70).

## Non-EUDPA-808 commits on the branch
- 7d975b3 Merge origin/main: brings EUDPA-874, EUDPA-875 and a neostandard bump. Not logging work.
- ed977e2 Merge origin/main: brings EUDPA-879 (IDM stub note), EUDPA-802 playwright and Dependabot bumps. Not logging work.
- ecb5ff0 Merge origin/main: brings main's history (Dependabot, EUDPA-802/855/817/776 and others). Not logging work.
- Every other commit is fix/feat(EUDPA-808). They are logging work for this ticket, or test, doc or AGENTS.md tidy-ups that follow from it.

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | get-oidc-config-with-retry.test.js:134 | Major | build lines via ecsLine | fixed (103) | Fixed | discoveryFailureLine :37 via ecsLine |
| 2 | get-oidc-config-with-retry.test.js:150 | Major | shared config set-up | fixed (3) | Fixed | :152 adds idm key only |
| 3 | get-oidc-config-with-retry.test.js:21 | Major | no vi.mock of config.js | fixed b0f5c7c | Fixed | config.set :66, restoreConfigAfterEach :55 |
| 4 | get-oidc-config.test.js:90 | Major | assert whole external-call line | fixed 6e20eee | Fixed | :93 expectedExternalCallLine |
| 5 | refresh-tokens.test.js:96 | Major | assert outcome success | fixed 6e20eee | Fixed | :99-107 |
| 6 | token-exchange-timer.test.js:41 | Major | assert action, duration, level | fixed 6e20eee | Fixed | :54-62 level from rows |
| 7 | verify-token.test.js:153 | Major | assert outcome success | fixed 6e20eee | Fixed | :156-164 |
| 8 | wreck-agent.js:9 | Major | drop serverAddress | fixed (113) 0ee7ce7 | Fixed | :26 inline host:port |
| 9 | wreck-agent.real.test.js:71 | Major | ecsLine + retryWarningLine | fixed (103) | Fixed | :22 retryWarningLine |
| 10 | context.js:45 | Major | "could not be read" | fixed 4fe73ef | Fixed | :45; twins not checked |
| 11 | context.test.js:160 | Major | use ecsError | fixed 9def418 | Fixed | :145 ecsError(readError) |
| 12 | plugins/auth.test.js:184 | Major | title or retry assertion | fixed d24cee2 | Fixed | retitled |
| 13 | add-a-page.md:83 | Major | recipe names log-fields builders | not changed, EUDPA-909 | Out of ticket | :74-83 = main |
| 14 | architecture.md:174 | Major | user.id truth | fixed (114) | Fixed | crn = payload.contactId (auth.js:47) |
| 15 | architecture.md:176 | Minor | which lines carry request fields | fixed 0c2af58 | Fixed | architecture.md Log lines |
| 16 | features.md:287 | Major | name every discarded-roles field | fixed 26f78b8 | Fixed | features.md:290-293 |
| 17 | testing.md:55 | Major | describe ecs-log-lines once | fixed d052500 | Fixed | :55 links, :194-221 |
| 18 | testing.md:56 | Major | correct what recordEcsLogLines returns | fixed d052500 | Fixed | :194-198 |
| 19 | add.controller.js:95 | Major | one helper, no flat context | fixed (107) | Fixed | handshakeLogFields |
| 20 | add.controller.js:224 | Major | test the four lines | fixed (108) 453da94 | Fixed | test :106, :120, :1341, :1368 |
| 21 | add.controller.test.js:1157 | Major | same as 20 | fixed (108) | Fixed | as 20 |
| 22 | add.controller.test.js:458 | Major | one no-type-chosen builder | fixed 00f4655 | Fixed | organisationInfoLine :447-492 |
| 23 | address-type.controller.js:59 | Major | request.logger | fixed (106) | Fixed | :55, :79 request.logger |
| 24 | address-type.controller.test.js:196 | Major | shared info-line builder | fixed 00f4655 | Fixed | :199 organisationInfoLine |
| 25 | delete/delete.controller.js:52 | Major | test the five lines | fixed ccc756c | Fixed | test expectInfoLine/RefusedCall x5 |
| 26 | edit/edit.controller.js:82 | Major | test the six lines | fixed 268e74d | Fixed | test :208, :278, :415, :443, :465, :541 |
| 27 | handshake-context.js:21 | Major | one blank-value rule | fixed 3bfc73c | Partly fixed | log-fields.js:5 vs named-values-text.js:1; ledger #14 |
| 28 | handshake-context.js:15 | Major | one handshakeLogFields | fixed (107) | Fixed | handshake-context.js:15 |
| 29 | list.controller.test.js:298 | Major | state the exact tenant.message | fixed 30f1b11 | Fixed | :300 takes the text |
| 30 | list.controller.test.js:42 | Major | no infoLogs alias; assert level | fixed (105) | Fixed | :43, :277 |
| 31 | list.controller.test.js:348 | Major | retitle | not changed, EUDPA-909 | Out of ticket | title = main |
| 32 | list.tabs.controller.test.js:73 | Major | no infoLogs alias | fixed (105) | Fixed | no alias in src |
| 33 | list.type-filter.controller.test.js:246 | Major | one loadFailedLine | not changed, EUDPA-909 | Declined | both copies rewritten by branch |
| 34 | list.type-filter.controller.test.js:227 | Major | title names the log assertion | not changed, EUDPA-909 | Out of ticket | main :223, :242 |
| 35 | record-id-params.js:24 | Major | tenant.id + user.id | fixed 65aad7f | Fixed | :29-36 |
| 36 | record-id-params.js:24 | Major | test the line | fixed 65aad7f | Fixed | test :73-88 |
| 37 | return-to.test.js:151 | Major | rename refuse | not changed, EUDPA-909 | Declined | body rewritten :162-166 |
| 38 | return-to.test.js:171 | Major | state the text in rows | fixed bc54d03 | Fixed | rows 3rd column |
| 39 | transporter-navigation.js:42 | Major | request.logger | fixed (106) | Fixed | :38 |
| 40 | transporter-save.js:35 | Major | transporterId home | not changed (111) | Declined | logging.md:28 |
| 41 | transporter-save.js:34 | Major | test the three lines | fixed c3d65c2, b3f440f | Fixed | private test :213, :243, :265 |
| 42 | commercial-transporter.controller.test.js:74 | Major | no infoLogs alias | fixed (105) | Fixed | :78 linesWithMessage |
| 43 | commercial-transporter.controller.test.js:29 | Major | message in shared helper | not changed, on main | Out of ticket | main :28 |
| 44 | transporter/delete.controller.js:60 | Major | test the lines | fixed 2b091fd | Fixed | test :165-285 |
| 45 | transporter/delete.controller.js:36 | Major | delete JSDoc | not changed, EUDPA-909 | Out of ticket | not in branch diff |
| 46 | private-transporter.controller.test.js:69 | Major | no infoLogs alias | fixed (105) | Fixed | no alias in src |
| 47 | private-transporter.controller.test.js:31 | Major | message declared once | not changed, on main | Out of ticket | main :29 |
| 48 | transporter-type.controller.js:64 | Major | request fields + user.id | fixed (106) | Partly fixed | :62 request.logger, no user.id; ledger #16 |
| 49 | transporter-type.controller.js:64 | Major | test the start line | fixed d03972a | Fixed | test :58 |
| 50 | transporter/view.controller.js:53 | Major | name it transporterId | not changed, EUDPA-909 | Out of ticket | rename on main |
| 51 | transporter/view.controller.js:61 | Major | test the two lines | fixed b0bbb84 | Fixed | test :253, :306 |
| 52 | view/view.controller.js:56 | Major | name it addressId | not changed, EUDPA-909 | Out of ticket | const { id } on main |
| 53 | view/view.controller.js:76 | Major | test the two lines | fixed 09a618c | Fixed | test :194, :246 |
| 54 | address-lookup-spike/controller.js:115 | Major | one loggableError | fixed (102) | Fixed | log-fields.js:53 |
| 55 | dashboard/view-model/list.js:81 | Major | arrivalDate home | not changed (111) | Declined | logging.md:28 |
| 56 | notification-type/controller.js:102 | Major | one user.id | fixed (114) | Fixed | crn = contactId (real mode) |
| 57 | notification-type/controller.test.js:199 | Major | exact set of lines | fixed 242d7c0 | Partly fixed | :358-366, :132-157; ledger #15 |
| 58 | notification-type/controller.test.js:273 | Major | no warnedWith alias | fixed (105) | Fixed | :61 loggedWith |
| 59 | dependency-operations.test.js:131 | Major | ecsLine + ecsParseFailure | fixed (103) | Fixed | :139 ecsParseFailure |
| 60 | request-dependency.js:18 | Major | one loggableError | fixed (102) 045b18b | Fixed | log-fields.js:53 |
| 61 | request-dependency.test.js:69 | Major | drop absence check | fixed 569c713 | Fixed | no not.toContain |
| 62 | auth/controller.js:42 | Major | message from authPaths | fixed 4f52c13 | Fixed | :47, :70 |
| 63 | auth/controller.js:63 | Major | one sign-in ids helper | fixed (114) | Fixed | signInIdsFields :29 |
| 64 | auth/controller.test.js:215 | Major | pin whole error | fixed 99c57ec | Fixed | :217, :234 ecsError |
| 65 | auth/controller.test.js:77 | Major | no errorLogs alias | fixed (105) | Fixed | no alias in src |
| 66 | auth/controller.test.js:78 | Major | signInRefusal via ecsLine | fixed (103) | Fixed | :78-87 |
| 67 | auth/controller.test.js:160 | Major | "user's id" | fixed 12765fe | Fixed | :162 |
| 68 | idm-sign-in.js:77 | Major | no sessionId | fixed 641bc93 | Fixed | idmIdsOf :69-72 |
| 69 | idm-sign-in.proxy.test.js:63 | Major | proxiedHostnamesLine | fixed (103) | Fixed | :99, :121 |
| 70 | idm-sign-in.proxy.test.js:62 | Major | no infoLogs alias | fixed (105) | Fixed | no alias in src |
| 71 | idm-sign-in.test.js:434 | Major | ecsLine, ecsError, hoist msgs | fixed (103) | Fixed | :56-57, :434 |
| 72 | idm-sign-in.test.js:497 | Major | pin refusal line, retitle | fixed 641bc93 | Fixed | :477-494 |
| 73 | errors.js:28 | Major | log the Boom with cause chain | not changed | Declined | errors.js:28 cause ?? response |
| 74 | errors.test.js:196 | Major | failureLine via ecsLine | fixed (103) | Fixed | :184 |
| 75 | errors.test.js:93 | Major | one builder, no mockStack | fixed 6eefc32 | Fixed | :94 mockRequest |
| 76 | log-fields.js:13 | Major | one eventFields key name | not changed (100), EUDPA-912 | Declined | log-fields.js:13 |
| 77 | log-fields.js:16 | Major | rename tenantFields | not changed (111) | Declined | logging.md:28 |
| 78 | log-fields.js:40 | Major | guard inside helper | fixed (102) | Fixed | :53-54 |
| 79 | log-fields.test.js:113 | Major | test url join | fixed 6714e5c | Fixed | :124-133 |
| 80 | log-fields.test.js:35 | Major | one empty-input table | fixed (110) 57276a5 | Fixed | :34-42 |
| 81 | logger.js:7 | Major | rename createLogger | not changed, EUDPA-909 | Out of ticket | createLogger = main |
| 82 | logger.test.js:7 | Major | test tags stripped | fixed 14274a3 | Fixed | :21 |
| 83 | named-values-text.js:1 | Major | rename isNamed | not changed, twins | Declined | file new on branch |
| 84 | named-values-text.test.js:31 | Major | keep 0/false | fixed b560fd7 | Fixed | :43-46 |
| 85 | request-logger.test.js:88 | Major | ecsLine, no INFO | fixed (103) | Fixed | no spread in file |
| 86 | request-logger.test.js:50 | Major | one handler | fixed (112) 9874258 | Fixed | pageShownHandler :55-65 |
| 87 | request-logger.test.js:111 | Major | title | fixed 652cc66 | Fixed | :103 |
| 88 | publish-metrics.js:32 | Major | list to namedValuesText | fixed 7ddca24 | Fixed | metricNames array |
| 89 | start-server.js:21 | Major | one true start line | fixed e80f8c6 | Fixed | 'Server started successfully' + port |
| 90 | start-server.js:22 | Major | test start line | fixed e80f8c6 | Fixed | test :89-100 |
| 91 | ecs-log-lines.js:140 | Major | names say they fail the test | names stay | Declined | JSDoc :137-138, :151-152 |
| 92 | ecs-log-lines.js:181 | Major | move noTypeChosenLine | fixed (104) | Fixed | organisation-info-line.test-support.js |
| 93 | ecs-log-lines.test.js:34 | Major | titles | fixed a845d4d | Fixed | :37, :62 |
| 94 | log-fields.js:13-14 | Major | one key in five copies | not changed (100) | Declined | EUDPA-912 |
| 95 | log-fields.js:32 | Major | named constant | fixed 9207077 | Fixed | :31 |
| 96 | auth/controller.js:51 | Major | name it contactId | not changed, EUDPA-909 | Out of ticket | auth.js:47 on main |
| 97 | pino-logging.md:3,110 | Major | guide states each key | not changed (100) | Fixed | pino-logging.md:112 |
| 98 | log-fields.js:40-50 | Major | twins take the guard | EUDPA-909 | Out of ticket | animals main real.requests.test.js:597 |
| 99 | auth/controller.js:60-85 | Major | same fields in twins | not changed, on main | Out of ticket | animals controller.js:54, :70 `{ err }` on main |
| 100 | log-fields.js:13 | Major | one eventFields key | EUDPA-912 | Declined | log-fields.js new on branch |
| 101 | auth/controller.js:51 | Major | sign-in ids owner | fixed (114) | Fixed | signInIdsFields |
| 102 | log-fields.js:40 | Major | loggableError | fixed 045b18b | Fixed | :53; twins Out (98) |
| 103 | ecs-log-lines.js:173 | Major | all lines via ecsLine | fixed bd74578 | Fixed | only redis test spreads (on main) |
| 104 | ecs-log-lines.js:181 | Major | no-type line in address-book support | fixed f947e26, 00f4655 | Fixed | constants Out (43, 47) |
| 105 | ecs-log-lines.js:231 | Major | no level-named aliases | fixed f6aa4f6 | Fixed | grep infoLogs/errorLogs/warnedWith: none |
| 106 | request-logger.js:7 | Major | request.logger in 3 controllers | fixed 9a18be8 | Fixed | :55, :38, :62 |
| 107 | handshake-context.js:15 | Major | handshakeLogFields | fixed df20890 | Fixed | add.controller.js :188, :207, :274, :314, :322 |
| 108 | add.controller.test.js:1157 | Major | test four lines | fixed 453da94 | Fixed | as 20 |
| 109 | log-fields.js:16 | Major | other values home | not changed (111) | Declined | logging.md:28 |
| 110 | log-fields.test.js:35 | Major | retitle/merge | fixed 57276a5 | Fixed | :34-42 |
| 111 | log-fields.js:16 | Major | split namedValues helper | not changed | Declined | logging.md:28 |
| 112 | request-logger.test.js:50 | Major | one handler | fixed 9874258 | Fixed | pageShownHandler |
| 113 | wreck-agent.js:9 | Major | drop branch | fixed 0ee7ce7 | Fixed | :26 |
| 114 | auth/controller.js:51 | Major | user.id = contactId | fixed 79ece29 | Fixed | auth.js:47; stub caveat |
