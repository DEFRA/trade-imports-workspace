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
External call mdm/get-countries success in 2 ms
```

The message is
`External call <dependency>/<operation> <outcome> in <ms> ms`. A Node line may name the call's interface id in brackets
after the operation,
`External call defra-id/jwks (SYN-12) success in 3 ms` (`NODE.md` →
"Dependency layer").

This table is the one list of the line's fields, for both languages:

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

Every other line a deployed service writes follows the table below
([CDP's logging JSON schema](https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging-json-schema.md)
allows no other top-level field, and drops one without an error): a
line beside the external-call line, such as a refusal
(`Backend refused request`) or a retry warning, and a page's own lines,
such as a refusal, a redirect or a fallback.

| Value                                     | Where it goes                                                                                                                       |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| The error                                 | `err` (Node) or the throwable (Java), written as `error.type`, `error.message` and `error.code`. On a refusal line `error.code` holds the refusal's code from the answer's body, such as `STALE_CONCURRENCY_TOKEN`; never the status. An `err` that is not an Error is written as `error.message` |
| The dependency, the operation, the status | `error.message`: a refusal's message is `<dependency> refused to <action>: <status> <status text>` (`NODE.md` → "Dependency layer") |
| The status, on a line whose error is not the refusal | `http.response.status_code`, as on the external-call line: the `Backend refusal code could not be read` line, whose error is the body's parse error, and the error page's `Request failed` line |
| The journey id                            | `event.reference`, a string of at most 256 characters. A line about two journeys, such as a copy, names the one the user acted on here and the other in the message |
| Why a request was refused or redirected, as a fixed code such as `not-found` | `event.reason`, a string of at most 256 characters                                                     |
| An upload's id and status                 | `cdp-uploader.uploadId` and `cdp-uploader.uploadStatus`                                                                              |
| The address a connection went to          | `server.address`, as `<host>:<port>`                                                                                                 |
| A URL the service called                  | `url.full`, with no query string                                                                                                     |
| Anything else                             | The message, as `<name> <value>` after the fixed text, such as `Answer refused, page shown again for partyId consignor, errorCodes party` (`messageNaming` in `src/server/common/helpers/logging/message-naming.js` in both frontends) |

The Node frontends put each value in its field through one helper, in
`src/server/common/helpers/logging/log-fields.js`: `journeyEventFields`
(the journey id and the reason), `responseStatusFields` and, in
animals-frontend, `uploadFields`.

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
| A refusal: the dependency answered not ok | animals- and plants-frontend: the refusal line where it is raised (`send.js`), which marks the error as logged. The error page's `Request failed` line and the save fallback line leave `err` off a marked error, through `errFieldUnlessLogged` (`src/server/common/helpers/logging/logged-error.js`). ins-frontend has no refusal line: `requestDependency` throws the `RefusedCallError` unlogged, and the caller that handles it logs it |
| A call that threw                         | Java: the caller that handles the error, once; the external-call line writes only `error.type` and `error.message`. Node: the external-call line, which passes `err` and so writes `error.stack_trace` with its causes (`NODE.md` → "The log line"). The caller that handles the error writes it again today                                                                                                                                 |

In the Node frontends a test fails when a line it writes holds a field
off the schema, or a value of the wrong type for one:
`recordEcsLogLines` and `recordingLogger` in
`src/server/common/test-helpers/ecs-log-lines.js` check every line they
record against the schema's fields. `ECS_PLATFORM_FIELDS` there lists
the fields the ECS format adds to every line, and the check lets them
through, though `event.dataset`, one of them, is not on CDP's schema.

`[UNPROVEN]` that `event.reference` reaches dev OpenSearch. Check a
refusal line there by its journey id before relying on it.

### How to write the fields (Java)

CDP keeps `event.*` fields only when they are **nested** in the JSON,
and needs `event.duration` to be a **number**:

```
dropped:  "event.category":"external-call", "event.duration":"2882625"
kept:     "event":{"category":"external-call","duration":2882625}
```

It drops the flat form without any error. Do not set these fields
through the MDC. `logback-ecs-encoder` (1.6.0) writes every MDC entry
as a flat key with a string value, so CDP drops them all.

Two pieces, the first in address-book and the second in animals-backend
(address-book's encoder still has the guard step 2 leaves out):

1. **Set the fields as SLF4J key-value pairs**, with the duration as a
   `long`. A successful call logs at INFO. A failed call logs at WARN,
   with the cause's class name and message as `error.type` and
   `error.message`, and no stack trace. The cause is not attached: the
   exception is rethrown, and the handler that receives it logs its
   stack trace once.

   ```java
   LoggingEventBuilder line =
       log.atLevel(level)
           .addKeyValue("event.category", "external-call")
           .addKeyValue("event.action", action)
           .addKeyValue("event.outcome", outcome)
           .addKeyValue("event.duration", elapsed.toNanos());
   if (cause != null) {
     line.addKeyValue("error.type", cause.getClass().getName())
         .addKeyValue("error.message", cause.getMessage());
   }
   line.log("External call {} {} in {} ms", action, outcome, elapsed.toMillis());
   ```

2. **Copy animals-backend's `EcsEventEncoder`** into the service's `logging` package and name it
   as the CONSOLE appender's encoder in `logback-spring.xml`, in place of
   `co.elastic.logging.logback.EcsEncoder`. It extends the ECS encoder
   and overrides its `addCustomFields` hook to write the line's `event.*`
   key-value pairs as one nested `event` object, with a `Number` written
   as a JSON number and a non-finite one as a string. It writes the
   line's `error.*` key-value pairs as flat top-level fields, with no
   stack trace. It has no case for a line carrying both `error.*`
   key-value pairs and a throwable: the external-call line never
   attaches its cause (step 1), so no line reaches one. Do not add a
   guard for it. The ECS encoder ignores key-value pairs, so none is
   written twice. A line with no `event.*` or `error.*` key-value pairs
   comes out exactly as the ECS encoder writes it.

`trace.id` stays in the MDC, where the request filter puts it. It
reaches OpenSearch flat.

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
- **One flat `event.*` key is left on every line.** The ECS encoder
  (1.6.0) always writes `"event.dataset":"<service>"` flat, so the call
  line holds that flat key and the nested `event` object side by side.
  CDP indexes the line with the mix (the nested fields arrive), but if
  "Log Ingestion Errors" fires, this is the first suspect.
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
- **No Java service writes `http.response.status_code` yet.** When a
  call throws, the line carries `error.type` and `error.message`. A
  call that returns a failure status with no exception has only
  `event.outcome:failure` among its fields. Reference-data names the status in the
  message,
  `External call <action> failure in <ms> ms with status 503`, and
  also sets `http.response.status_code` as a key-value pair,
  but its `EcsEventEncoder` writes only `event.*` pairs, so the field
  never reaches the JSON. A Java service that wants the field sets the
  pair and extends its copy of `EcsEventEncoder` to write `http.*`
  pairs, nested or flat as CDP's ECS list takes them, with a test of
  the encoded JSON. `[UNPROVEN]` until the field is seen in dev
  OpenSearch.

### Tests

| Test                                                                                                                                                                                                         | Proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Encoder unit test (animals-backend's `EcsEventEncoderTest`): log through a real logger, then `encoder.encode(event)` and parse the JSON                                                                      | The `event.*` key-value pairs nested in an `event` object with the prefix stripped, and an integral duration a JSON integer; a throwable's ECS `error.type`, `error.message` and `error.stack_trace` still written after the `event` object; `error.*` key-value pairs written as top-level fields with no stack trace, and `event.*` pairs not flattened beside them; a line with no `event.*` or `error.*` key-value pairs byte-for-byte the ECS encoder's; strings escaped; a null value as JSON `null`; a non-finite `Double` or `Float` as a string |
| Unit test with a capturing log appender, a successful call (address-book's `ExternalCallRecorderTest`)                                                                                                       | One INFO line per call, with the four `event.*` key-value pairs, the duration a `Long`, and no throwable                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Unit test with a capturing log appender, a failed call (address-book's `ExternalCallRecorderTest`)                                                                                                           | One WARN line per call, with `event.outcome` `failure`, `error.type` and `error.message` from the cause, and no throwable                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Integration test (address-book's `ExternalCallRecorderIT`) capturing stdout with `testsupport/CapturedConsole` around a real request or command, then parsing the console line with the given `event.action` | A successful insert, sent with `x-cdp-request-id`, writes a line with `trace.id` and the nested `event` object with an integral duration. A failed find writes a line with `event.outcome` `failure`, `error.type` and `error.message`, and no `error.stack_trace`                                                                                                                                                                                                                                                                                       |

The integration test is the one that fails if `logback-spring.xml` is
left on the plain ECS encoder. The unit tests alone would still pass.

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
