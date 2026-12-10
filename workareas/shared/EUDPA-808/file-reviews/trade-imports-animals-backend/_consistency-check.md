# Consistency Check: trade-imports-animals-backend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #161 | **Commit:** 7785454

Compared against the Java peers (plants-backend as the twin, then address-book, dynamics-gateway, ins-backend, reference-data). The Node peers share no code with this repo; their pino side is out of this comparison.

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `.github/scripts` log pipeline check (`check-logs.js`, `check-log-directory.js`, `run-check.js`, tests) | plants ✅, address-book ✅, dynamics-gateway ✅, ins-backend ✅, reference-data ✅ | ✅ Present; differs from plants only by `serviceName` | CONSISTENT |
| `sonarcloud.yml` runs the log check | all 5 Java peers ✅ | ✅ Present; differs from plants only by project key | CONSISTENT |
| `logging/` package: `EcsEventEncoder`, `EventWithoutNestedContext`, `ExceptionWithoutInput`, `LogFields`, `NamedValuesText` (+ tests) | all 5 Java peers ✅ | ✅ Present; `EcsEventEncoder` byte-identical to address-book bar the package | CONSISTENT |
| `logback-common.xml` / `logback-console-appender.xml` / `logback-spring.xml` | all 5 Java peers ✅ | ✅ `logback-common.xml` identical to address-book | CONSISTENT |
| Test logback (`logback-test.xml`, `logback-integration-test.xml`, `logback-ecs-file-appender.xml`) + `EcsLoggingIT` | all 5 Java peers ✅ | ✅ Present | CONSISTENT |
| `tenant.id` held as `LogFields.TENANT_ID` | address-book ✅ (`IdentityHeaderFilter.java:99` uses `LogFields.TENANT_ID`), ins-backend ✅, dynamics-gateway ✅ | ❌ private `MDC_TENANT_ID = "tenant.id"` in `TraderOrganisationHeaderFilter.java:35` (plants copies the same) | INCONSISTENT |
| Refusal / not-found context in mapped fields, not exception text | address-book ✅ (`GlobalExceptionHandler.java:137-142` logs `event.reference` + `tenant.message` from fields `NotFoundException` now carries) | ❌ `GlobalExceptionHandler.java:146,155` log only the exception; its message holds the ids as text (`NotificationService.java:175-177`: `"... reference number: " + referenceNumber + " organisationId: " + organisationId`) | INCONSISTENT |
| Test for the reworked `Could not publish meter` line in `EmfMeterRegistry` | plants ✅, reference-data ✅, dynamics-gateway ✅ (`EmfMeterRegistryTest` asserts it) | ❌ `EmfMeterRegistry.java` changed, `EmfMeterRegistryTest.java` exists but is not changed and does not assert the line | INCONSISTENT |
| `user.id` on trader notification request lines (AC 7) | plants ❌ (`NotificationController.java:215-217` `logRequest` adds only `event.reference`) | ✅ `NotificationController.java:252-263` adds `user.id` from the actor | INCONSISTENT (twin) |
| `Request received` / `Response sent` debug lines with `http.response.status_code` | address-book ✅, dynamics-gateway ✅; plants ❌, ins-backend ❌ (plants `LogFields` has no `HTTP_RESPONSE_STATUS_CODE`) | ✅ `RequestTracingFilter.java:47-55` | INCONSISTENT (twin) |
| Admin lines: `user.id`, `event.reason` on `AdminSecretFilter`, `organisation-header-missing` reason | plants ✅ | ✅ | CONSISTENT |
| Fixed messages for shared events (`Updating notification`, `Fulfilment view requested`, `Delete of all notifications requested`, `Refused privileged request`, `External call completed`) | plants ✅ | ✅ same text and fields | CONSISTENT |
| Service doc updated with the logging rules | plants ✅ (`docs/architecture.md`), others ✅ (README / observability docs) | ✅ `docs/design-notes.md` "Logging" section | CONSISTENT |

## Missing Changes

1. **`LogFields.TENANT_ID`** — `src/main/java/uk/gov/defra/trade/imports/animals/filter/TraderOrganisationHeaderFilter.java:35` declares `private static final String MDC_TENANT_ID = "tenant.id";` beside `LogFields`, which exists to own every field key. address-book, ins-backend and dynamics-gateway put `TENANT_ID = "tenant.id"` in `LogFields`; address-book's filter uses it. Expected here so the key has one owner (and in plants, which copies the private constant).
2. **Forbidden / not-found context in fields** — `exceptions/GlobalExceptionHandler.java:146` (`log.warn("Forbidden", ex)`) and `:155` (`log.warn("Resource not found", ex)`). The ticket's own example scenario is this refusal (another organisation's fulfilment read), and AC 5 says context goes only in mapped fields. The line's only context is the exception message built at `notification/NotificationService.java:175-177` and the other `CANNOT_FIND_NOTIFICATION_WITH_REFERENCE_NUMBER + referenceNumber` messages. address-book reworked its handler to log `event.reference` and `tenant.message` from fields on the exception. Expected here and in the plants twin (`plants/NotificationService.java:153` has the same text).
3. **`EmfMeterRegistryTest`** — `metrics/EmfMeterRegistry.java:117-123` now logs `Could not publish meter` with `tenant.message` `meter <id>` and the cause. plants, reference-data and dynamics-gateway each changed `EmfMeterRegistryTest` to assert that line; this repo's `src/test/java/.../metrics/EmfMeterRegistryTest.java` is unchanged and has no `Could not publish meter` assertion, so a regression in the field would pass.

## Unique Changes

- **`user.id` on trader request lines** (`notification/NotificationController.java:252-263`, `userIdOf(actor)`). Correct per the mapping guide, but the plants twin's `logRequest` (`plants/.../NotificationController.java:215-217`) logs the same events without `user.id`, which breaks AC 7 ("the animals and plants backends log the same event with the same message and fields"). The fix belongs in plants; recorded here so the pair is decided together.
- **`Request received` / `Response sent` debug lines** (`filter/RequestTracingFilter.java:47-55`) and `LogFields.HTTP_RESPONSE_STATUS_CODE`. Shared with address-book and dynamics-gateway, missing in plants and ins-backend. Same AC 7 twin gap.
- Outbox, S3, transaction-retry and document classes (`OutboxEventLog`, `OutboxAggregateIds`, `S3DocumentService`, `TransientTransactionRetryInterceptor`, `CommitRetryingMongoTransactionManager`, `DocumentService`) have no plants counterpart; changes there are expected scope.
- `NotificationExpiryIndex` says "TTL indexes" here and "TTL index" in plants: animals creates more than one index, so the wording difference is intended.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/trade/imports/animals/filter/TraderOrganisationHeaderFilter.java:35` | `MDC_TENANT_ID = "tenant.id"` is a second constant for a key `LogFields` owns in address-book (`LogFields.TENANT_ID`, used at `IdentityHeaderFilter.java:99`), ins-backend and dynamics-gateway. One concept, two names across the Java services. | The `tenant.id` key is declared once, in `LogFields`, under the name the peers use. | Add `TENANT_ID = "tenant.id"` to `logging/LogFields.java`, use it at `:68` and `:71`, delete `MDC_TENANT_ID`; same in plants. |
| `src/main/java/uk/gov/defra/trade/imports/animals/logging/LogFields.java:12` | Field order differs from the plants twin (`USER_ID` before `TENANT_MESSAGE` here, after it in plants), so a side-by-side diff of the twins shows noise. Minor. | The twins' `LogFields` read the same apart from the fields one has and the other does not. | Order the constants as plants/address-book do once `TENANT_ID` is added. |

## Statements Made Untrue

*None identified (searched: `EcsEventEncoder` "event.* only", `kv(`, `StructuredArguments`, `{}` placeholder log calls in `src/main/java`, `.log(` with string concatenation, `organisationId` / `traceId` in `docs/` and `README.md`, `tenant.id` / `user.id` in `docs/design-notes.md`).* `docs/design-notes.md:81,95,150-154` already states the new field set and the `.github/scripts` check. Note that `docs/design-notes.md:152` says context goes in key-value pairs; the forbidden and not-found lines above are the exception to that, and fixing Missing Change 2 makes the statement true for them.

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 5 inconsistencies found
**Summary:** The shared logging scaffolding matches every Java peer, but `tenant.id` has a private constant where peers use `LogFields.TENANT_ID`, refusal context still rides in exception text where address-book moved it to fields, the reworked meter-publish line has no test unlike three peers, and the animals/plants twins diverge on `user.id` and request/response lines (AC 7).
