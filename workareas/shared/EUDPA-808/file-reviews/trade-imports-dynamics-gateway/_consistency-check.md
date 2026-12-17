# Consistency Check: trade-imports-dynamics-gateway

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #48 | **Commit:** 6de952f

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `EcsEventEncoder` unprefixed-key Javadoc | animals ✅:30-31, plants ✅:30-31, INS ✅:30-31, address-book ✅:30-31, reference-data ✅:30-31 | ❌ Paragraph missing (`EcsEventEncoder.java:12-32`); body still warns at `:82` | INCONSISTENT |
| `LogFields` owns `TRACE_ID` and `event.*` keys | animals ✅:16-20, plants ✅:15-19, INS ✅:16-20, address-book ✅:16-20, reference-data ✅:11-15 | ❌ Absent from `LogFields.java:7-14`; `TraceContext.MDC_TRACE_ID` (`TraceContext.java:5`) is a second owner; `ExternalCallRecorder.java:127-130` writes literals | INCONSISTENT |
| `ExternalCallRecorder` `setCause` | plants ✅:77, INS ✅:142, address-book ✅:74, reference-data ✅:53; animals ❌ | ✅ `setCause` (`ExternalCallRecorder.java:132`) | CONSISTENT |
| Unreadable-body / JSON / URI.create without quoting input | address-book `withExceptionClass`; animals/plants/INS/reference-data `setCause` of the original | ✅ `ExceptionWithoutInput` (`GlobalExceptionHandler.java:33`, `ProxyConfig.java:58`, `NotificationSqsListener.java:115`) | CONSISTENT |
| `check-logs.js` JSON-only escapes | animals/plants/INS/address-book/reference-data ✅ `:4` | ❌ Any escape (`check-logs.js:4`); `match()` with no `?? []` (`:7`) | INCONSISTENT |
| `ecs-line.js` `SERVICE_NAME` private | animals/plants/INS/address-book/reference-data ✅ `const` | ❌ `export const SERVICE_NAME` (`ecs-line.js:1`) | INCONSISTENT |
| `HealthCheckFilter` no restating Javadoc | INS ✅, address-book ✅; animals/plants/reference-data ❌ | ✅ None (`HealthCheckFilter.java:8`) | CONSISTENT |
| `AdminSecretFilter` Javadoc | animals/plants restating + naming `AdminNotificationRoutes` | ✅ Contract Javadoc without naming callers (`AdminSecretFilter.java:18-24`) | CONSISTENT (exemplar) |
| AC7 animals/plants same event | animals vs plants | N/A | Expected — not a journey twin |

## Missing Changes

- `src/main/java/uk/gov/defra/cdp/dynamicsgateway/logging/EcsEventEncoder.java:12-32` — class Javadoc omits the unprefixed-key contract. The encode path still drops an unprefixed pair and warns (`:82` `addFieldNotWrittenWarning`). Animals `EcsEventEncoder.java:30-31`: "A key-value pair whose key has none of the nested prefixes and is not an `error.` key is not written, and the encoder reports a warning naming the key to its status manager."
- `src/main/java/uk/gov/defra/cdp/dynamicsgateway/logging/LogFields.java:7-14` — no `TRACE_ID`, `EVENT_CATEGORY`, `EVENT_ACTION`, `EVENT_OUTCOME`, `EVENT_DURATION`. Animals `LogFields.java:16-20` owns those keys. `RequestTracingFilter.java:64` and `TraceContext.java:5` still own `trace.id`; `ExternalCallRecorder.java:127-130` writes the four `event.*` keys as literals.
- `.github/scripts/src/check-logs.js:4` — `JSON_TOKENS` is `/"(?:[^"\\]|\\.)*"|[{}[\]:]/g`, which accepts any backslash escape. Animals `check-logs.js:4` limits escapes to JSON (`\\["\\/bfnrt]` and `\\u[0-9a-fA-F]{4}`) and uses `match() ?? []` (`:7`). A `\\x` key reaches `JSON.parse` and throws, so the CI check crashes instead of reporting the line.
- `.github/scripts/test/support/ecs-line.js:1` — `SERVICE_NAME` is exported. Animals `ecs-line.js:1` keeps it module-private; only this module reads it.

## Unique Changes

- `ExceptionWithoutInput` (`logging/ExceptionWithoutInput.java:8-27`) — used for unreadable body, proxy parse, SQS JSON, envelope and PIMS mapping. Intentional: the stand-in names the original class and keeps the stack, with none of the original message. Address-book reaches the same rule with `withExceptionClass` (no cause). Inc-005 listed this repo's encoder Javadoc, key owners, token pattern and service-name export as open follow-ups, not this stand-in.
- `RequestTracingFilter` logs `Request received` / `Response sent` (`RequestTracingFilter.java:46-53`), like animals and address-book. Expected — this backend already wrote the status-code field.
- `AdminSecretFilter.java:18-24` states the contract (guarded path, header, 401, three reasons) without naming another module. Animals/plants restating Javadoc should follow this, not the other way around.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/cdp/dynamicsgateway/logging/TraceContext.java:5` | `MDC_TRACE_ID = "trace.id"` is a second owner of the trace-id key. Readers: `RequestTracingFilter.java:3,64`, `TraceIdPropagationInterceptor.java:25`, `GlobalExceptionHandler.java:149`, `EcsEventEncoderTest.java:4`. Animals `LogFields.java:16` is the one owner; INS `TraceContext.java:3` reads `LogFields.TRACE_ID`. | One owner holds each logging key this backend writes more than once. | Add `TRACE_ID` to `LogFields`; every reader uses it; drop `TraceContext.MDC_TRACE_ID`. |
| `src/main/java/uk/gov/defra/cdp/dynamicsgateway/metrics/ExternalCallRecorder.java:127-130` | `event.category`, `event.action`, `event.outcome` and `event.duration` are string literals. Plants `ExternalCallRecorder.java:72-75` and animals `:137-139` read `LogFields.EVENT_*`. | The recorder reads the four external-call keys from `LogFields`. | Add the constants to this `LogFields` and use them as plants `:72-75`. |
| `src/test/java/uk/gov/defra/cdp/dynamicsgateway/interceptor/TraceIdPropagationInterceptorTest.java:27` | A third copy: local `MDC_TRACE_ID = "trace.id"`. | Tests read the key from the one owner. | `LogFields.TRACE_ID`, as animals interceptor tests do after the move. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `src/main/java/uk/gov/defra/cdp/dynamicsgateway/logging/EcsEventEncoder.java:12-32` | Documents nested prefixes, flat `error.*`, and collision warnings. Omits unprefixed keys. | An unprefixed key-value pair is not written and the status manager is warned (`:82`). Animals `EcsEventEncoder.java:30-31` states that contract. | The class Javadoc states every public behaviour. | Add the animals `:30-31` paragraph. |

*Also searched, no stale hits: `journeyEventFields`, `messageNaming`, `interpolated log messages`, `flat event.category`, `withContext`, `errorClass`, `writeLogsTo`, `createLoggerWriting`. `docs/observability.md:18` states nested `event.category`, which is still true.*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 5 inconsistencies found
**Summary:** The encoder still warns on unprefixed keys but its Javadoc omits that contract; `trace.id` and the external-call `event.*` keys are not owned by `LogFields`; the log check still allows any JSON escape; and `SERVICE_NAME` is exported from the scripts support module.
