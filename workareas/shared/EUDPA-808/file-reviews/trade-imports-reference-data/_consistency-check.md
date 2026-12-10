# Consistency Check: trade-imports-reference-data

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #57 | **Commit:** 96750a6

Compared against the Java peers (address-book #42, animals-backend #161, dynamics-gateway #48, ins-backend #49, plants-backend #34) by diffing the pinned clones with package names normalised. The Node peers share only the ECS field choice and the `@defra/cdp-log-pipeline` check, which this repo also adopts.

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `logging/EcsEventEncoder`, `EventWithoutNestedContext`, `ExceptionWithoutInput`, `NamedValuesText` | all 5 Java peers ✅ | ✅ byte-identical to address-book apart from `package` | CONSISTENT |
| `logback-common.xml`, `logback-console-appender.xml`, `logback-spring.xml`; test `logback-ecs-file-appender.xml`, `logback-integration-test.xml`, `logback-test.xml` | all 5 Java peers ✅ | ✅ identical apart from package in class names | CONSISTENT |
| `.github/scripts` log check (`check-logs.js`, `check-log-directory.js`, `run-check.js`, tests) + `sonarcloud.yml` step + `.gitignore` entries | all 5 Java peers ✅ | ✅ identical apart from `serviceName` | CONSISTENT |
| `EcsLoggingIT`, `EcsEventEncoderTest`, `EventWithoutNestedContextTest`, `ExceptionWithoutInputTest`, `NamedValuesTextTest`, `CapturedLogs` | all 5 Java peers ✅ | ✅ Present | CONSISTENT |
| `LogFields.withTenantMessage` / `LogFields.withReference` helpers | address-book ✅, animals-backend ✅, dynamics-gateway ✅, ins-backend ✅, plants-backend ✅ | ❌ Not found; every line calls `.addKeyValue(LogFields.TENANT_MESSAGE, …)` directly | INCONSISTENT |
| `LogFields.EVENT_REFERENCE`, `EVENT_REASON`, `USER_ID` / `TENANT_ID` | all 5 Java peers ✅ | ❌ Not found | EXPECTED (no notification, user or organisation in scope in reference data) |
| `ProxyConfig` parse-failure line carries the exception | animals/address-book/plants/ins-backend ✅ (`"exception", e.getClass().getSimpleName()`), dynamics-gateway ✅ (`setCause(ExceptionWithoutInput.standingInFor(e))`) | ❌ Exception dropped entirely; `e` unused | INCONSISTENT |
| `MetricsConfigTest` asserts the reworded "Publishing metrics to CloudWatch" / EMF environment lines and their `tenant.message` | animals-backend ✅, plants-backend ✅, dynamics-gateway ✅ | ❌ `MetricsConfig` reworded, `MetricsConfigTest` unchanged and asserts neither line | INCONSISTENT |
| `ExternalCallRecorder` logs "External call completed" with `event.category/action/outcome/duration` | all 5 Java peers ✅ | ✅ Present (plus an HTTP-status `recordFailure` overload, as animals/dynamics also log `http.response.status_code`) | CONSISTENT |
| `GlobalExceptionHandler` passes the throwable, `ExceptionWithoutInput.standingInFor` for unreadable bodies | animals/plants/dynamics/address-book ✅ | ✅ Present (conditional inside the "Bad request" handler) | CONSISTENT |
| Repo doc for the log line rule and how to run the check | address-book README ✅, plants/ins-backend `docs/architecture.md` ✅, dynamics `docs/observability.md` ✅, animals `docs/design-notes.md` ✅ | ✅ README "Logging" + `doc/observability.md` | CONSISTENT |
| `RequestTracingFilter` "Request completed" debug line | address-book only | ❌ Not present | EXPECTED (address-book's own addition; not in the other four Java peers either) |

## Missing Changes

1. **`LogFields.withTenantMessage` (and `withReference`)** — `src/main/java/uk/gov/defra/trade/imports/logging/LogFields.java` has only constants. All five Java peers add `withTenantMessage(LoggingEventBuilder, String)`, and the workspace guide `docs/best-practices/java/spring-boot.md:902` tells readers to write tenant text through `LogFields.withTenantMessage`. Reference data's 14 new lines (`MdmService.java`, `CommoditySearchService.java`, `SpeciesCheckService.java`, `AwsConfig.java`, `MetricsConfig.java`, `ProxyConfig.java`, `CertificateLoader.java`, `PortOfEntry.java`, `ExternalCallRecorder.java`) use `.addKeyValue(LogFields.TENANT_MESSAGE, …)` instead — two ways of writing one field across the services. `withReference` is not needed here (no reference in scope); `withTenantMessage` is.
2. **`ProxyConfig` parse failure** — `src/main/java/uk/gov/defra/trade/imports/configuration/ProxyConfig.java:53-58`. The old line logged `e.getClass().getSimpleName()`; the new one logs only `NamedValuesText.of("proxy", redactCredentials(httpProxy))`, so the exception is lost and `e` is unused. The house rule (`code-quality.md`, "Log the throwable … never only its message") and dynamics-gateway's version (`.setCause(ExceptionWithoutInput.standingInFor(e))`) both point at carrying it as the cause. At minimum it must match the other four peers.
3. **`MetricsConfigTest`** — `src/test/java/uk/gov/defra/trade/imports/configuration/MetricsConfigTest.java`. `MetricsConfig.java` moved "Writing metrics to the {} EMF environment" and "Publishing metrics to CloudWatch namespace {} every {}" to fixed messages with `tenant.message`, but no test asserts either line (only the unchanged "Not publishing…" line at :75). animals-backend, plants-backend and dynamics-gateway each updated their `MetricsConfigTest` to assert the new message and its key-value pair.

## Unique Changes

- `ExternalCallRecorder.recordFailure(ExternalCall, Duration, int status)` and the `EXTERNAL_CALL_COMPLETED` constant / `callLine` helper shape differ from plants-backend's `logCall(..., Throwable cause)` shape. Intentional: MDM answers with error statuses that are not exceptions; `doc/observability.md:16` documents it. Not suspicious.
- `GlobalExceptionHandler` picks `ExceptionWithoutInput.standingInFor(ex)` conditionally inside the "Bad request" handler instead of a separate "Unreadable request body" handler as animals/plants have. Same outcome; not suspicious.
- `CapturedConsole` test support exists here, in address-book and in ins-backend, not in animals/plants/dynamics. Expected variation in test support.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/trade/imports/logging/LogFields.java` (whole class) vs `trade-imports-address-book/.../addressbook/logging/LogFields.java:31-37` | One concept, two mechanisms: peers write tenant text with `LogFields.withTenantMessage(log.atWarn(), NamedValuesText.of(...))`; this repo writes `log.atWarn().addKeyValue(LogFields.TENANT_MESSAGE, NamedValuesText.of(...))`. The shared `logging/` package is otherwise byte-identical across the six services. | Reference data writes `tenant.message` the way the guide and the other Java services do. | Add `withTenantMessage` to `LogFields` (copy from address-book) and route the 14 call sites through it. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `trade-imports-workspace/docs/best-practices/java/spring-boot.md:902` | "`LogFields.withTenantMessage` adds that text; nest them as `LogFields.withTenantMessage(LogFields.withReference(log.atInfo(), reference), …)`" — stated for every Java service | `trade-imports-reference-data`'s `LogFields` has no `withTenantMessage` or `withReference` | The guide's statement holds for reference data too | Add the helper here (see Naming and Reuse) rather than narrowing the guide |

Searched in the pinned clone (`src/`, `README.md`, `doc/`, test titles) for the old wording and found none remaining: `trace id for`, `is shorter than`, `leaves out germinal codes {`, `does not list under their code:`, `issued at:`, `HTTP_PROXY format:`, `HTTP proxy configured:`, `Successfully loaded certificate: `, `Could not record external call`, `ExternalCallMetrics`, `is not a known port type`, `getMessage`, `LogstashEncoder`, `error.message` in docs (`doc/observability.md:16` is accurate).

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 3 inconsistencies found
**Summary:** The shared ECS encoder, logback config, CI log check and tests match the Java peers exactly, but reference data lacks the `LogFields.withTenantMessage` helper every peer and the guide use, drops the exception from `ProxyConfig`'s parse-failure line, and leaves its reworded `MetricsConfig` lines untested where three peers assert them.
