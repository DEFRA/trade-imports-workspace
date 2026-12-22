# Logging

A log line tells support what happened and to which record. This guide says
which field holds which piece of context, in every language. The language
guides say how to write the call:
[`node/pino-logging.md`](node/pino-logging.md) and
[`java/spring-boot.md`](java/spring-boot.md).

CDP keeps only the fields it lists and drops every other field without an
error. The list, and the form and type of each field, is in
[`@defra/cdp-log-pipeline`](https://github.com/DEFRA/cdp-libraries/tree/main/packages/cdp-log-pipeline).
Never copy its table here or into code: the package is the source of truth.
This guide says which of its fields our services put each context in.

## What goes where

Put each piece of context in the field named here, and in the form shown. A
dotted name is a nested object on the line, never a key with dots in it:
`http.request.method` is `{"http":{"request":{"method":"GET"}}}`. CDP drops
the flat key.

| Context | Field | Form and type |
| --- | --- | --- |
| The notification or journey the line is about | `event.reference` | the bare reference, a string of at most 256 characters. Never the outbox aggregate ID. A line about two journeys, such as a copy, names the one the user acted on here |
| Why a request was refused or failed | `event.reason` | a fixed phrase, a string of at most 256 characters. Never an ID or a value |
| The organisation the request is for | `tenant.id` | the organisation ID, a string |
| The signed-in user | `user.id` | the user's Defra ID contact id (`contactId`), a string. Never a name or an email |
| Any other value the line decided on | `tenant.message` | one string, `name value, name value` |
| The request method | `http.request.method` | a string, in capitals |
| The request ID hapi gives a Node request | `http.request.id` | a string: hapi's `request.info.id`, which the Node request loggers write. Not the CDP request ID, which is `trace.id` |
| The request path, without the query | `url.path` | a string |
| A URL the service called | `url.full` | a string, with no query string |
| The address a connection went to | `server.address` | a string, `<host>:<port>` |
| The response status | `http.response.status_code` | a number, not a string |
| The response time | `http.response.response_time` | left to CDP: it renames the `responseTime` the request logger writes |
| The trace | `trace.id` | a string, nested. The CDP request ID |
| An error | `error.type`, `error.message`, `error.stack_trace` | log the throwable (Java) or `{ err }` (pino) and the logger writes them |
| An error code | `error.code` | a string |
| A call to another system | `event.category` (`external-call`), `event.action`, `event.outcome`, `event.duration` | `event.category`, `event.action` (`<dependency>/<operation>`) and `event.outcome` (`success` or `failure`) are single strings; `event.duration` is a number in nanoseconds |

`tenant.message` writes a value as `name value`, joined by `, `: `uploadId
up-1, uploadStatus scanning`. The name is the value's name in the code. A
value that is null, empty or an empty list is left out. A list is written
joined by commas. The Node services write it through `tenantFields` in
`log-fields.js`, with the text from `namedValuesText` in
`named-values-text.js`, and the Java services through `NamedValuesText`.

## Rules

1. **The message is fixed text.** No value, ID, status, method, path or error
   message in it. Two lines that mean the same thing have the same message, so
   support can search for it. The context is in the fields above.
2. **No new data.** Moving a value to its field changes where it is written,
   not whether. A line that did not log a value does not start to.
3. **Never set a reserved field.** The log format writes `@timestamp`,
   `log.level`, `message`, `ecs.version`, `service.*`, `host.*`, `process.*`
   and `event.dataset`, and in the Java services a nested `log.logger`. The
   one reserved field a service sets is `trace.id`, nested, with the CDP
   request ID.
4. **Types are the schema's.** A number field holds a number: a status in an
   MDC entry is a string, so write it as a key-value pair or an object field.
5. **Node lines never carry `req` or `res`.** hapi-pino's request and response
   serialisers write the headers, which CDP drops and which can hold personal
   data. The request fields come from the logger's mixin, not bindings.
6. **No personal or sensitive data in any field, kept or dropped.** S3 keeps
   the raw line, so a field CDP drops is still stored. That covers names,
   email addresses, phone numbers, postal addresses, request and response
   bodies, and credentials: a session, access, refresh or ID token, a CSRF
   token, a password or a secret. One exception: when a body is the only way
   to tell two failures apart, a bounded excerpt of it that holds no personal
   data may be logged at `warn`, on the failure path only. A concurrency
   token is a record's version marker. It grants nothing and identifies no
   one, so it can go in `tenant.message`.
7. **`audit` is not this schema.** A line at `log.level` `audit` goes to CDP's
   audit index and follows its own rules.
8. **Which branches log** is in the Logging and errors section of
   [`code-quality.md`](../../.claude/rules/code-quality.md).

## What `tenant.id` holds

In our services `tenant.id` is the organisation the request acts for: the
`Trade-Imports-Organisation-Id` the backend reads, and the `organisationId` the
frontend holds for the signed-in user. If CDP says `tenant.id` is for
something else, move it to `tenant.message` as `organisationId <value>` and
change this guide, the field's owner in each service and its tests together.

## Asking for a field CDP does not keep

Ask in #cdp-support. CDP adds a field only when it is
useful to every service, so say what question the field answers, that it is
typed one way across services, and that it holds no personal data. Until CDP
adds it, put the value in `tenant.message`.

## How the check works

Every recorded test line is run through CDP's own pipeline, so a drop is a
red test, not a surprise in OpenSearch.

- **Node**: the recording helpers in `ecs-log-lines.js` run each line through
  `createPipeline()` from `@defra/cdp-log-pipeline`, exact-pinned in
  `package.json`. A line fails the test that wrote it when it is not indexed,
  when the pipeline reports a dropped path other than `event.dataset`, or when
  its raw text repeats a top-level key.
- **Java**: the unit and integration tests write ECS lines to
  `target/ecs-logs/unit.log` and `target/ecs-logs/integration.log`. The
  `.github/scripts` check runs every line through the same pipeline and fails
  the `Log check` job on a rejected line or a dropped path other than the
  exceptions. That job is in `sonarcloud.yml` and runs after the `build` job's
  `mvn verify`.

The exceptions are `event.dataset` in the Node check and the nested
`event/dataset` in the Java check, a field the log format writes and the service
cannot stop, and `temp_log/logger` in the Java check.
The pipeline drops `temp_log/logger`, a copy it makes of the nested
`log.logger` each Java `EcsEventEncoder` writes (rule 3). A path
joins the list only when the first pipeline run shows the formatter writes it
and the service cannot stop it. Record it here.

### What the Java check cannot see

`EcsEventEncoder` nests a key that starts with `event.`, `tenant.`, `user.`,
`http.`, `url.`, `server.` or `trace.`, and the key `error.code`. It writes
`error.type`, `error.message` and `error.stack_trace` flat. It leaves a field
off the line, and nothing fails, when:

- a key-value pair's key is none of those, such as `error.id` or any other
  `error.*` key
- an `error.type`, `error.message` or `error.stack_trace` key-value pair is on
  a line that carries a throwable, which writes those three itself. An
  `error.code` pair is kept on that line
- a key collides with a field already on the line, such as `event.reason`
  beside `event.reason.code`
- a caller sets `event.dataset`, a reserved field

The encoder reports each one only as a warning to logback's status manager,
and nothing reads that. The line it writes is still whole, so the
`.github/scripts` check passes, and the value never reaches OpenSearch. A test
that reads the line's key-value pairs with `CapturedLogs.keyValues` still sees
the key, because it reads what the code logged, not what the encoder wrote.

So before you add a key to a Java log line, check that the encoder writes it,
as the first paragraph of this section says, and that no other field on the
line has it as a prefix. If either is not true, the value is lost without any
sign.

Run the same check locally: `npm --prefix repos/<repo>/.github/scripts run
check` after `mvn verify`, and `npm --prefix repos/<repo> test` for Node.

## CDP's own documents

- [Logging](https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging.md)
- [Logging JSON schema](https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging-json-schema.md)
- [Logging FAQ](https://github.com/DEFRA/cdp-documentation/blob/main/faq/logging.md)
- [Check logs locally](https://github.com/DEFRA/cdp-documentation/blob/main/how-to/check-logs-locally.md)
- [PII exposure in logs](https://github.com/DEFRA/cdp-documentation/blob/main/how-to/pii-exposure-in-logs.md)
