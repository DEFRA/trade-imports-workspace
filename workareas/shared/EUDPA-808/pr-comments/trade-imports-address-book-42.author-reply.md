Replies to the review of 10 December, by the row numbers in its address-book table. Every fix is pushed to `chore/EUDPA-808-structured-ecs-logging-across-all` and CI is green.

Where the same code is in the other Java backends (animals, plants, INS, reference-data and dynamics-gateway), the same change went to each of them. The log check scripts are the same in all six.

**Summary:** 73 fixed, 2 partly fixed, 3 already covered by other work, 21 not changed. Where a row mixed this ticket's lines with older ones, only this ticket's part was changed.

### Fixed

**Log check and CI**

- 1: the lockfile names this package (ab64ee2)
- 3, 95: `@returns` names every exit 1 case (2ab2a13)
- 4, 5: in `check-logs.js`, the line label function is named for what it returns, and its doc comment says lines that do not start with `{` are skipped (b08ffda, 6f29cf8)
- 6, 96: the default and `--logs` directories resolve against the repo, not the working directory (4df2e04)
- 8, 9: the malformed-line tests assert the full problem text, and a failing log directory's stderr and exit code are tested (28ed183, 5fc2d27)
- 12: the log check runs as its own CI job, "Log check" (6ecedf0, 3463f08)
- 13: `.gitignore` (95d121c)

**Logging code**

- 14: the TTL index line is tested (756fec9)
- 16, 17, 25, 26, 27, 28, 29, 30, 88, 89: `NotFoundException` owns the not-found and mismatch lines (31b6e05)
- 19, 20, 90: the proxy parse failure carries the stand-in exception (91604d6)
- 21: `CertificateLoaderTest` pins the certificate loader's log lines (85cac48)
- 22: one home for the trust store alias (4b02b9b)
- 31: one refusal verb in `IdentityHeaderFilter`, in the methods this ticket added (eb04bae)
- 33: `RequestTracingFilter` trace header name (e5ad08d)
- 34, 38, 87: `EcsEventEncoder` no longer uses a `ThreadLocal` (c9421af)
- 36: `EcsEventEncoder` Javadoc (94bab5b)
- 37: `EventWithoutNestedContext` is now `EventWithOnlyFlatFields` (aaf72bf)
- 40: `MESSAGE_PREFIX` moved into the `ExceptionWithoutInput` constructor (a8c6d75)
- 41: address and transporter ids move from `event.reference` to `tenant.message` (797d7a5, 0a58d66)
- 42, 97: `LogFields` Javadoc (e68154f)
- 43: `NamedValuesText` Javadoc (25130ec)
- 44: `EmfMeterRegistry` publish failure line tested (044469c)
- 45: external call failures write `error.type` and `error.message` instead of the throwable (c3c920e, 0574c8b)
- 46: `MongoAvailability` separates connected from failed servers (ea98168)

**Tests, config and docs**

- 18, 83, 91: the three `MetricsConfig` lines are tested (72c9353)
- 48, 84, 92: the transporter created, updated and deleted lines are tested (96335c0)
- 50: `OrganisationScopeTest` title (eb04bae)
- 58, 94: the `IdentityHeaderFilterTest` helper this ticket added calls `CapturedLogs.loggedBy` without its own try/catch (eb04bae)
- 51: `AddressServiceTest` asserts the address id in `tenant.message`, under titles that say so (0a58d66)
- 53: `ProxyConfigTest` title (da7aca0)
- 55, 59, 61, 71, 72, 75, 85: one-line log checks assert every field (b2e4939, 9b00767)
- 56: exact assertions on the stand-in message (78266f9)
- 57: the health check filter test sends a route this service serves (716bc43)
- 63: `EcsLoggingIT` raises only `RequestTracingFilter`'s logger to DEBUG and finds the request line by its message (0cd8f9f)
- 65, 66, 67: in `EcsEventEncoderTest`, the start method is `startEncoder`, `log.level` staying flat has its own test, and the collision tests assert the status warning (84f74f6, 4e72aa8, ba08498)
- 69, 70: test titles (3235374, a0ab11d)
- 73: `ExternalCallRecorderIT` finds the first console JSON line through `CapturedConsole` (0d96305)
- 76, 77: the integration test profile sets the web logger to INFO, and its untrue and label-only comments are gone (7a31cd1)
- 79: each test run writes its own ECS log file (44b4b84)
- 82: the README names every logged field (3463f08)

### Partly fixed

- 11: the service name has one owner, `check-log-directory.js`, which reads it from `package.json`, and the test support imports it (baf108d). The version, `'test'`, is still written in both files.
- 68: the four MDC keys and the `trace.id` check in `EcsEventEncoderTest` now use `LogFields` (dc345b1). The three key-value keys are still literals, so the test still spells keys two ways.

### Already covered by other work

- 32: `EcsLoggingIT` now asserts the path, method and trace id, a missing trace id and health check suppression (0cd8f9f, 57a6e68). Clearing the MDC after the chain is older than this ticket.
- 54: every exception handler's log line is now tested (6eff136, 3d96805).
- 74: the `Level` overload is now used by `MetricsConfigTest`, `ProxyConfigTest`, `TrustStoreConfigurationTest` and `EmfMeterRegistryTest`.

### Not changed

**Code older than this ticket.** This pull request did not change these lines.

- 15, 23, 24, 47, 49, 60, 64, 80, 98: left for a separate change, EUDPA-909
- 81: the `MongoCommandMetrics` name is covered by EUDPA-835
- 62, and the second try/catch copy in `IdentityHeaderFilterTest` that 58 names: `AddressScopingIT.linesLoggedBy` and that copy are both older than this ticket. No follow-up is planned for them.

**Other reasons**

- 2: the log check's own tests stay out of CI. They run by hand with `npm --prefix .github/scripts test`, and we judged a CI step for them not worth the cost.
- 7, 10, 86: no shared temp directory helper. It would only tidy set-up in the log check's own tests, which do not run in CI. For the same reason, the `run-check` tests still leave their `run-check-*` temp directories behind.
- 35: a dropped field is still reported only to logback's status manager. The workspace pull request, https://github.com/DEFRA/trade-imports-workspace/pull/406, adds a section to the logging guide, "What the Java check cannot see", that names these cases.
- 39, 99: the stand-in still names only the outer class. Keeping the cause chain as message-free stand-ins would change `ExceptionWithoutInput` in all six backends, so it is left as it is.
- 52, 93: `ProxyConfigTest` and the other tests that read a written line keep the literal key, so they fail if the key written to the log changes.
- 78: the three-line encoder block is still copied, and both copies read the same `service.name` and `service.version` properties. Logback ignores an encoder block included into an appender, so the two appenders cannot share one. Defaulting the two settings in `EcsEventEncoder.start()` was not taken up in this pull request.

