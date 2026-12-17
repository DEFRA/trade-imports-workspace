# Consistency Check: trade-imports-address-book

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #42 | **Commit:** b70cb7c

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `EcsEventEncoder` unprefixed-key Javadoc | animals ✅:30-31, plants ✅:30-31, INS ✅:30-31, reference-data ✅:30-31; gateway ❌ (omits the paragraph) | ✅ Present (`EcsEventEncoder.java:30-31`) | CONSISTENT |
| `LogFields` owns `TRACE_ID` and `event.*` external-call keys | animals ✅:16-20, plants ✅:15-19, INS ✅:16-20, reference-data ✅:11-15; gateway ❌ (`TraceContext.MDC_TRACE_ID` + literals) | ✅ Present (`LogFields.java:16-20`) | CONSISTENT |
| `ExternalCallRecorder` `setCause` | plants ✅:77, gateway ✅:132, INS ✅:142, reference-data ✅:53; animals ❌ flat `error.type`/`error.message` | ✅ `setCause` (`ExternalCallRecorder.java:74`) | CONSISTENT |
| Unreadable-body / URI.create without quoting input | gateway `ExceptionWithoutInput`; animals/plants/INS/reference-data `setCause` of the parser or `URI.create` exception | ✅ `withExceptionClass`, no `setCause` (`GlobalExceptionHandler.java:91`; `LogFields.java:48`) | CONSISTENT |
| `check-logs.js` JSON_TOKENS JSON-only escapes | animals/plants/INS/reference-data ✅; gateway ❌ any escape | ✅ (`check-logs.js:4`, `?? []` at `:7`) | CONSISTENT |
| `ecs-line.js` `SERVICE_NAME` module-private | animals/plants/INS/reference-data ✅; gateway ❌ exported | ✅ (`ecs-line.js:1` `const`, not `export`) | CONSISTENT |
| `HealthCheckFilter` no restating Javadoc | gateway ✅, INS ✅; animals/plants/reference-data ❌ restating class Javadoc | ✅ None (`HealthCheckFilter.java:9`) | CONSISTENT |
| `AdminSecretFilter` | animals/plants/gateway have the filter | ❌ Not found | Expected — no privileged admin-secret routes |
| AC7 animals/plants same event | animals vs plants | N/A | Expected — not a journey twin |

## Missing Changes

*None identified.* This service has the encoder paragraph, `LogFields` key ownership, `setCause` on external-call failure, JSON-only token pattern, and private `SERVICE_NAME`. It strips parser input with `withExceptionClass` rather than `ExceptionWithoutInput`; both keep the body out of `error.message`.

## Unique Changes

- `LogFields.withExceptionClass` (`LogFields.java:48-54`) — also on INS `LogFields.java:47`. Intentional: names the class under `tenant.message` and leaves the parser message out. Gateway uses `ExceptionWithoutInput` as the cause instead (`ExceptionWithoutInput.java:22`). Two helpers, one rule (no input in `error.*`).
- `RequestTracingFilter` class Javadoc (`RequestTracingFilter.java:21-23`) restates MDC population. Animals (`RequestTracingFilter.java:20`) and gateway (`RequestTracingFilter.java:21`) have none.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/trade/imports/addressbook/filter/RequestTracingFilter.java:21-23` | Class Javadoc restates `doFilter` (MDC tracing metadata). Animals `RequestTracingFilter.java:20` and gateway `RequestTracingFilter.java:21` have no class Javadoc. Plants `RequestTracingFilter.java:17-20`, INS `:17-20` and reference-data `:17-20` restate the same way. | A comment describes only the lines below it, or there is no comment. | Delete the class Javadoc, as animals `RequestTracingFilter.java:20`. |
| `src/main/java/uk/gov/defra/trade/imports/addressbook/logging/LogFields.java:48` | `withExceptionClass` and gateway `ExceptionWithoutInput.java:22` are two helpers for one rule: a parser or `URI.create` message must not reach `error.message`. Address-book `GlobalExceptionHandler.java:91` uses the helper; gateway `GlobalExceptionHandler.java:33` uses the stand-in. | One helper, mirrored in each twin that logs an input-quoting exception. | Keep `withExceptionClass` here; animals/plants/INS/reference-data call it (or `ExceptionWithoutInput`) instead of `setCause` of the parser. |

## Statements Made Untrue

*None identified (searched: `journeyEventFields`, `messageNaming`, `interpolated log messages`, `flat event.category`, `withContext`, `errorClass`, `writeLogsTo`, `createLoggerWriting`, `MDC_TRACE_ID`). `docs/review/EUDPA-58-review.md:90` quotes old `MDC_TRACE_ID` as a dated review finding marked Auto-Resolved, not current guidance.*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 2 inconsistencies found
**Summary:** Logging helpers and the CI check match the Java twins; the RequestTracingFilter Javadoc restates `doFilter`, and `withExceptionClass` is a second helper beside the gateway's `ExceptionWithoutInput` for the same no-input rule.
