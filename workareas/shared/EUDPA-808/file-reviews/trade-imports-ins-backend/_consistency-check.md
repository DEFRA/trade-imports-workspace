# Consistency Check: trade-imports-ins-backend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #49 | **Commit:** aab7f95

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `EcsEventEncoder` unprefixed-key Javadoc | animals ✅:30-31, plants ✅, address-book ✅, reference-data ✅; gateway ❌ | ✅ Present (`EcsEventEncoder.java:30-31`) | CONSISTENT |
| `LogFields` owns `TRACE_ID` and `event.*` keys | animals ✅:16-20, plants ✅, address-book ✅, reference-data ✅; gateway ❌ | ✅ Present (`LogFields.java:16-20`); `TraceContext.java:3` reads `LogFields.TRACE_ID` | CONSISTENT |
| `ExternalCallRecorder` `setCause` | plants ✅:77, gateway ✅:132, address-book ✅:74, reference-data ✅:53; animals ❌ | ✅ `setCause` (`ExternalCallRecorder.java:142`) | CONSISTENT |
| Unreadable-body / Jackson body without quoting input | gateway `ExceptionWithoutInput`; address-book `withExceptionClass` | ❌ No `HttpMessageNotReadableException` handler (`GlobalExceptionHandler.java:106-112` `setCause`); SQS invalid JSON keeps Jackson as cause (`NotificationSqsListener.java:67`) | INCONSISTENT |
| HTTP_PROXY parse: class in `tenant.message`, no `setCause` | animals ✅:59-63, plants ✅, address-book ✅; reference-data ❌ | ✅ (`ProxyConfig.java:61-66`) | CONSISTENT |
| `check-logs.js` JSON-only escapes | animals/plants/address-book/reference-data ✅; gateway ❌ | ✅ (`check-logs.js:4`) | CONSISTENT |
| `ecs-line.js` `SERVICE_NAME` private | animals/plants/address-book/reference-data ✅; gateway ❌ | ✅ (`ecs-line.js:1`) | CONSISTENT |
| `HealthCheckFilter` no restating Javadoc | gateway ✅, address-book ✅; animals/plants/reference-data ❌ | ✅ None (`HealthCheckFilter.java:9`) | CONSISTENT |
| `RequestTracingFilter` restating Javadoc | animals ✅ none, gateway ✅ none; plants ❌:17-20, reference-data ❌:17-20, address-book ❌:21-23 | ❌ Restates `doFilter` (`RequestTracingFilter.java:17-20`) | INCONSISTENT |
| `AdminSecretFilter` | animals/plants/gateway | ❌ Not found | Expected — no admin-secret filter |
| AC7 animals/plants same event | animals vs plants | N/A | Expected — not a journey twin |

## Missing Changes

- `src/main/java/uk/gov/defra/trade/imports/ins/backend/exceptions/GlobalExceptionHandler.java:106-112` — no `HttpMessageNotReadableException` handler, so an unreadable body is logged as `Unexpected error` with the parser as cause. Gateway `GlobalExceptionHandler.java:33` wraps with `ExceptionWithoutInput`; address-book `:91` uses `withExceptionClass`. This backend already has `LogFields.withExceptionClass` (`LogFields.java:47`) and does not use it here.
- `src/main/java/uk/gov/defra/trade/imports/ins/backend/notification/NotificationSqsListener.java:67` — `SqsNonRetryableException("Message body is not valid JSON", e)` keeps the Jackson exception as cause, so the discard line's `error.message` can quote the body. Gateway `NotificationSqsListener.java:115` uses `ExceptionWithoutInput.standingInFor(e)`.

## Unique Changes

- `LogFields.withExceptionClass` (`LogFields.java:47-54`) — shared with address-book. Used in `AddressLookupMapper.java:50` and `FederatedTokenConfig.java:127`, not for unreadable body or SQS JSON.
- SQS listener refusals use fixed messages (`NotificationSqsListener.java:56-74`: missing group id, empty body, invalid JSON, unrecognised eventType). Matches gateway wording for those cases (inc-005 Decision 8). Intentional.
- No `HTTP_RESPONSE_STATUS_CODE` on `LogFields` (Decision 6). Expected — this backend writes none.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/trade/imports/ins/backend/filter/RequestTracingFilter.java:17-20` | Class Javadoc restates `doFilter` (MDC put of trace id, method and path, then clear). Plants `RequestTracingFilter.java:17-20` and reference-data `:17-20` are the same restatement. Animals `RequestTracingFilter.java:20` and gateway `:21` have none. | No restating comment. | Delete the class Javadoc. |
| `src/main/java/uk/gov/defra/trade/imports/ins/backend/notification/NotificationSqsListener.java:67` | Invalid JSON is thrown with the Jackson exception as cause. Gateway `NotificationSqsListener.java:115` stands in with `ExceptionWithoutInput`. This backend's `LogFields.withExceptionClass` (`:47`) already exists for the same rule. | A body that is not JSON cannot reach `error.message` or `error.stack_trace`. | `ExceptionWithoutInput.standingInFor` as the gateway listener, or name the class with `withExceptionClass` and do not set the Jackson cause. |
| `src/main/java/uk/gov/defra/trade/imports/ins/backend/exceptions/GlobalExceptionHandler.java:112` | Catch-all `setCause(ex)` for `RuntimeException`, which includes `HttpMessageNotReadableException`. Gateway `:33` and address-book `:91` strip parser input. | An unreadable-body line cannot put the request body in `error.message`. | A dedicated handler that wraps with `ExceptionWithoutInput` or `withExceptionClass`. |

## Statements Made Untrue

*None identified (searched: `journeyEventFields`, `messageNaming`, `interpolated log messages`, `flat event.category`, `withContext`, `errorClass`, `writeLogsTo`, `createLoggerWriting`, `MDC_TRACE_ID`).*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 3 inconsistencies found
**Summary:** Invalid JSON and an unreadable body still set the parser as the log cause, so the payload can reach `error.message`; RequestTracingFilter Javadoc restates `doFilter`.
