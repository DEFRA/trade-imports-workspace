# Consistency Check: trade-imports-dynamics-gateway

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #48 | **Commit:** f40e7ee

Compared against the Java peers (address-book, animals-backend, ins-backend, plants-backend, reference-data) file by file, with package names normalised, using the pinned clones under `workareas/reviews/EUDPA-808/repos/`. The Node peers share only the ECS field vocabulary (`event.reference`, `tenant.message`, `trace.id`), which the gateway uses the same way.

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `logging/EcsEventEncoder`, `EventWithoutNestedContext`, `ExceptionWithoutInput`, `NamedValuesText` | all 5 Java peers ✅ (byte-identical after package rename) | ✅ identical | CONSISTENT |
| `logging/LogFields` keys and `withReference` | all 5 Java peers ✅ | ✅ (adds `HTTP_RESPONSE_STATUS_CODE`, as address-book, animals-backend and reference-data do) | CONSISTENT |
| `logback-common.xml`, `logback-console-appender.xml`, `logback-spring.xml`, test `logback-*.xml` | all 5 Java peers ✅ | ✅ identical apart from package and service name; no `org.mongodb.driver` logger | CONSISTENT (no MongoDB in the gateway) |
| `.github/scripts` log check (`check-log-directory.js`, `run-check.js`, `package.json`, `ecs-line.js`) and the `sonarcloud.yml` step | all 5 Java peers ✅ | ✅ identical apart from service name | CONSISTENT |
| `.github/scripts/src/check-logs.js` problem label | all 5 Java peers: `messageOf(text)` returns `JSON.parse(text).message` | `labelOf(text)` falls back to the raw line when `message` is not a string, with a test "Should quote the raw line, not undefined, for a JSON line with no message" (`check-logs.test.js:94`) | INCONSISTENT |
| `ExternalCallRecorder` fixed message `External call completed` | ins-backend ✅, plants-backend ✅, others ✅ | ✅ (`ExternalCallRecorder.java:135`) | CONSISTENT |
| `integration/EcsLoggingIT` (nested request fields, health line filtered, no trace without header) | all 5 Java peers ✅ | ❌ no `EcsLoggingIT`; nested request fields are proven in `EventsSendControllerIT.java:83-104`, health filtering in `HealthCheckFilterTest`, absent trace id in `RequestTracingFilterTest.java:51` | CONSISTENT (equivalent coverage) |
| Request/response debug lines in `RequestTracingFilter` (`Request received`, `Response sent`) | animals-backend ✅, address-book ✅ (status only); ins-backend, plants-backend, reference-data rely on Spring web DEBUG | ✅ logs both | CONSISTENT with animals-backend (peers are split among themselves, not a gateway finding) |
| SQS consumer puts a `trace.id` on its lines from the message's `correlationId` attribute | ins-backend ✅ (`NotificationSqsListener.java:40-45`, `NotificationErrorHandler` via `TraceContext.runWithTraceId`); animals-backend publishes the attribute (`OutboxPublishService.java:26,122`) | ❌ `NotificationSqsListener` and `NotificationErrorHandler` set no trace id; `docs/observability.md:58` says SQS messages carry none | SUSPICIOUS |
| `notification/NotificationLogFields`, `NotificationReference` | ins-backend ✅ (identical) | ✅ | CONSISTENT |

## Missing Changes

- **Trace id on queue-message lines.** ins-backend's twin SQS consumer runs every receive, retry and discard line inside `TraceContext.runWithTraceId(traceIdOf(correlationId, messageId), ...)`, and its PR updates `docs/architecture.md` to say "A queue message's `trace.id` is its `correlationId` message attribute, which the animals backend sets to the `trace.id` of the request that raised the event, so one search finds both services' lines." The gateway consumes the same outbox events but reads no `correlationId` header in `NotificationSqsListener.java:88-94` or `NotificationErrorHandler.java:33-47`, so its lines cannot be joined to the request that raised them by `trace.id`. The gap pre-dates this PR, but this PR documents it as a fact (see Statements Made Untrue). Check whether the gateway's source queue receives the `correlationId` attribute, and if so give the gateway the same trace context ins-backend has.
- **`check-logs.js` fix in the peers.** The gateway's `labelOf` fixes a real bug: for a JSON line with no `message`, the peers' `messageOf` returns `undefined` and the problem reads `"undefined"`. The same file is copied verbatim into all six Java repos, so either all six take the fix and its test, or none does. Today five copies lack it (`.github/scripts/src/check-logs.js:26-31` in each peer).

## Unique Changes

- `metrics/SqsCallRecorder` (gateway) does the job of `AwsCallRecorder.forSqs` (animals-backend, ins-backend) under another name, and on a failure with no start time records `Duration.ZERO` (`SqsCallRecorder.java:68-70`) where the peers call `recordUntimedFailure`. The class is not in this PR's diff, so it is noted, not counted.
- `ExternalCallRecorder.measure(...)` and the `LastCallOutcomes` collaborator exist only in the gateway; they predate this PR and serve the Service Bus send path. Intentional.
- `docs/observability.md` gains a logging section; peers document the same in `docs/architecture.md` (ins-backend, plants-backend), `docs/design-notes.md` (animals-backend), `doc/observability.md` (reference-data) and `README.md` (address-book). Intentional.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/main/java/uk/gov/defra/cdp/dynamicsgateway/notification/NotificationErrorHandler.java` (`withNotification(..., "sqsMessageId", sqsMessageIdOf(message))`, retry and discard lines) | One concept, two names. The gateway logs the Spring message id as `sqsMessageId`; the twin consumer in ins-backend logs the same value (`headers.getId()`) as `messageId` (`ins-backend NotificationErrorHandler.java: NamedValuesText.of("messageId", messageId)`), and the gateway's own `NotificationLogFieldsTest` uses `"messageId"`. A search of `tenant.message` for one name misses the other service's lines. | One name for the SQS message id across the gateway and ins-backend. | Pick one (`sqsMessageId` reads clearer beside `asbMessageId`), use it in both consumers and in `NotificationLogFieldsTest`, and update `docs/observability.md:49` and ins-backend's `docs/architecture.md` to match. |
| `src/test/java/uk/gov/defra/cdp/dynamicsgateway/logging/EcsEventEncoderTest.java:47-50` | This PR replaced the gateway's own example (`azure-service-bus/send-message`) with the peers' `mongodb/find` and the message `External call mongodb/find success in 2 ms`. The gateway has no MongoDB, and the message is the old variable form that `ExternalCallRecorder` no longer writes (it writes `External call completed`). | The fixture names a dependency the gateway calls and the message it writes. | Use `azure-service-bus/send-message` with `.log("External call completed")`; the same stale message sits in every peer's copy, so fix all six together. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `README.md:93` | "Each message is assigned a UUID `messageId` which is logged on success for correlation." | The success line logs it in `tenant.message` as `asbMessageId` (`QueueMessageSender.java:73-74`, `ASB_MESSAGE_ID_FIELD`). | States the new key. | "…a UUID message id, logged on success as `asbMessageId` in `tenant.message`." |
| `docs/observability.md:58` | "A notification that arrives over SQS carries no trace id: the backend publishes it from its outbox, outside any request." | animals-backend publishes each outbox event with a `correlationId` message attribute holding the raising request's trace id (`OutboxPublishService.java:26,117-122`), and ins-backend's PR documents and uses it as `trace.id`. | States what the message carries. | If the gateway's queue gets the attribute: read it as ins-backend does and say so. If not: say the gateway's queue does not receive it, and why. |

Searched for: `messageId=`, `aggregateId=`, `Rejected request —`, `Response status`, `External call .* in .* ms`, `Listed .* DLQ`, `MDC_TRACE_ID`, `"trace.id"`, `co.elastic.logging`, `flat`, `sqsMessageId`, `messageId`, `correlationId`, `trace id` in `README.md`, `docs/*.md`, `AGENTS.md`, `src/main` comments and Javadoc, and `src/test` titles and fixtures.

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 6 inconsistencies found
**Summary:** The gateway's shared ECS logging code and config match its Java peers exactly, but its log-check script has drifted from the five peer copies, its SQS consumer names the message id and handles trace ids differently from its ins-backend twin (and its docs now state the gap as fact), and the README and the encoder test fixture still describe the old log key and message.
