@amieljemei every item in your review is now dealt with. CI is green on the latest commit, SonarCloud, Log check and E2E Tests included.

Some of the other Java services have the same code: animals, ins, reference-data, address-book and dynamics-gateway. Where they do, each got the same fix on this ticket's branch.

Item numbers below are the ones in your table.

### Fixed (78 items)

**Request, response and refusal lines**

- 82 (Critical), with 20, 40, 41, 43 and 66: a refused or not-found read of another organisation's notification now logs "Trader notification access denied". The line carries the reference and the reason as fields, and tests pin it, in 79d6dfe. `GlobalExceptionHandler` still logs the throwable on Forbidden and Not Found
- 88 (Critical), with 22, 33, 71, 74 and 77: `LogFields` has `HTTP_RESPONSE_STATUS_CODE`, and the filter logs one "Response sent" line with the status code, as animals now does, in 49b6d8b, 6766da2 and 1c37d0b
- 89, with 38, 73, 75 and 78: every trader write "requested" line is built by `logRequest` and carries the actor's id as `user.id`, as in animals, in 1c37d0b, 49b6d8b and 1f8cd73
- 87, with 23, 26, 69 and 76: the trace header name has one owner and one name, in 49b6d8b
- 24: `LogFields.TENANT_ID` replaces the filter's own `tenant.id` constant, in b35db39
- 25: the rationale in the `TraderOrganisationHeaderFilter` Javadoc moved to the docs, in 1f8cd73

**Encoder and logging classes**

- 27: the encoder no longer uses a `ThreadLocal`, in d934d6f
- 29: the `EcsEventEncoder` class Javadoc states what is written nested and flat, once, in e6b98fb
- 30: `EventWithoutNestedContext` renamed `EventWithOnlyFlatFields`, in ac2a230
- 31: `MESSAGE_PREFIX` moved into the constructor that uses it, in f00c5b5
- 34: shorter `withTenantMessage` Javadoc, in 1dc115f
- 35: `NamedValuesText` Javadoc says it returns the text, in d3518e5
- 90, with 21: the filter is now `HealthCheckLogFilter` in the logging package, in 2fcf1ee

**Service code and docs**

- 14: the proxy parse-failure line carries the stand-in exception as its cause, and `tenant.message` holds only the redacted proxy, in c20370f
- 15: the invalid-format message is "Invalid HTTP_PROXY format, expected http://host:port", in 7d0c0ca
- 18: the custom SSL context line says how many custom certificates it loaded, 0 or 1, and is tested, in 8b07a6e
- 36: a failed meter publish logs the meter name, not its id, in fbfce64
- 39: locals in `NotificationExpiryStampingLog` renamed for what they hold, in fd3f610
- 79, with 13 and 72: the Logging section of `docs/architecture.md` lists the real fields, in 1f8cd73
- 84, with 70: every Java service apart from address-book, which throws instead, logs "Failed to parse the custom certificate; continuing without it", in f42498c
- 85, with 16: the `CertificateLoader` Javadoc states what it returns and throws, in f42498c
- 86, with 17: unused imports removed from `CertificateLoader`, in f42498c
- 91, with 68: the integration-test profile's comments are true of its own lines, and its web logger is at INFO, in 6766da2

**Log check (`.github/scripts`)**

- 2: the `@param` states only what the function takes, in 15a4638
- 3: the function that labels a line is named for what it returns, in bb6b8d5
- 6: the test title says exactly what `checkLogs` does with a line that does not start with `{`, in 1159dc3
- 7: the two malformed-line tests assert the full problem text, in c7cb166
- 9: a test runs the check against a failing log directory and asserts stderr and the exit code, in b6b5ed2
- 10: the check and its test helper read the service name from `.github/scripts/package.json`, in 3ead789
- 12: the unused fixtures exception removed from `.gitignore`, in b2d78dd

**Tests**

- 42: every `ProxyConfig` line this ticket changed is tested, in cddf841
- 45: the stand-in message is checked with exact assertions only, in 075eae9
- 46 and 60: the admin delete log tests build their requests through `AdminRequests`, in 0ee13fa
- 47: the `url.full` and `organisationId` absence checks removed from `EcsLoggingIT`, in 4fba921
- 48: `NOTIFICATIONS_PATH` moved into the one test that uses it, in 49b6d8b
- 50: the encoder test's start method is named `startEncoder`, in b24e2cd
- 51: the two collision tests assert the status warning, in 8bd05d4
- 52: `log.level` staying flat has its own test, in 1cb7a99
- 53: imports sorted, in 9ef5bf3
- 54: the `EventWithOnlyFlatFields` test titles say what the view returns, in 15acdad
- 55: those test events are built with one helper, in d25fdd3
- 56: the `standingInFor` test title states the message, in 9dd2187
- 57 and 58: the meter publish failure line is checked whole through `CapturedLogs`, with the exact `tenant.message`, in 4345f89
- 59: the failed external call test asserts the exact fields of the line, in f697052
- 61 and 62: the dashboard DEBUG line is tested, and the replace request is set up once, in 1c37d0b
- 63, 65 and 83: the log checks this ticket added assert the level and every field, in 3d0db22 and 417ca8f. The one exception is `traderWriteRoutes_shouldLogTheActorsIdAsUserId`, which checks only `user.id` on purpose. Checks already on `main` are left as they were
- 64: the animals test now asserts these lines through `CapturedLogs` as this one does, in DEFRA/trade-imports-animals-backend@9e0b8cb. Nothing changed here
- 67: `assertOnlyRefusalLogged` moved out of `CapturedLogs` into the admin filter tests, in f3baf85

### Not changed: the code is older than this ticket (4 items)

This ticket did not change these lines. They are the same as on `main`, so they are left for a separate change: EUDPA-909.

- 19: comments in `TrustStoreConfiguration`
- 37: the admin delete logs nothing when the reference-number list is empty or missing
- 44: the `...shouldHandleNullTraceId` tests in `GlobalExceptionHandlerTest`
- 49: `intercept_shouldCallExecution_withCorrectArguments`

### Not changed: decided against (9 items)

- 1, 11 and 80: CI still runs only the log check, not the check's own unit tests. The extra step costs more than it saves. The tests run by hand with `npm --prefix .github/scripts test`
- 5, 8 and 81: no shared temp-directory helper. It would only tidy set-up in the log check's own tests, which CI does not run
- 4: `run-check` keeps its simple argument parsing. CI runs the check with no arguments, so stricter parsing guards nothing
- 28: the encoder still reports dropped fields only to logback's status manager. Instead, the workspace's `docs/best-practices/logging.md` now has a "What the Java check cannot see" section that names the cases, in DEFRA/trade-imports-workspace@aca75412
- 32: `ExceptionWithoutInput` drops the cause chain on purpose, to keep input data out of the logs, as its Javadoc says

