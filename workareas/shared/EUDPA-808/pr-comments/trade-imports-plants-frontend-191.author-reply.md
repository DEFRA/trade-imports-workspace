@amieljemei, the fixes for your review are pushed to `chore/EUDPA-808-structured-ecs-logging-across-all`. The numbers below are the ones in your table. Where your table grouped findings under one rule (66 to 81), the group number sits beside the findings it holds.

Some of this code is also in the animals and INS frontends, INS administration and the routing proxy. Where it is, the same fix went there too, so the copies still match.

**Fixed: log lines**

- 1: an OIDC discovery give-up is written once. The error line keeps the URL and attempt. The error it throws is marked as logged, so "Server failed to start" does not repeat it. cbb792e
- 7, 9, 78: the message is now "Webpack manifest could not be read", which is true for a failed read and a failed parse. 2bcb034
- 11: `logJourneyActionRefused` passes the refusal straight to `journeyLogArguments`. cb9d8b9
- 14, 15: "Backend refused fulfilment read" and "Backend refused request" carry the organisation as `tenant.id` and the signed-in user's Defra ID contact id as `user.id`. "Backend refused request" also carries `http.response.status_code`. The refusal tests assert both ids. 8c92a48
- 19: "New notification opened" logs `startPlace`, as animals does. The `entry` parameter is gone. 6afcab8
- 20: "Declaration refused" carries the organisation as `tenant.id`, and its test asserts it. 39e4538
- 22: the delete refusal is logged through `kit.logRefusal`. 96bc279
- 27, 29, 71: the missing-organisation sign-in line writes the Defra ID contact id (`crn`) as `user.id`, and its test expects it. cfde22f
- 30: the connection retry warning names the call in `event.action` (`<dependency>/<operation>`), and its test asserts it. It does not set `event.category` to external-call, because a line with that category is counted as one call on the dependency dashboard and in the call check. ce3040f
- 31, 32, 74, 79: `catchAll` logs the server error itself. The `data?.cause` fallback and its hand-built test are gone. 5df2a97
- 55: one start line, "Server started successfully", with the port in `tenant.message`, and a test that records it. c15cd01

**Fixed: tests**

- 2, 13, 66, 76: one `ecsError` builder takes the error and builds the expected fields. The copies this pull request added use it, and `errorLogged` is gone. ffcd080
- 3: the OIDC give-up test asserts each line once, through one builder. 7348c91
- 4, 5, 6, 67, 77: one builder for the expected external-call line. The OIDC discovery tests assert `event.action` `defra-id/openid-configuration`, and the token tests compare the whole line. 190e359
- 10: the manifest-failure tests use the recorder's module-reset option, with no static import. 5a04490
- 12: one helper builds the expected "Journey action refused" line, with the message from one exported constant. 93aa514
- 16: the expected tenant id is exported from `test/setup-organisation-context.js`, so the test names where it comes from. be82953
- 34: the test is titled for an error not yet logged, and a new test shows an error already logged gives no `err` and no `http`. c6cc282
- 36, 37, 69, 80: `mergeLineFields` tests for `url` on both sides, and for the second argument winning a shared key. bd01048
- 40: the request-field mixin test sits in `logger-options.test.js`, under `loggerOptions`. 36502ab
- 41: the module-logger shape test is deleted. 5f5a201
- 45: the title is now "Should give no fields for a logger nothing was recorded for". abbd868
- 48, 50: the `/refused` fixture logs through `journeyLogArguments` at warn, and the expected line says warn. 56e1884
- 49: the completed-request title says only what the test asserts. b3d45b7
- 52: the title names the interface id in `tenant.message`. 057c58c
- 56: the start-server test restores `httpProxy` through `restoreConfigAfterEach`. 70051d3
- 58, 75: tests for a brace, bracket, colon and escaped quote inside a string. 32c5ff4

**Fixed: code and docs**

- 25, 63, 72: the `logRefusal` and `recoverableSave` doc comments say where each key goes: an `organisationId` to `tenant.id`, other ids to `tenant.message`. a9b13f9
- 35: the `mergeLineFields` parameters are `baseFields` and `winningFields`. 46ff136
- 38: one lookup holds each log format's options and destination. 502502d
- 46: the request logger no longer repeats hapi-pino's ignore check. 25ad5a8
- 51, 65, 70: the doc comments on `recordExternalCallInBackground` and `requestMetrics` are back. 5641729
- 17, 57, 73: the recorders' doc comments share one wording, with no list of exempt fields, and the recipe line in `add-a-page.md` says the same. 3d23a1a, 7799306
- 62: `tenant.message` is written one way in test titles and doc comments. 35fac94
- 64: `architecture.md` names `userFields`, `user.id` and `journeyLogArguments`, as the animals copy does. 8c92a48, c256363

**Already fixed by another change**

- 44: the logging guide (`docs/best-practices/node/pino-logging.md`) now describes how request lines get their request fields. af122d6d in DEFRA/trade-imports-workspace#406

**Not changed**

- 8, 18, 23, 24, 26, 28, 33, 39, 47, 54, 59, 60, 81: the code is older than this ticket (it is on `main`), so it is left for a separate change: EUDPA-909.
- 2 and 9, the older parts: the expected error in the one-retry test, and the manifest test's set-up and describe title, are as on `main`. They go to the same separate change.
- 21: the submission path and its tests are as on `main`. This pull request changed only the fields the line writes, so the missing test goes to the same separate change.
- 61: three of the four hand-written `BackendRequestError` blocks are on `main`. The fourth, in the new `user.id` and `tenant.id` refusal test, follows them so the file keeps one pattern. One builder for all four goes to the same separate change.
- 42, 43, 68: `isNamed` is on `main` in the animals and plants frontends. Renaming it only in the services that copied it would give one helper two names.
- 53: `tenantFields` writes the `tenant.*` fields, and the logging guide makes `tenant.message` the place for any other value, so the name stays.

