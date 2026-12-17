# Consistency Check: trade-imports-reference-data

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #57 | **Commit:** b9b3604

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `EcsEventEncoder` unprefixed-key Javadoc | animals ✅:30-31, plants ✅, INS ✅, address-book ✅; gateway ❌ | ✅ Present (`EcsEventEncoder.java:30-31`) | CONSISTENT |
| `LogFields` owns `TRACE_ID` and `event.*` keys | animals ✅:16-20, plants ✅, INS ✅, address-book ✅; gateway ❌ | ✅ Present (`LogFields.java:11-15`) | CONSISTENT |
| `ExternalCallRecorder` `setCause` | plants ✅:77, gateway ✅:132, INS ✅:142, address-book ✅:74; animals ❌ | ✅ `setCause` (`ExternalCallRecorder.java:53`) | CONSISTENT |
| Unreadable-body without quoting input | gateway `ExceptionWithoutInput` `:33`; address-book `withExceptionClass` `:91` | ❌ `log.warn("Bad request", ex)` for `HttpMessageNotReadableException` (`GlobalExceptionHandler.java:50-54`) | INCONSISTENT |
| HTTP_PROXY parse: class in `tenant.message`, no `setCause` | animals ✅:59-63, plants ✅, INS ✅, address-book ✅; gateway stand-in | ❌ `setCause(e)` of `URI.create` (`ProxyConfig.java:58`) | INCONSISTENT |
| `check-logs.js` JSON-only escapes | animals/plants/INS/address-book ✅; gateway ❌ | ✅ (`check-logs.js:4`) | CONSISTENT |
| `ecs-line.js` `SERVICE_NAME` private | animals/plants/INS/address-book ✅; gateway ❌ | ✅ (`ecs-line.js:1`) | CONSISTENT |
| `HealthCheckFilter` restating Javadoc | animals ❌:9-12, plants ❌:9-12; gateway/INS/address-book ✅ none | ❌ Restates `decide()` (`HealthCheckFilter.java:9-12`) | INCONSISTENT |
| `RequestTracingFilter` restating Javadoc | plants ❌:17-20, INS ❌:17-20; animals ✅ none, gateway ✅ none | ❌ Restates `doFilter` (`RequestTracingFilter.java:17-20`) | INCONSISTENT |
| `AdminSecretFilter` | animals/plants/gateway | ❌ Not found | Expected — no admin-secret filter |
| AC7 animals/plants same event | animals vs plants | N/A | Expected — not a journey twin |

## Missing Changes

- `src/main/java/uk/gov/defra/trade/imports/configuration/ProxyConfig.java:53-59` — parse failure sets the `IllegalArgumentException` from `URI.create` as the line's cause (`:58`) and does not name the class under `exception`. `URI.create` puts the raw proxy URL in that message, so credentials in a malformed `HTTP_PROXY` reach `error.message`. Animals `ProxyConfig.java:59-63`, plants `:59-63`, INS `:61-66` and address-book `:73-78` put `exception` as the class name in `tenant.message` and do not `setCause`. Gateway `:55-58` uses `ExceptionWithoutInput.standingInFor(e)`.
- `src/main/java/uk/gov/defra/trade/imports/exceptions/GlobalExceptionHandler.java:50-54` — the shared bad-request handler logs `HttpMessageNotReadableException` as the cause. Gateway `:33` wraps with `ExceptionWithoutInput`; address-book `:91` uses `withExceptionClass`.

This `LogFields` has no `withReference` / `withTenantMessage` / `withExceptionClass` (`LogFields.java:5-19`). Proxy and exception lines call `addKeyValue(LogFields.TENANT_MESSAGE, …)` directly. Expected for a service that writes no `event.reference`; the missing piece is not setting `URI.create` as the cause.

## Unique Changes

- `HTTP_RESPONSE_STATUS_CODE` on `LogFields` (`:16`) written by `ExternalCallRecorder`, not by `RequestTracingFilter`. Animals and address-book write it on the tracing filter. Intentional — this backend already wrote the status on the external-call line (Decision 6).

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/trade/imports/configuration/ProxyConfig.java:58` | Parse failure is `setCause` of `URI.create`'s `IllegalArgumentException`. Animals `ProxyConfig.java:59-63` names the class under `exception` in `tenant.message` with no cause. Gateway `ProxyConfig.java:58` logs `ExceptionWithoutInput`. | A malformed `HTTP_PROXY` that holds credentials cannot reach `error.message` or `error.stack_trace`. | Drop `setCause` and name the class under `exception` as animals `:59-63`. |
| `src/main/java/uk/gov/defra/trade/imports/exceptions/GlobalExceptionHandler.java:54` | Bad-request handler logs the parser as cause. Gateway `:33` and address-book `:91` strip input. | An unreadable-body line cannot put the request body in `error.message`. | A dedicated handler that wraps with `ExceptionWithoutInput` or `withExceptionClass` and does not `setCause`. |
| `src/main/java/uk/gov/defra/trade/imports/filter/HealthCheckFilter.java:9-12` | Class Javadoc restates `decide()`. Gateway `HealthCheckFilter.java:8`, INS `:9` and address-book `:9` have none. Animals `:9-12` and plants `:9-12` copy this restatement. | No restating comment. | Delete the class Javadoc. |
| `src/main/java/uk/gov/defra/trade/imports/filter/RequestTracingFilter.java:17-20` | Class Javadoc restates `doFilter`. Plants `:17-20` and INS `:17-20` are the same. Animals `RequestTracingFilter.java:20` and gateway `:21` have none. | No restating comment. | Delete the class Javadoc. |

## Statements Made Untrue

*None identified (searched: `journeyEventFields`, `messageNaming`, `interpolated log messages`, `flat event.category`, `withContext`, `errorClass`, `writeLogsTo`, `createLoggerWriting`, `MDC_TRACE_ID`).*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 4 inconsistencies found
**Summary:** Proxy parse failure sets `URI.create` as the log cause so credentials can reach `error.message`; unreadable-body logs can quote the request body; HealthCheckFilter and RequestTracingFilter Javadoc restate the code.
