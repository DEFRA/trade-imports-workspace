@amieljemei, the fixes for your review are pushed to `chore/EUDPA-808-structured-ecs-logging-across-all`. The numbers below are the ones in your table.

Where the animals, plants and INS frontends or INS administration have the same code, the same fix went to them too. One exception: the `data?.cause` fallback in `catchAll` (6, 8, 33) came out only here, in the plants frontend and in INS administration. The animals and INS frontends keep it, because their own code raises errors with a cause in `data`.

**Fixed: log lines**

- 2, and 34's message: the message is now "Vite manifest could not be read", which is true of a failed read and a failed parse. e79b4a7
- 6, 8, 33: `catchAll` logs the server error itself as `err`. The `data?.cause` fallback is gone, so 8's untested branch no longer exists. bc7285c
- 13, 14, 27, 31: one start line, "Server started successfully", with the port in `tenant.message`. A start-server test records it and checks it against the CDP log pipeline. 6c20fe0
- 16, 36: one lookup holds each log format's options and destination. c45d6a5

**Fixed: tests**

- 3, 7, 28, 32: `context.test.js` and `errors.test.js` no longer mock the logger. They assert the recorded ECS line, and the non-5xx tests check that no error line is written. 2e35d06
- 11, 25, 29: added the `log-fields`, `named-values-text` and `request-log-fields` tests from INS administration. 8d8f46b
- 15, 26, 30: added `logger.test.js`. It covers an err with its own code, the code of its cause, the cause chain in the stack trace, and an err that is text or an object. 7156f71
- 18: the four routes share one page-shown handler. 1c9ac48
- 19: the title now says only what the test asserts. 18281e4
- 20: the failed-request test asserts the whole line, with its request and error fields. 7d71ead
- 23: added tests for a brace, bracket, colon and escaped quote inside a string. ce694f6
- 24: `LOG_ENABLED` is no longer set for the whole unit suite. 20483eb

**Fixed: config and test helpers**

- 9: removed `eventFields` and `userFields`. d746382
- 22, 35: the formatter-fields set is now inside `reasonsCdpWouldNotKeepTheLine`. 6e3369d

**Partly changed**

- 21: `recordingStream` is no longer exported, and the doc comments no longer repeat the exempt-field list. c996401. `recordingLogger` stays, as `errors.test.js` now uses it. `recordLogsWrittenTo` stays exported because this file matches INS administration's copy, whose logger options test imports it.

**Not changed**

- 1: the `test-helpers/**` entries in `sonar-project.properties` stay. SonarCloud analyses the whole project, `test-helpers/` included, so they keep the helpers out of what it counts. e52c8bc
- 4, and 34's set-up and title: the test's set-up and title are on `main`, so they stay as they are.
- 5, 10, 17: the code is older than this ticket. The `error` parameter in `index.js`, `createLogger` and `pathToIgnore` are all on `main`, so they are left for a separate change: EUDPA-909
- 12: `isNamed` is on `main` in the animals and plants frontends. Renaming it only in the three services that copied it would give one helper two names.

