# PR comment check: trade-imports-routing-proxy #18 @ bfa4291
Counts: Fixed 27, Partly fixed 2, Not done 0, Declined 4, Out of ticket 3 (of 36 rows; #34 split: message Fixed, test half Declined, counted Declined)

## Author claims that do not hold
- #1: "SonarCloud analyses the whole project, test-helpers/ included". It does not: `sonar.sources=src/` and `sonar.tests=src/` (sonar-project.properties:15,17), and the scan action passes no extra args (check-pull-request.yml:71-75), so root `test-helpers/` is never indexed; vitest coverage.include is `src/**/*.js`. The three `test-helpers/**` entries still exclude nothing. (In the four Node twins the helpers sit under `src/server/common/test-helpers/`, where an exclusion does work; the routing proxy keeps them at root.)
- #4 / #34 test half: "the test's set-up and title are on main, so they stay". The title (context.test.js:107) and set-up (:102) are on main, but this branch rewrote the assertion (:108-124) to pin `error.type: 'SyntaxError'`, a parse failure, under a title that says the file "is not available", above a message that now says "could not be read". The branch made the mismatch explicit, so "on main" does not cover it.
- #21: "recordingLogger stays, as errors.test.js now uses it" holds. "recordLogsWrittenTo stays exported because it matches ins-administration" does not meet the Must in this repo: no routing-proxy service test imports it, only its own `test.fails` self-test (ecs-log-lines.test.js:132-144).

## Rows still open in this ticket
- #21, test-helpers/ecs-log-lines.js:130, Major: recordLogsWrittenTo still exported (and JSDoc'd) with no service test using it; recordingLogger's `onLine` option (:141-153) has no caller here. Ledger item 7.
- #15, src/server/plugins/logger-options.js:26, Major: tests now cover own code, cause code, cause chain, non-Error err (logger.test.js); still missing: `err.code` passed through untyped, logging.md:38 says error.code is a string, no test shows that. Ledger item 8. (Same line in all four twin logger-options.js files.)

## Declined by the author
- #1: Sonar analyses test-helpers/ too. Does not hold (see above).
- #4: title/set-up on main. Does not hold: branch rewrote this test's assertion to pin SyntaxError.
- #34 (test half): same as #4. Does not hold. Message half Fixed (e79b4a7).
- #12: `isNamed` is on main in animals and plants frontends (message-naming.js:1, origin/main), renaming only the three copies splits one helper's name. Holds.

## Out of ticket
- #5 (EUDPA-909): src/index.js:8 `process.on('unhandledRejection', (error) => {` identical on origin/main. Note: the branch rewrote the body (:9) to `{ err: error }`, but the parameter line is unchanged.
- #10 (EUDPA-909): logger.js `function createLogger() { return logger }` identical on origin/main; branch changed only `pino(loggerOptions, logDestination)`.
- #17 (EUDPA-909): request-logger.js:6-9 `pathToIgnore` identical on origin/main (context lines in the branch diff).

## Non-EUDPA-808 commits on the branch
- 8a7070c "Exclude test-helpers from SonarCloud analysis" (9 Dec 20:06): in support of this ticket. It came 70 min after 94b3041 (9 Dec 18:57) added test-helpers/ecs-log-lines.js(.test.js), and only adds `test-helpers/**` to sonar exclusions; before that test-helpers/ held only component-helpers.js from main. It is the source of row #1: the entries are no-ops because sonar.sources is src/.
- ccef6f6, e08217e: merges of origin/main (template scaffold; package.json/lock conflicts). Not logging work.
- Names EUDPA-808 but not logging work: 7a0dac1 "chore(EUDPA-808): publish the branch image with the Docker Hub-only workflow", an empty commit (no files) to trigger the branch image publish. 303134a and e52c8bc are a sonar-properties drop and its revert (net zero vs 8a7070c), logging-adjacent config only.

## All rows
| # | File:Line | Sev | Reviewer asked (short) | Author said | Verified | Evidence |
|---|---|---|---|---|---|---|
| 1 | sonar-project.properties:16 | Major | drop no-op test-helpers/** entries | Not changed, Sonar analyses whole project (e52c8bc) | Declined (does not hold) | sonar.sources=src/, tests=src/; entries at :16,:22,:24 |
| 2 | context.js:33 | Major | message true of missing and corrupt manifest | Fixed e79b4a7 | Fixed | 'Vite manifest could not be read' :33 |
| 3 | context.test.js:111 | Major | no logger mock, record ECS line | Fixed 2e35d06 | Fixed | recordEcsLogLines :94, mock removed |
| 4 | context.test.js:105 | Major | set-up matches title | Not changed, on main | Declined (does not hold) | :102 returns Error, :114 pins SyntaxError, title :107 "not available" |
| 5 | index.js:8 | Major | rename error to reason | EUDPA-909, on main | Out of ticket | param line identical on main |
| 6 | errors.js:32 | Major | log Boom itself, drop data?.cause | Fixed bc7285c | Fixed | `err: response` :32 |
| 7 | errors.test.js:56 | Major | non-5xx tests fail on any error log | Fixed 2e35d06 | Fixed | per-request recordingLogger, entries toEqual([]) :106-162 |
| 8 | errors.test.js:113 | Major | test data.cause branch | Fixed (branch gone) | Fixed | branch removed |
| 9 | log-fields.js:13 | Major | delete eventFields/userFields | Fixed d746382 | Fixed | only tenantFields, responseStatusFields, mergeLineFields |
| 10 | logger.js:10 | Major | rename createLogger | EUDPA-909, on main | Out of ticket | function identical on main |
| 11 | named-values-text.js:11 | Major | unit tests for every branch | Fixed 8d8f46b | Fixed | named-values-text.test.js 6 tests |
| 12 | named-values-text.js:1 | Major | rename isNamed in 5 repos | Not changed, on main in 2 twins | Declined (holds) | animals/plants origin/main message-naming.js:1 |
| 13 | start-server.js:12 | Major | true start message | Fixed 6c20fe0 | Fixed | 'Server started successfully' + tenantFields port :11-14 |
| 14 | start-server.js:10 | Major | test records start line | Fixed 6c20fe0 | Fixed | start-server.test.js:58-75 tenant.message 'port 3097' |
| 15 | logger-options.js:24 | Major | test each error branch; code as string | Fixed 7156f71 | Partly fixed | branches tested; code untyped :26; item 8 |
| 16 | logger-options.js:62 | Major | one map for options + destination | Fixed c45d6a5 | Fixed | outputForFormat :63-74 |
| 17 | request-logger.js:6 | Major | rename pathToIgnore | EUDPA-909, on main | Out of ticket | lines identical on main |
| 18 | request-logger.test.js:49 | Major | one shared handler | Fixed 1c9ac48 | Fixed | pageShownHandler :38 |
| 19 | request-logger.test.js:118 | Major | title says what it asserts | Fixed 18281e4 | Fixed | :107 |
| 20 | request-logger.test.js:137 | Major | assert whole Request failed line | Fixed 7d71ead | Fixed | :135-145 |
| 21 | ecs-log-lines.js:154 | Major | export only what tests reach | Partly c996401 | Partly fixed | recordLogsWrittenTo exported :130, onLine unused; item 7 |
| 22 | ecs-log-lines.js:46 | Major | set inside its one user | Fixed 6e3369d | Fixed | :88 inside reasonsCdpWouldNotKeepTheLine |
| 23 | ecs-log-lines.test.js:63 | Major | strings with braces etc. | Fixed ce694f6 | Fixed | :77-104 (fixtures fail a naive tokenizer) |
| 24 | vitest.config.js:9 | Major | drop LOG_ENABLED | Fixed 20483eb | Fixed | env only LOG_FORMAT; config default off in test |
| 25 | log-fields.js:1 | Major | tests for 3 modules | Fixed 8d8f46b | Fixed | 3 test files present |
| 26 | logger-options.js:24 | Major | logger.test.js | Fixed 7156f71 | Fixed | logger.test.js :31-81 |
| 27 | start-server.js:11 | Major | start-server test via recorder | Fixed 6c20fe0 | Fixed | as #14 |
| 28 | errors.test.js:116 | Major | no spy on own logger | Fixed 2e35d06 | Fixed | no logger.js mock |
| 29 | named-values-text.js:1 | Major | one set of twin tests | Fixed 8d8f46b | Fixed | as #11/#25 |
| 30 | logger-options.js:24 | Major | one logger test, every branch | Fixed 7156f71 | Fixed | logger.test.js |
| 31 | start-server.js:10 | Major | one message + one test | Fixed 6c20fe0 | Fixed | as #13/#14 |
| 32 | errors.test.js:116 | Major | recorded ECS line, no spies | Fixed 2e35d06 | Fixed | as #3/#7/#28 |
| 33 | errors.js:32 | Major | one decision on err source | Fixed bc7285c | Fixed | fallback dropped |
| 34 | context.js:33 | Major | message + test set-up/title | message fixed; test on main | Declined (message Fixed; test half does not hold) | as #2/#4 |
| 35 | ecs-log-lines.js:46 | Major | set inside fn, routing-proxy + ins-admin | Fixed 6e3369d | Fixed | both at :88 |
| 36 | logger-options.js:62 | Major | one format map, mirrored in twins | Fixed c45d6a5 | Fixed | outputForFormat in all 5 repos |
