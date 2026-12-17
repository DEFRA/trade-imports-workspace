# Consistency Check: trade-imports-animals-backend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #161 | **Commit:** 6091cdf

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `EcsEventEncoder` unprefixed-key Javadoc | plants ✅:30-31, INS ✅, address-book ✅, reference-data ✅; gateway ❌ | ✅ Present (`EcsEventEncoder.java:30-31`) | CONSISTENT |
| `LogFields` owns `TRACE_ID` and `event.*` keys | plants ✅:15-19, INS ✅:16-20, address-book ✅:16-20, reference-data ✅:11-15; gateway ❌ | ✅ Present (`LogFields.java:16-20`) | CONSISTENT |
| `ExternalCallRecorder` `setCause` | plants ✅:77, gateway ✅:132, INS ✅:142, address-book ✅:74, reference-data ✅:53 | ❌ Flat `error.type`/`error.message` (`ExternalCallRecorder.java:141-142`) | INCONSISTENT |
| Unreadable-body without quoting input | gateway `ExceptionWithoutInput` `:33`; address-book `withExceptionClass` `:91` | ❌ `log.warn(..., ex)` (`GlobalExceptionHandler.java:77`) | INCONSISTENT |
| HTTP_PROXY parse: class in `tenant.message`, no `setCause` | plants ✅:59-63, INS ✅:61-66, address-book ✅:73-78; gateway stand-in; reference-data ❌ `setCause` | ✅ (`ProxyConfig.java:59-63`) | CONSISTENT |
| `check-logs.js` JSON-only escapes | plants/INS/address-book/reference-data ✅; gateway ❌ | ✅ (`check-logs.js:4`) | CONSISTENT |
| `ecs-line.js` `SERVICE_NAME` private | plants/INS/address-book/reference-data ✅; gateway ❌ | ✅ (`ecs-line.js:1`) | CONSISTENT |
| `HealthCheckFilter` restating Javadoc | plants ❌:9-12, reference-data ❌:9-12; gateway/INS/address-book ✅ none | ❌ Restates `decide()` (`HealthCheckFilter.java:9-12`) | INCONSISTENT |
| `AdminSecretFilter` restating Javadoc | plants ❌:18-21 (same text); gateway `:18-24` states the contract without naming `AdminNotificationRoutes` | ❌ Restates the filter and names another module (`AdminSecretFilter.java:18-21`) | INCONSISTENT |
| AC7 same event, same message and fields as plants | plants twin | ❌ Expiry-index message; external-call error fields | INCONSISTENT |

## Missing Changes

- `src/main/java/uk/gov/defra/trade/imports/animals/metrics/ExternalCallRecorder.java:141-142` — failure lines add flat `error.type` and `error.message` and leave the throwable unset. Plants `ExternalCallRecorder.java:77`, gateway `:132`, INS `:142`, address-book `:74` and reference-data `:53` call `setCause(cause)`. CDP drops the flat keys (`logging.md`: dotted names must be nested; the throwable writes kept `error.*`).
- `src/main/java/uk/gov/defra/trade/imports/animals/exceptions/GlobalExceptionHandler.java:77` — `log.warn("Unreadable request body", ex)` sets `HttpMessageNotReadableException` as the cause, so `error.message` can quote the body. Gateway `GlobalExceptionHandler.java:33` wraps with `ExceptionWithoutInput`; address-book `:91` uses `withExceptionClass` and does not `setCause`. Plants `:72` has the same breach.

## Unique Changes

- `LogFields.UPLOAD_ID` and `CORRELATION_ID` (`LogFields.java:22-23`) — tenant-message value names, not CDP keys. Address-book `LogFields.java:10-21` and INS `:10-20` hold only kept keys. Intentional follow-up in inc-005; still a second owner of names that live in `DocumentService`.
- `RequestTracingFilter` logs `Request received` / `Response sent` with `HTTP_RESPONSE_STATUS_CODE` (`RequestTracingFilter.java:47-54`). Plants and INS write none (inc-005 Decision 6). Address-book and gateway do write status. Expected — this backend already wrote the status-code field.
- `TRACE_ID_HEADER_PROPERTY` kept on `RequestTracingFilter` (`:25`) because the interceptor reads it (Decision 7). Expected.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/trade/imports/animals/metrics/ExternalCallRecorder.java:141-142` | Failure context is written as flat `error.type`/`error.message` key-values. Plants `ExternalCallRecorder.java:77` sets the throwable as the cause so the encoder keeps nested `error.*`. Same event (`External call completed`), different fields. | A failed external-call line carries the throwable. | `setCause(cause)` as plants `:77`; stop adding the two key-values. |
| `src/main/java/uk/gov/defra/trade/imports/animals/logging/LogFields.java:22-23` | `UPLOAD_ID` and `CORRELATION_ID` sit on a class whose Javadoc (`LogFields.java:5-7`) says every member is a field CDP keeps. They are `tenant.message` value names. Address-book `LogFields.java:10-21` holds only kept keys. | `LogFields` holds only CDP-kept key names. | Move the two strings to the classes that write those tenant-message values. |
| `src/main/java/uk/gov/defra/trade/imports/animals/filter/HealthCheckFilter.java:9-12` | Class Javadoc restates `decide()` and gives a noise rationale. Gateway `HealthCheckFilter.java:8`, INS `:9` and address-book `:9` have none. Plants `:9-12` and reference-data `:9-12` copy this restatement. | No restating comment. | Delete the class Javadoc. |
| `src/main/java/uk/gov/defra/trade/imports/animals/filter/AdminSecretFilter.java:18-21` | Class Javadoc restates the filter and names `AdminNotificationRoutes`. Plants `:18-21` is the same. Gateway `AdminSecretFilter.java:18-24` states the contract (which paths, the header, the 401, the three reasons) without naming callers. | The class Javadoc states this filter's contract only, or there is none. | Gateway `AdminSecretFilter.java:18-24`, or delete. |
| `src/main/java/uk/gov/defra/trade/imports/animals/notification/NotificationExpiryIndex.java:41` | Message `Expiry TTL index is in place`. Plants `NotificationExpiryIndex.java:36` logs `Notification expiry TTL index is in place` for the same event. Prod refusal: animals `:30` `…the TTL indexes` vs plants `:29` `…the TTL index`. | AC7: the same event has the same message. | One wording, mirrored. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `src/main/java/uk/gov/defra/trade/imports/animals/metrics/ExternalCallRecorder.java:20-21` | A failure's line also carries the ECS `error.type` and `error.message` fields. | Those keys are added as flat key-values (`:141-142`). `EcsEventEncoder` does not nest `error.` pairs when they are not `error.code`; CDP drops them. Plants `:77` keeps nested `error.*` via `setCause`. | The class Javadoc states the failure line's actual contract. | Say the failure is the line's cause, after `setCause` is used. |

*Also searched, no stale hits: `journeyEventFields`, `messageNaming`, `interpolated log messages`, `flat event.category`, `withContext`, `errorClass`, `writeLogsTo`, `createLoggerWriting`, `MDC_TRACE_ID`.*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 6 inconsistencies found
**Summary:** External-call failures write dropped flat `error.*` keys, unreadable-body logs can quote the request body, HealthCheckFilter and AdminSecretFilter Javadoc restates the code, and the expiry-index message does not match plants.
