# Consistency Check: trade-imports-plants-backend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #34 | **Commit:** 194a704

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `EcsEventEncoder` unprefixed-key Javadoc | animals ✅:30-31, INS ✅, address-book ✅, reference-data ✅; gateway ❌ | ✅ Present (`EcsEventEncoder.java:30-31`) | CONSISTENT |
| `LogFields` owns `TRACE_ID` and `event.*` keys | animals ✅:16-20, INS ✅, address-book ✅, reference-data ✅; gateway ❌ | ✅ Present (`LogFields.java:15-19`); no status-code key (Decision 6) | CONSISTENT |
| `ExternalCallRecorder` `setCause` | gateway ✅, INS ✅, address-book ✅, reference-data ✅; animals ❌ flat keys | ✅ `setCause` (`ExternalCallRecorder.java:77`) | CONSISTENT |
| Unreadable-body without quoting input | gateway `ExceptionWithoutInput` `:33`; address-book `withExceptionClass` `:91` | ❌ `log.warn(..., ex)` (`GlobalExceptionHandler.java:72`) | INCONSISTENT |
| HTTP_PROXY parse: class in `tenant.message`, no `setCause` | animals ✅:59-63, INS ✅, address-book ✅; reference-data ❌ | ✅ (`ProxyConfig.java:59-63`) | CONSISTENT |
| `check-logs.js` JSON-only escapes | animals/INS/address-book/reference-data ✅; gateway ❌ | ✅ (`check-logs.js:4`) | CONSISTENT |
| `ecs-line.js` `SERVICE_NAME` private | animals/INS/address-book/reference-data ✅; gateway ❌ | ✅ (`ecs-line.js:1`) | CONSISTENT |
| `HealthCheckFilter` restating Javadoc | animals ❌:9-12, reference-data ❌:9-12; gateway/INS/address-book ✅ none | ❌ Restates `decide()` (`HealthCheckFilter.java:9-12`) | INCONSISTENT |
| `AdminSecretFilter` restating Javadoc | animals ❌:18-21 (same text); gateway `:18-24` contract without naming callers | ❌ Restates the filter and names `AdminNotificationRoutes` (`AdminSecretFilter.java:18-21`) | INCONSISTENT |
| `RequestTracingFilter` restating Javadoc | INS ❌:17-20, reference-data ❌:17-20; animals ✅ none, gateway ✅ none | ❌ Restates `doFilter` (`RequestTracingFilter.java:17-20`) | INCONSISTENT |
| AC7 same event, same message and fields as animals | animals twin | ❌ Expiry-index message differs; external-call error fields match this repo (animals is the odd one) | INCONSISTENT |

## Missing Changes

- `src/main/java/uk/gov/defra/trade/imports/plants/exceptions/GlobalExceptionHandler.java:72` — `log.warn("Unreadable request body", ex)` sets `HttpMessageNotReadableException` as the cause, so `error.message` can quote the body. Gateway `GlobalExceptionHandler.java:33` wraps with `ExceptionWithoutInput`; address-book `:91` uses `withExceptionClass`. Animals `:77` has the same breach.
- No `withExceptionClass` on `LogFields` (address-book `:48`, INS `:47`). Expected only if this handler keeps `setCause`; once the body must not reach `error.*`, this backend needs one of those two helpers.

## Unique Changes

- `Trader notification access denied` (`NotificationService.java:412`) — animals has no equivalent line. Plants-only access check when the reference exists for another organisation. Expected unique, not an AC7 twin event.
- No `HTTP_RESPONSE_STATUS_CODE` and no `Request received` / `Response sent` lines (`RequestTracingFilter.java:40-45`). Animals and gateway log those. Decision 6: plants writes none, so it gets no status-code key. Expected.
- `withTenantMessage` Javadoc (`LogFields.java:28`) omits "unless the text is null" while the body (`:31`) still skips null. Animals `LogFields.java:32-34` and address-book `:30-32` state that contract. Code matches the twins; the comment does not.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/trade/imports/plants/filter/HealthCheckFilter.java:9-12` | Class Javadoc restates `decide()` and gives a noise rationale. Gateway `HealthCheckFilter.java:8`, INS `:9` and address-book `:9` have none. Animals `:9-12` is the same restatement. | No restating comment. | Delete the class Javadoc. |
| `src/main/java/uk/gov/defra/trade/imports/plants/filter/AdminSecretFilter.java:18-21` | Class Javadoc restates the filter and names `AdminNotificationRoutes`. Animals `:18-21` is the same. Gateway `AdminSecretFilter.java:18-24` states the contract without naming callers. | The class Javadoc states this filter's contract only, or there is none. | Gateway `AdminSecretFilter.java:18-24`, or delete. |
| `src/main/java/uk/gov/defra/trade/imports/plants/filter/RequestTracingFilter.java:17-20` | Class Javadoc restates `doFilter`. INS `:17-20` and reference-data `:17-20` copy it. Animals `RequestTracingFilter.java:20` and gateway `:21` have none. | No restating comment. | Delete the class Javadoc. |
| `src/main/java/uk/gov/defra/trade/imports/plants/notification/NotificationExpiryIndex.java:36` | Message `Notification expiry TTL index is in place`. Animals `NotificationExpiryIndex.java:41` logs `Expiry TTL index is in place` for the same event. Prod refusal: plants `:29` `…the TTL index` vs animals `:30` `…the TTL indexes`. | AC7: the same event has the same message. | One wording, mirrored. |
| `src/main/java/uk/gov/defra/trade/imports/plants/logging/LogFields.java:28` | `withTenantMessage` Javadoc does not say it omits a null value. The body at `:31` does. Animals `LogFields.java:32-34` states "unless the text is null". | The helper's Javadoc states the null-omit the method implements. | The animals `withTenantMessage` paragraph. |

## Statements Made Untrue

*None identified (searched: `journeyEventFields`, `messageNaming`, `interpolated log messages`, `flat event.category`, `withContext`, `errorClass`, `writeLogsTo`, `createLoggerWriting`, `MDC_TRACE_ID`). `LogFields.java:28` is incomplete, not a statement of the old three-argument helper.*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 5 inconsistencies found
**Summary:** Unreadable-body logs can quote the request body; HealthCheckFilter, AdminSecretFilter and RequestTracingFilter Javadoc restate the code; and the expiry-index message does not match animals.
