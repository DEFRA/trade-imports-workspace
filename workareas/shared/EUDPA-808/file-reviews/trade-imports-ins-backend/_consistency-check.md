# Consistency Check: trade-imports-ins-backend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #49 | **Commit:** fba3748

Compared against the Java peers (address-book, animals-backend, dynamics-gateway, plants-backend, reference-data) by changed-file set and by hashing each shared file with package names normalised. The Node peers share only the `.github/scripts` log check, which is identical here.

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `logging/EcsEventEncoder`, `EventWithoutNestedContext`, `ExceptionWithoutInput`, `NamedValuesText` (+ tests) | identical in address-book, animals-backend, plants-backend, reference-data; dynamics-gateway differs only by package | ✅ identical | CONSISTENT |
| `logback-common.xml`, `logback-console-appender.xml`, `logback-spring.xml`, `logback-test.xml`, `logback-integration-test.xml`, `logback-ecs-file-appender.xml` | all 5 ✅ | ✅ identical | CONSISTENT |
| `.github/scripts` (`check-logs.js`, `check-log-directory.js`, `run-check.js`, tests, `ecs-line.js`) and the sonarcloud.yml "Check every log line is kept whole by CDP" step plus `.github/**` coverage exclusion | all 5 ✅ | ✅ identical | CONSISTENT |
| `HealthCheckFilter` keyed on `url.path` (was `url.full`) | all 5 ✅ | ✅ | CONSISTENT |
| `RequestTracingFilter` puts `trace.id`, `http.request.method`, `url.path` on the MDC | all 5 ✅ | ✅ (same as plants-backend, reference-data) | CONSISTENT |
| `tenant.id` put on the MDC by the organisation-header filter for the whole request | animals-backend `TraderOrganisationHeaderFilter` ✅, plants-backend `TraderOrganisationHeaderFilter` ✅, address-book `IdentityHeaderFilter` ✅ | ❌ `TraderOrganisationHeaderFilter` reads the same header but does not set it; `tenant.id` is added by hand on two debug lines only | INCONSISTENT |
| `Refused request` WARN with `event.reason` `organisation-header-missing` in the header filter | animals-backend ✅, plants-backend ✅ (address-book: own reasons) | ✅ | CONSISTENT |
| `Request received` / `Response sent` debug lines with `http.response.status_code` | address-book ✅, animals-backend ✅, dynamics-gateway ✅; plants-backend ❌, reference-data ❌ | ❌ (docs say "`RequestTracingFilter` only sets them") | DIVERGENT (peers split 3/3; matches plants-backend and reference-data, so not counted against this repo — the workspace guide should pick one) |
| `LogFields` constants | all carry `EVENT_*`, `TENANT_MESSAGE`, `HTTP_REQUEST_METHOD`, `URL_PATH`, `TRACE_ID` | ✅ same set, plus `TENANT_ID`; no `USER_ID` / `HTTP_RESPONSE_STATUS_CODE` | CONSISTENT (unused fields left out, as plants-backend and reference-data do) |
| Logging section in the repo's own docs | address-book README, animals-backend `docs/design-notes.md`, plants-backend `docs/architecture.md` | ✅ `docs/architecture.md` "Logging" | CONSISTENT |
| `EcsLoggingIT`, `CapturedLogs`, `ExternalCallRecorderIT` | address-book, animals-backend, plants-backend, reference-data ✅ (gateway has no EcsLoggingIT) | ✅ (`CapturedLogs` identical to address-book) | CONSISTENT |

## Missing Changes

1. **`tenant.id` on the MDC for every `/notifications` line.** `src/main/java/uk/gov/defra/trade/imports/ins/backend/filter/TraderOrganisationHeaderFilter.java:60` calls `chain.doFilter(request, response)` with no MDC entry. The animals-backend and plants-backend filters of the same name, reading the same `Trade-Imports-Organisation-Id` header, wrap the chain:

   ```java
   try {
       MDC.put(MDC_TENANT_ID, organisationId);
       chain.doFilter(request, response);
   } finally {
       MDC.remove(MDC_TENANT_ID);
   }
   ```

   The workspace guide (`docs/best-practices/logging.md`, "What `tenant.id` holds") says `tenant.id` is "the `Trade-Imports-Organisation-Id` the backend reads". Here it is written only on the two DEBUG lines in `AggregatedNotificationQueryService.java:41,52`, so INFO/WARN/ERROR lines and the `External call completed` lines from a notifications request carry no organisation — the ticket's goal is to filter and count by organisation. `docs/architecture.md:64` records the gap as deliberate ("no filter puts it in the MDC") but gives no reason, and the peers chose otherwise.
   **Must:** every line logged while handling `GET /notifications` carries `tenant.id`, as in animals-backend and plants-backend. **One way:** put `LogFields.TENANT_ID` on the MDC in `TraderOrganisationHeaderFilter` around `chain.doFilter` (using the `LogFields` constant, not a private literal), drop the hand-added key-values in `AggregatedNotificationQueryService`, and update `docs/architecture.md:64` and `EcsLoggingIT`.

## Unique Changes

- **`logging/TraceContext.runWithTraceId` + `NotificationSqsListener`** put a queue message's `correlationId` (or SQS message id) on the MDC as `trace.id`, restoring the enclosing value after. Intentional and in scope: it joins this service's lines to the animals-backend request that raised the event (documented in `docs/architecture.md:57`). Note for the dynamics-gateway check: its `NotificationSqsListener` has no equivalent, so its queue-handling lines carry no `trace.id`. Not a finding against this repo.
- **`NotificationLogFields.withNotification` / `NotificationReference.fromAggregateId`** turn the outbox aggregate ID into the bare reference before writing `event.reference`, as the guide requires ("Never the outbox aggregate ID"). Specific to this service's queue input; intentional.
- Address-lookup client/config log lines rewritten to fixed messages with `tenant.message`; this feature exists only here.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/trade/imports/ins/backend/notification/NotificationErrorHandler.java:54` | `messageLine` re-implements `NotificationLogFields.withNotification`: `LogFields.withTenantMessage(LogFields.withReference(line, NotificationReference.fromAggregateId(...)), NamedValuesText.of("messageId", messageId))` is exactly what `withNotification(line, aggregateId, "messageId", messageId)` does. Two helpers for one "line about one notification" concept. | One helper writes a notification line's reference and tenant message. | Replace `messageLine` with `NotificationLogFields.withNotification(line, aggregateId == null ? null : aggregateId.toString(), "messageId", messageId)`. |

## Statements Made Untrue

*None identified (searched: `MDC_TRACE_ID`, `url.full`, `MDC_URL_FULL`, `MDC_HTTP_METHOD`, `(trace: `, `traceId=`, `LogstashEncoder`, `logstash`, `Address lookup enabled`, `Entra access token claims`, `Minted an STS`, `Entra token endpoint answered`, `Calling the lookup`, `Skipped stale event`, `commonName`, `logs`/`MDC`/`trace` in `AGENTS.md`, `README.md`, `docs/architecture.md`). Every log line `docs/architecture.md` describes still exists under its fixed message; the remaining `url.full` hits are deliberate negative assertions in `HealthCheckFilterTest` and `EcsLoggingIT`, which every Java peer also has.*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 2 inconsistencies found
**Summary:** The shared ECS logging library, logback config and CI log check are byte-identical to the peers. Unlike animals-backend and plants-backend, `TraderOrganisationHeaderFilter` does not put `tenant.id` on the MDC, and `NotificationErrorHandler` duplicates `NotificationLogFields.withNotification`.
