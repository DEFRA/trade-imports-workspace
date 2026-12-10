# Consistency Check: trade-imports-address-book

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #42 | **Commit:** cb3dcd0d

Compared against the Java peers (animals-backend #161, dynamics-gateway #48, ins-backend #49, plants-backend #34, reference-data #57) through their cached diffs and pinned clones. The Node peers share only the CI log check idea; their mechanism (pino) differs, so they are not compared line by line.

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `logging/EcsEventEncoder.java` (194 lines) | all 5 Java peers ✅, identical bar package | ✅ identical bar package | CONSISTENT |
| `logging/EventWithoutNestedContext`, `ExceptionWithoutInput`, `NamedValuesText` | all 5 ✅ | ✅ same sizes | CONSISTENT |
| `logging/LogFields` with `withReference` / `withTenantMessage` | animals, plants, ins, dynamics ✅; reference-data has constants only | ✅ (adds `TENANT_ID`, `HTTP_RESPONSE_STATUS_CODE`, as ins and animals do) | CONSISTENT |
| `src/main/resources/logback-common.xml`, `logback-console-appender.xml`, `logback-spring.xml` | all 5 ✅ | ✅ no difference to plants-backend | CONSISTENT |
| Test resources `logback-ecs-file-appender.xml`, `logback-test.xml`, `logback-integration-test.xml`, `application-integration-test.yml` | all 5 ✅ | ✅ differ from plants only by package and service name | CONSISTENT |
| `.github/scripts` log check (`check-logs.js`, `check-log-directory.js`, `run-check.js`, tests, `ecs-line.js`) | all 5 ✅ | ✅ differ only by service name | CONSISTENT |
| `sonarcloud.yml`: `.github/**` coverage exclusion + Node "Check every log line is kept whole by CDP" step | all 5 ✅ | ✅ | CONSISTENT |
| `.gitignore` for `.github/scripts/node_modules/` and log fixtures | all 5 ✅ | ✅ | CONSISTENT |
| `ExternalCallRecorder`: `event.*` via `LogFields`, `setCause(cause)` instead of `error.type`/`error.message` pairs, fixed message "External call completed" | all 5 ✅ | ✅ | CONSISTENT |
| `RequestTracingFilter` puts `trace.id`, `http.request.method`, `url.path` on the MDC | all 5 ✅ | ✅ | CONSISTENT |
| `RequestTracingFilter` writes a DEBUG "Request completed" line with `http.response.status_code` | animals ✅, dynamics ✅; plants ❌, ins ❌, reference-data ❌ | ✅ | SPLIT (3/3). This repo sides with animals and dynamics; the gap is for the other three peers' checks |
| `tenant.id` on the MDC from the organisation-header filter through `LogFields.TENANT_ID` | ins ✅ (constant); animals, plants put a local `MDC_TENANT_ID = "tenant.id"` | ✅ `LogFields.TENANT_ID` (`IdentityHeaderFilter.java:99`) | CONSISTENT here; the local copies are the peers' finding |
| Refusal line `event.reason = "organisation-header-missing"`, message "Refused request" | animals, plants, ins ✅ | ✅ (`IdentityHeaderFilter.java:72-77`, `:175`) | CONSISTENT |
| `GlobalExceptionHandler`: unreadable body logged through `ExceptionWithoutInput.standingInFor` | all 5 ✅ | ✅ (`GlobalExceptionHandler.java:92-93`) | CONSISTENT |
| `EcsLoggingIT` + `testsupport/CapturedLogs` | all 5 have `CapturedLogs`; `EcsLoggingIT` in animals, plants, ins, reference-data | ✅ both, plus `CapturedConsole` (as ins and reference-data) | CONSISTENT |
| `MetricsConfigTest` asserts the reworded "Publishing metrics to CloudWatch" line and its namespace and step | animals ✅, plants ✅, dynamics ✅ | ❌ `MetricsConfig.java:40-48` rewords both EMF lines; `MetricsConfigTest.java` is not in the diff and asserts only the "Not publishing" line | INCONSISTENT |
| Service log lines tested through `CapturedLogs.loggedLinesOf` for each twin service | n/a (in-repo twin) | `AddressServiceTest.java:113-116, 327-330, 340-357` ✅; `TransporterServiceTest.java` ❌ no log assertion | INCONSISTENT |
| `TraceIdPropagationInterceptor` | all 5 ✅ | ❌ absent | EXPECTED: this repo has no outbound HTTP client (no `RestClient`, `WebClient`, `RestTemplate` or Feign in `src/main/java`) |
| `AwsCallRecorder` | animals, ins ✅ | ❌ absent | EXPECTED: the only AWS client is an `StsClient` bean (`AwsConfig.java:19`) nothing calls |
| `ProblemDetailsFactory` | animals, plants, ins ✅ | ❌ absent | EXPECTED: this repo uses its own `Problem` record by design (README "Responses use the service's own `Problem`...") |
| Repo docs link the workspace `docs/best-practices/logging.md` | animals (`docs/design-notes.md`), plants and ins (`docs/architecture.md`), reference-data (`README.md`) ✅ | ✅ `README.md:380` | CONSISTENT |

## Missing Changes

1. **`src/test/java/uk/gov/defra/trade/imports/addressbook/configuration/MetricsConfigTest.java`**: the PR rewrites both EMF log lines in `MetricsConfig.java:40-48` (`"Writing metrics to the EMF environment"` with `tenant.message` `environment ...`, and `"Publishing metrics to CloudWatch"` with `namespace ..., step ...`). animals-backend, plants-backend and dynamics-gateway each updated their `MetricsConfigTest` to assert that line and its values (plants: `emfMeterRegistry_shouldBeCreatedAndLogItsNamespaceAndStep_whenEmfIsEnabledWithNoEnvironment`, `MetricsConfigTest.java:65`). Here no test fails if the namespace or step drops out of the line. Expected: a test that asserts the message and its `tenant.message`, as the peers do.
2. **`src/test/java/uk/gov/defra/trade/imports/addressbook/transporter/TransporterServiceTest.java`**: `TransporterService.java:127, 174, 199` moved "Created transporter", "Updated transporter" and "Soft-deleted transporter" onto `LogFields.withReference`, the same change as `AddressService.java:120, 169, 189`. `AddressServiceTest` gained `loggedLinesOf(...)` assertions for all of them; the transporter twin has none, so the transporter's `event.reference` is unproven. Expected: the same assertions on the transporter side.

## Unique Changes

- `RequestTracingFilter.java:46-48` adds a DEBUG "Request completed" line with `http.response.status_code`. animals-backend and dynamics-gateway do the same; plants-backend, ins-backend and reference-data do not. Intentional here; the split is for the ticket owner to settle across the Java services.
- `IdentityHeaderFilter` also logs an `organisation-mismatch` refusal with `tenant.id` and `pathOrganisation` in `tenant.message` (`:156-166`). Peers have no path-organisation check, so this is expected.
- `MongoCommandMetrics` counts a duplicate-key error as a failure; plants, animals and ins `MongoCallRecorder` count it as a success (`plants MongoCallRecorder.java:46-50`). The class itself is not in this PR (only its test is) and it is a metrics rule, not a logging one, so it is noted rather than counted.
- `ExternalCallRecorder` here takes `(String dependency, String operation, ...)`; the peers take an `ExternalCall`. Pre-existing and outside the diff's change to this class; noted only.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/trade/imports/addressbook/filter/IdentityHeaderFilter.java:41` | One concept, two names across repos. This class reads `ORGANISATION_ID_HEADER = "Trade-Imports-Organisation-Id"` (`:43`), refuses a missing header with `event.reason` `organisation-header-missing` and puts `tenant.id` on the MDC. animals, plants and ins do exactly that in `TraderOrganisationHeaderFilter` (`animals .../filter/TraderOrganisationHeaderFilter.java:34, 61-71, 76`). The file is in this diff, and the README text the PR adds names it again (`README.md:380`). | One name for the filter that enforces the organisation header across the Java services. | Rename to `TraderOrganisationHeaderFilter` (or rename the peers' to one shared name) and update `README.md:380, :381` and the test class name. |
| `src/main/java/uk/gov/defra/trade/imports/addressbook/metrics/MongoCommandMetrics.java:18` | One concept, two names. A `CommandListener` that sends each Mongo command to `ExternalCallRecorder` is `MongoCommandMetrics` here and `MongoCallRecorder` in animals, plants and ins (`plants .../metrics/MongoCallRecorder.java:27`). Its test is in this diff (`MongoCommandMetricsTest.java`). | One name across the services. | Rename to `MongoCallRecorder`, with its test. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `README.md:380` | "The context goes in key-value pairs ...: `event.reference` ..., `event.reason`, `tenant.id` ... and `tenant.message`." | The PR also writes `event.category`, `event.action`, `event.outcome`, `event.duration` (`ExternalCallRecorder.java:66-72`) and `http.response.status_code` (`RequestTracingFilter.java:47`) as key-value pairs, so the list reads as complete but is not. | The README names every key-value field the service writes, or says the list is of the per-line context fields and points at `LogFields` for the rest. | Add "and, for external calls and request completion, `event.category`/`action`/`outcome`/`duration` and `http.response.status_code`". |

Searched in `src/main/java`, `src/test/java`, `README.md`, `docs/`, the workspace's `docs/repos/trade-imports-address-book.md` and `docs/best-practices/logging.md`: `error.type`, `error.message` (remaining hits are `EcsEventEncoder`'s flat throwable fields, still true), `External call {}`, `servers {}`, `in organisation {}`, `Created address {`, `LogstashEncoder`, `logstash`, `{}` placeholders in log messages (none left, so README "Every log message is fixed text" holds), comment lines mentioning `log`/`logs`/`logged`.

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 5 suspicious rows (2 missing test changes, 2 naming, 1 statement made untrue)
**Summary:** The ECS logging mechanism, logback config, CI log check and Sonar step match the Java peers exactly; the gaps are an untested reworded EMF log line, an untested transporter twin, two class names that differ from the peers for the same concept, and a README field list the PR left incomplete.
