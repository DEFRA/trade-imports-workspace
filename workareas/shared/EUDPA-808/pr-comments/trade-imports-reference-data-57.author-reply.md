@amieljemei every item in your review is now dealt with. CI is green on the latest commit, SonarCloud, Log check and E2E Tests included.

Where the other Java services (animals, plants, ins, address-book and dynamics-gateway) have the same code, the same fix went to each of them on this ticket's branch.

Item numbers below are the ones in your table.

### Fixed (59 items)

**Log lines**

- 14, 16: the search term is back in `tenant.message`, and each unlisted line is written as its code and Latin name, in d97827b
- 17: the STS token line no longer carries `issuedAt`, in 5b6c1ee
- 18, 68, 71: the HTTP_PROXY parse failure carries the `ExceptionWithoutInput` stand-in as its cause, in 49f0723
- 19, 78: an SSL context start-up failure is logged once, in 9257acf
- 20: the SSL context line says how many custom certificates it added (0 or 1), in 55eb4b5
- 23: the validation and type-mismatch handlers log the stand-in too, in 1e4f30b
- 25: a WARN or ERROR during a `/health` request now reaches the log, in 224f4b8
- 35, 66, 67, 70: `LogFields.withTenantMessage` adds `tenant.message`, and every caller uses it, in d97827b

**Log check (`.github/scripts`)**

- 3: a malformed line is reported, not thrown, in f8ddcbf
- 4: the line label always returns a string, and is named for it, in 414ef78
- 5: `flag` is now `logsFlagIndex`, in c438f2d
- 12: the unused fixtures line is gone from `.gitignore`, in 0dc18ec

**Names, comments and docs**

- 13: the README says a value goes in its mapped field, and only the rest in `tenant.message`, in db698ca
- 24: the filter is now `HealthCheckLogFilter`, in the `logging` package, in 66bafc4
- 26: the header field is `traceIdHeaderName` in both classes, in a3a31b0
- 27: the `ThreadLocal` is gone from `EcsEventEncoder`, in c2b090c
- 31: the `EcsEventEncoder` Javadoc is rewritten as one statement of what it writes nested and flat, in cc52ecf
- 29, 30: an `error.*` pair beside a throwable, and a second value for one key, are each left off with a status warning. 4cabb97
- 32: `EventWithoutNestedContext` is now `EventWithOnlyFlatFields`, in 36ff2bf
- 33: `MESSAGE_PREFIX` is no longer a class constant, in 5d7d605
- 36: the `LogFields` Javadoc is true of every key, in 350db07
- 37: the `NamedValuesText` Javadoc describes only the text it returns, in c2c23ab
- 38: `metricsLoggers` is now `newMetricsLogger`, in d97827b
- 65: the integration-test profile's comments are trimmed, in 0f88db5

**Tests**

- 15, 41, 74: the too-short and germinal-codes lines each have a test, in d97827b
- 42: the test has two unlisted lines, in d97827b
- 43: one test covers every unusable proxy URL, in d17c5d5
- 44, 59, 64, 75: tests read `tenant.message` only through `CapturedLogs`, which has a named `textOf` step, in d17c5d5 (59 also in 8ac0523)
- 45, 46, 77: the unreadable-body test has the repo's test title form and only exact assertions, in 6a003b5
- 48: the `url.full` check is gone, in ca99291
- 49: the recorder IT set-up is named for everything it stubs, in 772f410
- 52: `startEncoders` is now `startEncoder`, in 52fb62f
- 53: both collision tests assert the warning, in d63108d
- 54: the absence check is gone, in 6819c13
- 55: the titles say what the view returns, in 5e13120
- 56: one `eventWith` helper builds the test events, in 059d9e9
- 57: the title says what the stand-in's message holds, in 99dd24e
- 58, 79: the empty-collection test compares with the literal `"page 2"`, in 2ef123e, and its title is `of_shouldLeaveOutAnEmptyCollection`. 07e0562
- 60: the titles name the kind of exception thrown, in f3b7d21
- 61: the title and assertions name the fields the line carries, in cc3786c
- 62: `CapturedConsole` owns turning console output into JSON lines, in 9c8d470
- 63: every captured event is `event` or `events` in `CapturedLogs`, in d17c5d5
- 69: both reworded `MetricsConfig` lines have a test, in 605d403

### Not changed (13 items)

- 2, 11, 72: CI does not run the log check's own tests. We judged the extra step not worth its cost. They run with `npm --prefix .github/scripts test`.
- 6: we could not make the test go red. With `.sort()` removed, `readdir` returned name order on every filesystem we tried, macOS and a Linux container included. The sort and the test stay.
- 7, 9, 73: the shared temp-directory helper would only tidy the log check's own tests, which CI does not run.
- 8: the line numbers are right today, and we judged a test for that regression not worth adding.
- 10: we removed `.github/**` in cfe0de7, then put it back in 48c0dcc. The Maven scanner does index `.github/scripts` as JavaScript, and with no JavaScript coverage report every new line of the log check counted as uncovered.
- 28, 76: the encoder still reports an unmapped key, or a key that collides with an object, only as a warning to Logback's status manager. No status listener is registered, so that warning does not reach the deployed output. We decided not to add a listener or a dropped-field marker on this ticket.
- 34: the stand-in keeps the original's class name, in its message and as `error.type`, and its stack frames, but not its cause chain. Adding the chain's class names would change the stand-in in all six Java services, and we decided not to do that on this ticket.
- 40: Logback ignores an encoder in an included fragment ("No encoder set for ECS_FILE"), so that route does not work. We also left the service name and version as encoder properties rather than reading them in `start()`. So the four-line encoder block stays in both files, and both copies read the same `service.name` and `service.version`.

### Older than this ticket (6 items)

What these items point at is older than this ticket, so it is left for a separate change: EUDPA-909.

- 21, 22: the `TrustStoreConfiguration` Javadoc and line comments. This ticket changed only its log lines.
- 39: the logger levels. This ticket moved them unchanged from `logback-spring.xml` into `logback-common.xml`.
- 47: the `if (properties != null)` null-trace-id tests.
- 50: the header literal in `TraceIdPropagationInterceptorTest.setUp`.
- 51: `intercept_shouldCallExecution_withCorrectArguments`.

### Follow-up ticket (1 item)

- 1: Dependabot does not yet cover `@defra/cdp-log-pipeline` in `.github/scripts` in the six Java services. That is EUDPA-911.

