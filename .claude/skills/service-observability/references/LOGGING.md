Log one searchable line per call to an external dependency, and follow
a request across services. Parent-loaded: path and Bash rules come from
`SKILL.md`.

## Why a log line as well as a metric

Metrics go to CloudWatch. They cannot be searched by request. The log
line goes to OpenSearch with the caller's `trace.id`, so one slow
request can be traced to the dependency call that made it slow.

## The line

Write it where the call is recorded, in `ExternalCallRecorder`, so every
measured call has one. It does not depend on `aws.emf.enabled`.

```
External call succeeded
External call failed
External call completed
```

The message is fixed text. A Java service logs `External call succeeded` for a
successful call and `External call failed` for a failed one. A Node service
logs `External call completed` for both. The call's dependency, operation and outcome
are in `event.action` and `event.outcome`, its duration in `event.duration`,
and a Node line's interface id, such as `SYN-12` on a Defra ID call, in
`tenant.message` as `interfaceId SYN-12` (`NODE.md` → "Dependency layer").

This table lists the external-call line's fields, for both languages:

| Field                       | Value                                                                                      | Written by                        | Example                             |
| --------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------- | ----------------------------------- |
| `event.category`            | Always `external-call`                                                                     | Every service                     | `external-call`                     |
| `event.action`              | `<dependency>/<operation>`                                                                 | Every service                     | `mdm/get-countries`                 |
| `event.outcome`             | `success` or `failure`                                                                     | Every service                     | `success`                           |
| `event.duration`            | Nanoseconds                                                                                | Every service                     | `2882625`                           |
| `http.response.status_code` | The HTTP status the dependency answered with, when it answered                             | Node, on every answered HTTP call | `503`                               |
| `error.type`                | A failure with a cause only: the cause's class name (Java) or its `name` (Node)            | Every service                     | `com.mongodb.MongoCommandException` |
| `error.message`             | A failure with a cause only: the cause's message                                           | Every service                     | —                                   |
| `error.code`                | A failure only: the error's own code, else its cause's `cause.code`; never the HTTP status | Node                              | `ECONNREFUSED`                      |
| `error.stack_trace`         | A failure with a cause only: the cause's stack trace, with its causes                      | Node                              | —                                   |
| `trace.id`                  | Set by the request filter or the logger's mixin, not by this code                          | Every service                     | —                                   |

Only use fields on CDP's allowed ECS list (the CDP logging how-to). A
field that is not on the list is dropped.

Never put a token, a subscription key, a request body or a full URL
with query parameters in the line.

The reference implementation is `ExternalCallRecorder.logCall` in
`trade-imports-address-book` (the line and fields are the ones first
proven on reference-data, below). For a Node service it is
`external-call-metrics.js` in `trade-imports-animals-frontend`
(`NODE.md` → "The log line").

### Every other line

Every other line a deployed service writes, such as a refusal
(`Backend refused request`), a retry warning or a page's own redirect or
fallback, puts each value in the field
[`docs/best-practices/logging.md`](../../../../docs/best-practices/logging.md)
maps. That guide is the one list of which field holds which context.

The Node frontends put each value in its field through one helper, in
`src/server/common/helpers/logging/log-fields.js`: `eventFields`
(the reference and the reason; [`pino-logging.md`](../../../../docs/best-practices/node/pino-logging.md)
§4 says which key each service takes), `responseStatusFields`,
`tenantFields` (the organisation and every other value) and `userFields`.
`backendFetch`'s connection retry warning is the exception: it names the
call in `event.action` through `externalCallAction`
(`external-call-metrics.js`).

Never give these lines `event.category` `external-call` or
`event.outcome`. Those make a line an external-call line, and the
"Slowest dependency calls" panel and the OpenSearch check in
`ALERTS.md` ("Check the calls happened") count one per call.
Never a field of its own such as `operation`, `status`, `journeyId`,
`organisationId` or `url`: CDP drops it.

The request logger is the service's own logger (hapi-pino's `instance`
option in `request-logger.js`). Each line written through
`request.logger` carries the request's `url.path`; the completed-request
line also carries `http.response.status_code` and
`http.response.response_time`. hapi-pino's own `req`, `res` and `tags`
fields, and its server started and stopped lines, are not written.

`backendFetch`'s connection retry line carries no journey id. The same
transport serves calls that have no journey, such as the notification
list, and the retry line's `trace.id` is the one on that request's lines
that do carry `event.reference`, so a search by journey id finds the
trace and the trace finds the retry.

Which lines write each failure's stack:

| Failure                                   | The line that writes `err`                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A refusal: the dependency answered not ok | animals- and plants-frontend: the refusal line where it is raised (`send.js`), which marks the error as logged. The error page's `Request failed` line and the save fallback line leave `err` off a marked error, through the already-logged mark on `src/server/common/helpers/logging/logged-error.js`. ins-frontend has no refusal line: `requestDependency` throws the `RefusedCallError` unlogged, and the caller that handles it logs it |
| A call that threw                         | Java: the caller that handles the error, once; the external-call line writes only `error.type` and `error.message`. Node: the external-call line, which passes `err` and so writes `error.stack_trace` with its causes (`NODE.md` → "The log line"). The caller that handles the error writes it again today                                                                                                                                 |

In every Node service, `recordCdpCheckedLines` and
`cdpCheckedRecordingLogger` in `ecs-log-lines.js`
(`src/server/common/test-helpers/` in the frontends, `test-helpers/` in
ins-administration and routing-proxy; plants-frontend names them
`recordEcsLogLines` and `recordingLogger`) run each line they
record through `@defra/cdp-log-pipeline`. The test fails when the
pipeline does not index the line, or the line loses a field outside the
exceptions `docs/best-practices/logging.md` lists.

`[UNPROVEN]` that `event.reference` reaches dev OpenSearch. Check a
refusal line there by its journey id before relying on it.

### How to write the fields (Java)

CDP keeps `event.*` fields only when they are **nested** in the JSON,
and needs `event.duration` to be a **number**:

```
dropped:  "event.category":"external-call", "event.duration":"2882625"
kept:     "event":{"category":"external-call","duration":2882625}
```

It drops the flat form without any error.

Two pieces, the first in address-book and the second in animals-backend:

1. **Set the fields as SLF4J key-value pairs**, with the duration as a
   `long`. A successful call logs at INFO. A failed call logs at WARN
   and carries the cause's class name as `error.type` and its message,
   when it has one, as `error.message`, with no throwable attached. The
   exception is rethrown, and the code that handles it logs its stack
   trace once.

   ```java
   LoggingEventBuilder line =
       log.atLevel(level)
           .addKeyValue("event.category", "external-call")
           .addKeyValue("event.action", action)
           .addKeyValue("event.outcome", outcome)
           .addKeyValue("event.duration", elapsed.toNanos());
   if (cause != null) {
     line.addKeyValue("error.type", cause.getClass().getName());
     if (cause.getMessage() != null) {
       line.addKeyValue("error.message", cause.getMessage());
     }
   }
   line.log("failure".equals(outcome) ? "External call failed" : "External call succeeded");
   ```

2. **Give the service an `EcsEventEncoder`.** All six Java backends
   already have one in their `logging` package. Each names it as the
   CONSOLE appender's encoder in `logback-console-appender.xml`, in place
   of `co.elastic.logging.logback.EcsEncoder`. Its `logback-spring.xml`
   includes that file, and so does the `logback-integration-test.xml` its
   integration tests run with.

   A service without one copies these from animals-backend, with the
   package names changed to its own:

   - `EcsEventEncoder`, into its `logging` package
   - `src/main/resources/logback-common.xml` and
     `logback-console-appender.xml`, with `logback-spring.xml` including
     both. Keep the service's own health-check filter on the CONSOLE
     appender.
   - `src/test/resources/logback-integration-test.xml` and the
     `logback-ecs-file-appender.xml` it includes
   - the `logging.config: classpath:logback-integration-test.xml` line in
     `src/test/resources/application-integration-test.yml`

   The encoder extends the ECS encoder and overrides its `addCustomFields`
   hook. It nests `event.*`, `tenant.*`, `user.*`, `http.*`, `url.*` and
   `trace.*` key-value pairs and MDC keys, `log.logger`,
   `process.thread.name`, `error.code` and the service name as
   `event.dataset`. It writes a `Number` as a JSON number. `log.level`,
   `error.type`, `error.message` and `error.stack_trace` stay flat. Its
   class Javadoc states the full contract: what it nests, what stays flat,
   and the fields it leaves off a line with only a status-manager warning
   ([`logging.md`](../../../../docs/best-practices/logging.md) → "What the
   Java check cannot see"). Every field it writes must be one CDP keeps:
   [`logging.md`](../../../../docs/best-practices/logging.md) lists them.

   Animals-backend, address-book, dynamics-gateway, ins-backend and
   plants-backend set `http.response.status_code` through
   `RequestTracingFilter`, on the line that logs the finished request.
   Reference-data's `RequestTracingFilter` does not set it. Reference-data
   writes the status only on its external-call failure line, in
   `ExternalCallRecorder`, as a key-value pair under the fixed message
   "External call failed". `[UNPROVEN]` until the field is seen in dev
   OpenSearch.

### What was learned on reference-data

- **CDP dropped the MDC version without any error.** Seen in dev on
  2026-10-19 (reference-data 0.24.0): the line arrived with its
  `message`, `service.name` and `trace.id`, but none of the four
  `event.*` fields. The nested key-value-pair version above replaced it.
- **The nested version reaches OpenSearch.** Seen in dev on 2026-10-21
  (reference-data 0.27.0): the query
  `event.category:"external-call" AND service.name:"<service>"` finds
  the lines, and Grafana's "Slowest dependency calls" panel shows them sorted by `event.duration` as a
  number. `[UNPROVEN]` that CDP's "Log Ingestion Errors" alert stays
  quiet for the service.
- **The ECS encoder writes `event.dataset` flat.** Left to itself it
  writes `"event.dataset":"<service>"` beside the nested `event` object.
  `EcsEventEncoder` writes it inside `event` instead. CDP's pipeline drops
  `event.dataset` in either form, so the log check allows the nested
  `event/dataset`.
- **The first tests passed while the fields were being dropped.** They
  read the MDC on the captured log event, not the JSON the encoder
  writes. Test the encoded JSON (see Tests).
- **`error.*` may be dropped as well.** The failure line's reason
  travels only in its flat `error.type` and `error.message` fields, as
  does the ECS encoder's own `error.*` on any line with a throwable. If
  CDP keeps `error.*` only nested, as it does `event.*`, the failure
  line reaches OpenSearch with `event.outcome:failure` and no reason.
  `[UNPROVEN]` Check a failure line in dev OpenSearch before relying on
  the reason.

### Tests

| Test                                                                                                                                                                                                         | Proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Encoder unit test (animals-backend's `EcsEventEncoderTest`): log through a real logger, then `encoder.encode(event)` and parse the JSON                                                                      | The nested prefixes (`event.*`, `tenant.*` and the rest) from both the MDC and key-value pairs, and an integral duration a JSON integer; `log.level` and `error.type`, `error.message` and `error.stack_trace` flat; `error.code` nested; strings escaped; a null value as JSON `null`; a non-finite `Double` or `Float` as a string |
| Unit test with a capturing log appender, a successful call (address-book's `ExternalCallRecorderTest`)                                                                                                       | One INFO line per call, with the four `event.*` key-value pairs, the duration a `Long`, and no throwable                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Unit test with a capturing log appender, a failed call (address-book's `ExternalCallRecorderTest`)                                                                                                           | One WARN line per call, with `event.outcome` `failure`, `error.type` and `error.message` from the cause, and no throwable                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Integration test (address-book's `ExternalCallRecorderIT`) capturing stdout with `testsupport/CapturedConsole` around a real request or command, then parsing the console line with the given `event.action` | A successful insert, sent with `x-cdp-request-id`, writes a line with `trace.id` and the nested `event` object with an integral duration. A failed find writes a line with `event.outcome` `failure`, `error.type` and `error.message`, and no `error.stack_trace`                                                                                                                                                                                                                                                                                       |

The integration test is the one that fails if
`logback-console-appender.xml` is left on the plain ECS encoder. The
unit tests alone would still pass.

`CapturedLogs` in address-book's `testsupport` is the helper to copy,
or extend the service's own log-capturing helper the same way. Its
appender must call `event.prepareForDeferredProcessing()` or the MDC
values are gone by the time the test reads them. Its `keyValues(event)`
reads an event's key-value pairs.

## Follow a request by trace.id

CDP sends `x-cdp-request-id` on each request. A service copies it into
`trace.id` on every log line, and must send it on to the services it
calls.

A queue listener needs the same, because the request filter runs only
on HTTP threads. Without it, every dependency call line written while a
message is handled has no `trace.id`, and on a service that mostly
reads a queue that is most of its call lines. Put the trace id into the
MDC at the start of the listener method and put back what was there
before in a `finally` (ins-backend's `TraceContext.runWithTraceId`).
Take it from a message attribute the producer sets to its own
`trace.id` (ins-backend reads `correlationId`, which animals-backend
sets), so one search finds both services' lines. When the message has
none, use its SQS message id. Prove it with an integration test that
sends a message with the attribute and one without, captures stdout
with `CapturedConsole`, and finds the database call line carrying each
trace id (ins-backend's `ExternalCallRecorderIT`).

`[UNPROVEN]` The check, in dev OpenSearch: find a request in a calling
service, filter on its `trace.id` alone, and confirm lines from both
services appear, including the dependency call line.

If the trail breaks, the usual cause is a caller that does not forward
the header. That is a fix in the caller, on the caller's own ticket.
Record it; do not fix it here.

Note for Java services: on reference-data the header is forwarded on
`RestClient` calls only. Calls made through Feign do not carry it. That
does not stop a request being followed _through_ the service.
