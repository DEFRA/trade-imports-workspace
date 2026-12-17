Publish a Node (hapi) service's metrics and log each dependency call.
Parent-loaded: path and Bash rules come from `SKILL.md`.

The reference implementation is `trade-imports-animals-frontend`, on
its `main`. Read it before writing anything. Its tests check the EMF
documents and the ECS JSON written, not that a function was called.
`SKILL.md` → "What is proven" says how far it is proven.

The names are the ones in `METRICS.md` → "Work out the list", and the
log line is the one in `LOGGING.md` → "The line", with its fields chosen as
[`logging.md`](../../../../docs/best-practices/logging.md) says. What differs from Java
is how they are written.

## How Node differs from Java

| Java (`METRICS.md` → "Publish")                                | Node                                                                                                                                                                                                                       |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Micrometer meters, published by `EmfMeterRegistry` once a step | One EMF document per event, written through `@defra/cdp-metrics` as it happens. CloudWatch computes `SampleCount`, `Average`, `p95` and `Maximum` from the values, as it does for the registry's                           |
| The allowlist decides what is published                        | No allowlist: a name is published once code writes it                                                                                                                                                                      |
| `@Timed` on controllers and services                           | `http.server.requests`, recorded once per request in a `response` listener                                                                                                                                                 |
| `EcsEventEncoder` nests `event.*`                              | pino with `@elastic/ecs-pino-format` writes a nested object as it is given: pass `event` as an object                                                                                                                      |
| Flat `error.type`, `error.message`, no stack trace             | Nested `error: { type, message, code, stack_trace }`, the shape ECS pino gives its own `err`, with the stack trace and its causes. `[UNPROVEN]` which form CDP keeps (`LOGGING.md` → "What was learned on reference-data") |

## Where the code lives

Every path in this file is from the root of the animals-frontend repo.
These are the files a port writes or changes.

| File                                                                                                 | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/server/common/helpers/metrics/publish-metrics.js`                                               | `publishMetricsInBackground(dimensions, metrics)` writes one EMF document: the metrics given, all with the same dimensions, in the namespace `metrics.namespace` (`AWS_EMF_NAMESPACE`, default the service name). It does not make the caller wait, and logs a failed write at warn with its dimensions and metric names. `countEventInBackground(name, dimensions)` publishes a count of 1, also without making the caller wait. It copies the dimensions before handing them over: the EMF library writes to the object it is given, so a frozen one fails every publish                    |
| `src/server/common/helpers/metrics/external-call-metrics.js`                                         | The dependency layer. `measureExternalCall(externalCall, call)` and `measureExternalResponse(externalCall, send)`, where `externalCall` is the `{ dependency, operation }` descriptor and `call` or `send` the function that makes the call, time a call, judge its outcome ("Dependency layer" below) and pass it to `recordExternalCallInBackground`, which counts it against the request in progress, writes the log line, publishes `external.call.duration` and `external.call.failure` tagged `dependency` and `operation`, and records the outcome with `recordDependencyAvailability` |
| `src/server/common/helpers/metrics/dependency-availability.js`                                       | `recordDependencyAvailability({ dependency, available })` keeps each dependency's latest availability in one store, and one minute loop publishes every dependency in it, the HTTP dependencies and Redis alike ("Availability of an HTTP dependency" below). `publishDependencyAvailabilityInBackground({ dependency, available })` is the one place `external.dependency.available` is written, for the HTTP dependencies and for Redis                                                                                                                                                     |
| `src/server/common/helpers/metrics/request-metrics.js`                                               | The endpoint layer. The `requestMetrics` hapi plugin, whose `response` listener (`publishFinishedPageRequestMetrics`) runs for every page request, with no handler changes: `recordRequestTimeInBackground` publishes `http.server.requests`, `countValidationFailureInBackground` counts `journey.validation.failure`, and when `callCounts.metrics.enabled` is on it publishes the request's counts through `page-request-metrics.js`                                                                                                                                                       |
| `src/server/common/helpers/metrics/page-request-metrics.js`                                          | `recordPageRequestInBackground(counts)` publishes `page.request.backend.calls` and `page.request.session.resolutions`, tagged `request.kind` `page`                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/server/common/helpers/call-counts/call-counts.js`                                               | The `callCounts` hapi plugin: keeps each request's counts by dependency and operation (`countExternalCall`, called by `recordExternalCallInBackground`) and its session reads (`countSessionResolution`). `call-count-totals.js` and `call-counts-routes.js` beside it serve the running totals at `/call-counts`; `backendCallsOf(counts)` in `call-count-totals.js` adds up a request's `animals-backend` calls, a name the backend client owns (`BACKEND_DEPENDENCY` in `src/server/common/helpers/backend-client/backend-dependency.js`)                                                  |
| `src/server/server.js`                                                                               | Registers `callCounts`, then `requestMetrics`, which depends on it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `src/config/config.js`                                                                               | `metrics.namespace` and `callCounts.metrics.enabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `src/server/common/helpers/backend-client/backend-fetch.js`                                          | The `animals-backend` choke point ("Dependency layer" below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `src/server/common/helpers/redis-connection-events.js`                                               | `reportRedisConnectionEvents(client)` reports the Redis client's events ("Redis" below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `src/server/common/helpers/redis-client.js`                                                          | `buildRedisClient` calls `reportRedisConnectionEvents` on the client it builds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `src/server/common/helpers/session-cache/hit-counting-redis-engine.js`                               | `HitCountingRedisEngine`, the catbox Redis engine with each `get` counted as a cache hit or miss ("Redis" below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `src/server/common/helpers/session-cache/cache-engine.js`                                            | `getCacheEngine` returns a `HitCountingRedisEngine` when the session cache is Redis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/server/common/helpers/logging/logger-options.js`                                                | The logger's options: the `mixin` adds `trace.id` from `@defra/hapi-tracing`, the formatter writes an `err` as `error: { type, message, code, stack_trace }` ("The log line" below), and `logDestination` is the ECS output the log-line tests spy on ("Tests" below)                                                                                                                                                                                                                                                                                                                         |
| `src/server/common/helpers/logging/logger.js`                                                        | `createLogger()`, the module logger, which writes to the `logDestination` that `logger-options.js` exports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `src/server/app/engine/persistence/records.js`                                                       | The journey counters ("Engine layer" below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `src/server/app/sets/live-animals/journeys/linear/flow/entry-guard.js`                               | `journey.entry.redirect` ("Engine layer" below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `src/server/common/test-helpers/emf-documents.js`, `src/server/common/test-helpers/ecs-log-lines.js` | The test helpers ("Tests" below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

The other choke points are in the "Dependency layer" table.

## Dependency layer

Measure at the one place each dependency is called, never at each call
site's caller:

| Dependency        | Choke point                                                                                                                                                                                                                                                                                                                                                                                        | Operations                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `animals-backend` | `backendFetch(operation, url, init)` (`src/server/common/helpers/backend-client/backend-fetch.js`), called only by `requestBackend` (`src/server/app/services/persistence/records/real/http/send.js`), which the records client and the document uploads (`src/server/app/services/document-uploads/real.js`) both go through. A connection retried once is one call, timed from the first attempt | `create-notification`, `copy-notification`, `get-fulfilment`, `list-notifications`, `replace-notification`, `submit-notification`, `amend-notification`, `cancel-amend-notification`, `soft-delete-notification`, `register-document-upload`, `claim-document-upload`, `get-document-upload-session`, `list-document-uploads`, `get-document-upload-status`, `delete-document-upload`, `stream-document-file` |
| `address-book`    | `addressBookFetch(operation, url, init)`, and `sendToAddressBook(operation, url, init)`, which also throws on a response that is not ok (`src/server/app/services/address-book-request.js`)                                                                                                                                                                                                        | `list-addresses`, `get-address`, `list-transporters`, `create-transporter`                                                                                                                                                                                                                                                                                                                                    |
| `reference-data`  | `requestReferenceData(operation, url, init)` (`src/server/app/services/reference-data/request.js`)                                                                                                                                                                                                                                                                                                 | `get-countries`, `get-ports-of-entry`, `search-commodities`, `check-species`                                                                                                                                                                                                                                                                                                                                  |
| `cdp-uploader`    | `measureExternalCall` in `src/server/app/services/cdp-uploader/real.js`                                                                                                                                                                                                                                                                                                                            | `initiate`, `status`                                                                                                                                                                                                                                                                                                                                                                                          |
| `defra-id`        | `measureExternalCall` around each Wreck call (`src/auth/get-oidc-config.js`, `verify-token.js`, `refresh-tokens.js`), with the descriptors in `src/auth/defra-id-calls.js`; Bell's token exchange through `src/auth/token-exchange-timer.js`, started by the provider's `token` in `src/plugins/auth.js` and recorded by `src/server/auth/controller.js`                                           | `openid-configuration`, `jwks`, `token-exchange`, `token-refresh`                                                                                                                                                                                                                                                                                                                                             |

Redis commands are not timed, so `redis` has no choke point here and
publishes no `external.call.*` ("Redis" below).

A call that throws on a refusal throws a `RefusedCallError`
(`src/server/app/services/http/dependency-error.js`), whose message names
the dependency and the action in words,
`<dependency> refused to <action>: <status> <status text>`, such as
`animals-backend refused to get document upload status: 503 Service Unavailable`.
The action is the operation id read as words unless the call gives one
(the cdp-uploader calls do); the metric operation id is unchanged. The
records client's `BackendRequestError`
(`src/server/app/services/persistence/records/errors.js`) extends it.
The line that logs a refusal carries `err`, the status in
`http.response.status_code`, the journey id in `event.reference`, the
organisation in `tenant.id` (in the animals frontend, with the other ids in
`tenant.message`) and the user in `user.id`. Every other line the service
writes keeps to the same schema, with the journey id in
`event.reference` through `eventFields`
(`src/server/common/helpers/logging/log-fields.js`; `LOGGING.md` →
"Every other line").

Rules that held:

- **The operation is a fixed name the call site passes**, never derived
  from the URL: a URL holds ids, and each value is a CloudWatch metric.
- **A 4xx is the dependency answering, so a success.** A 404 for a
  missing address, a 409 for a stale concurrency token, are outcomes the
  code handles. A call fails when the dependency answers 5xx, or when
  it throws with no answer at all (a refused connection, a timeout). The
  rule holds whether the status comes back on a response
  (`measureExternalResponse`) or on a thrown error: `measureExternalCall`
  judges an error carrying the status the dependency answered with
  (`error.status`, as `RefusedCallError` sets for cdp-uploader, or a Wreck
  response error's `data.res.statusCode` for Defra ID) by the same
  rule, and always rethrows it. The status is on the log line as
  `http.response.status_code`. Bell's token exchange is the exception:
  Bell hides the response, so it is a failure when the sign-in did not
  authenticate, with no status.
- **Count a call once.** The per-request counts (`/call-counts`,
  `page.request.backend.calls`) come from the same
  `recordExternalCallInBackground`, so the backend is counted where it
  is timed.
- **Interface ids** (`SYN-11`, `SYN-12`, `SYN-13` on the Defra ID calls)
  come from the call descriptor's log-only `interfaceId` and are in the
  log line's `tenant.message`, as `interfaceId SYN-12`. They are not a
  metric dimension (`METRICS.md`), and not a field of their own: CDP drops
  a field outside its schema (`docs/best-practices/logging.md`).
- **A streamed response is timed to its headers.** The body is read
  after the call is recorded.

### Availability of an HTTP dependency

Passive, from the calls the service already makes, as on reference-data
(`METRICS.md` → "Availability: passive or active"). Nothing is probed.

- One store and one minute loop hold every dependency's availability:
  `recordDependencyAvailability({ dependency, available })` in
  `dependency-availability.js` keeps the latest value for each
  dependency, and every minute one timer publishes
  `external.dependency.available` `{dependency=<name>}` for each
  dependency recorded so far. A dependency not yet recorded publishes
  nothing. The HTTP dependencies and Redis ("Redis" below) both record
  into it; do not add a second timer.
- `recordExternalCallInBackground` records each call's outcome as the
  dependency's availability, so every call through `measureExternalCall`
  or `measureExternalResponse`, and Bell's token exchange, feeds it: 1
  when its most recent call succeeded, 0 when it failed. The outcome is
  judged by the rule above: a 4xx answer is a success, a 5xx answer or
  no answer a failure. Unlike Redis, a change is not published at once:
  it waits for the next minute.
- The reading is as old as the dependency's last call, and holds a
  single failure until the next call, so it is for the dashboard only:
  no alert reads it (`ALERTS.md` → "A Node service follows the same
  rule"). Rules 1, 2 and 3 alert on the HTTP dependencies' calls.

### Redis

The session store is a database by `METRICS.md` → "A database", reached
through `@hapi/yar` and `@hapi/catbox-redis` on an ioredis client.

- **Availability from the client's events**, not a probe:
  `reportRedisConnectionEvents(client)` publishes
  `external.dependency.available` `{dependency=redis}` as 1 on `ready`
  and 0 on `close` or `end`, at once on each change through
  `publishDependencyAvailabilityInBackground`, and records it with
  `recordDependencyAvailability`, so the shared minute loop
  ("Availability of an HTTP dependency" above) publishes it every minute
  after. Nothing is published until the client is first ready, closed
  or ended: an `error` before then is logged and counted, but publishes
  no availability. It logs each change once: `Redis is available` at
  info, `Redis is unavailable` at warn, and
  `Redis client stopped reconnecting` at error on `end`. Its own alert,
  "Redis unavailable", reads the metric (rule 1b in
  `assets/alerts.template.md`).
- **Finding the lines in CDP's logs**: every Redis line carries
  `event.category` `external-dependency` and `event.action`
  `redis/<client event>`: `redis/ready`, `redis/close`, `redis/end`,
  `redis/error` or `redis/node-error`. Both are nested fields on CDP's
  allowed ECS list (`LOGGING.md`), so search OpenSearch by them. The
  lines have no `dependency` field: it is not on that list, and CDP
  drops it. Only the metrics are tagged `{dependency=redis}`.
- **Lost connections and errors**: each change from ready to closed
  counts `external.dependency.connection.lost`. Each client `error`
  event, and each `node error` a Cluster client reports, is logged at
  error with `err` (`Redis connection error`), a node error with the
  node's address as `server.address` (nested, on CDP's allowed list), and counts
  `external.dependency.error`, both `{dependency=redis}`.
- **Commands are not timed**: a `get`, `set`
  or `drop` publishes no `external.call.duration` or
  `external.call.failure` and writes no external-call line, and is not
  in the call counts.
- **Cache hits and misses**: `HitCountingRedisEngine` extends the
  catbox engine and counts each `get` that returns as `cache.hit` or
  `cache.miss` tagged `cache` `session`, the one cache it holds, for
  every segment it reads (yar's `!yar` and `auth-sessions` on
  animals-frontend). A `get` that throws counts neither.
- Locally the memory engine is used and none of this is published.

## The log line

`LOGGING.md` → "The line" is the one list of the line's fields and its
message. In Node, pass them to the module logger as nested objects;
ECS pino writes them as given:

```js
logger.info(
  {
    event: {
      category: 'external-call',
      action: `${dependency}/${operation}`,
      outcome: 'success',
      duration: Math.round(durationMs * 1_000_000)
    },
    http: { response: { status_code: 200 } }
  },
  'External call completed'
)
```

A failure logs at warn, passing the cause as `err` when it has one. The
service's logger options (`src/server/common/helpers/logging/logger-options.js`) write an `err` as
`error: { type, message, code, stack_trace }`: `code` is the error's own
code, else its cause's, and `stack_trace` carries the causes. This line
writes a thrown call's stack (`LOGGING.md` → "Other lines about a
call"). A failure
judged by its answer alone (a 5xx response) has no `err` and no `error`.
Interface ids: see "Dependency layer" above. `trace.id` comes from the logger's `mixin`
(`@defra/hapi-tracing`), not from this code. ECS pino also writes the
flat `event.dataset` on every line, as the Java encoder does.

## Endpoint layer

`http.server.requests`, unit milliseconds, one value per page request
(received to completed), tagged:

| Dimension      | Value                                                                                                                                                            |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `method`       | `GET`, `POST`, `DELETE`                                                                                                                                          |
| `area`         | The route template's first literal segment after its first path parameter, else its last literal segment, `root` for `/`, `unmatched` for hapi's not-found route |
| `status.class` | `2xx`, `3xx`, `4xx`, `5xx`                                                                                                                                       |

Health, favicon, static assets and `/call-counts` are not page requests
and are not published.

**The cardinality decision.** Count the routes before choosing the tag:
boot the server in a throwaway test and write `server.table()` to a
file. animals-frontend has 84 routes (47 GET, 36 POST, 1 DELETE), 72 of
them under `/live-animals/notifications/{journeyId}/`. Tagged by route
template that is up to 84 method and route pairs times the status
classes each returns, about 170 metrics in each environment. The team
tags by area: 37 areas, 56 method and area pairs, about 115 metrics.

`journey.validation.failure`, a count tagged `page` (the route's literal
segments after its first path parameter, such as
`consignment/contact/edit`): counted in the same listener when a POST is
answered with a view whose context has an `errorSummary`. It relies on
every page passing its errors to the shared layout as `errorSummary`.

## Engine layer

Business counters, each a count with no dimensions, so each is one
CloudWatch metric:

| Metric                                                                                         | Where                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `journey.started`, `journey.submitted`, `journey.amended`, `journey.copied`, `journey.deleted` | `src/server/app/engine/persistence/records.js`: after `create`, `submit`, `amend`, `copy` and `softDelete` succeed. Every write goes through this facade, stub or real                                        |
| `journey.concurrency.conflict`                                                                 | The same facade: when `create`, `replaceFulfilment`, `submit`, `amend`, `copy` or `softDelete` is refused with `STALE_CONCURRENCY_TOKEN`. The refusal is rethrown, and the write's own counter is not counted |
| `journey.entry.redirect`                                                                       | `entryGuardTarget` in `src/server/app/sets/live-animals/journeys/linear/flow/entry-guard.js`, where it decides to redirect and logs it                                                                        |

## Tests

Each test reads what is written. With `AWS_EMF_ENVIRONMENT=Local` (set
by the repo's `npm test`) the EMF library writes each document to
`console.log`. Two helpers, each called inside a `describe` and
registering its own hooks:

- `recordEmfDocuments()` (`src/server/common/test-helpers/emf-documents.js`)
  captures the documents under the namespace `EMF_TEST_NAMESPACE` and
  reads them back: `documents()`, `documentsWith(name)`,
  `valuesOf(name)`, `publishesOf(name)` (each publish's `value`, `unit`
  and `dimensions`), `availabilityOf(dependency)` (the
  `external.dependency.available` publishes tagged with that dependency),
  `onlyDocument()`, `externalCalls()`,
  `onlyExternalCall()` (`dependency`, `operation`, `failure`) and
  `publishMarkerAndAwaitEarlierPublishes()`, which publishes a marker metric, kept out of `documents()`, and waits for it to be written.
- `recordCdpCheckedLines()` (`src/server/common/test-helpers/ecs-log-lines.js`)
  raises the module logger to the configured level, sends its lines and
  its child loggers' lines to itself by spying `logDestination`, and keeps the
  JSON: `lines()`, `linesWithMessage(message)`, `linesAtLevel(level)`,
  `levelledMessages()` (each line's `{ level, message }`),
  `linesBesideExternalCalls()`, `externalCallLines()`,
  `externalCallLine(action)` and `onlyExternalCallLine()`. The
  repo's `vitest.config.js` sets `LOG_FORMAT` to `ecs`, so the lines are
  the deployed format.

Test paths are from the repo root.

| Test                                                                                                                                                                                                                                                | Proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/server/common/helpers/metrics/publish-metrics.test.js`                                                                                                                                                                                         | The namespace; a count of 1 with exactly the dimensions given; frozen dimensions still published; the empty dimension set for a count with none; a document that cannot be written logged at warn with the error, its dimensions and the metric names                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `src/server/common/helpers/metrics/external-call-metrics.test.js`                                                                                                                                                                                   | The two metrics, their units and dimensions; under a controlled clock, a 41.6 ms call logged at info with the nested `event` and the duration in `event.duration` under the fixed message `External call completed`, and 41.6 ms published; a thrown error with no status rethrown, a failure, and logged at warn with `error` holding its type, message, its cause's code and a stack trace that carries its cause; a response of 404 or 499 a success and of 500 or 503 a failure, each logged with `http.response.status_code`; a thrown error carrying 404 a success and 503 a failure, rethrown and logged with its status; through Wreck, a 400 a success, a 502 a failure, and a timeout a failure logged with no status; `trace.id` from a request sent with the tracing header; the call counted against the route that made it; a measured call resolving before its publish settles |
| `src/server/common/helpers/metrics/dependency-availability.test.js`                                                                                                                                                                                 | Through `measureExternalResponse` and `measureExternalCall`: nothing for a dependency before its first call, even after a minute, nor at the call; 1, tagged `dependency` alone with unit `None`, every minute after a success; 0 after a 5xx answer and 1 after a later 404; 0 after a call that throws with no answer; a failure then a success in one minute published once as 1; each dependency published apart                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `src/server/common/helpers/backend-client/backend-fetch.test.js`                                                                                                                                                                                    | One `animals-backend` call per use, under the operation named, timed from the first attempt when the connection is retried and counted once; a 5xx a failure, a 409 a success                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/server/app/services/dependency-operations.test.js`                                                                                                                                                                                             | Every HTTP call site (the backend records and document uploads, address-book, reference-data and cdp-uploader) recorded under its dependency and the operation in "Dependency layer" above, as a success on a 2xx and a failure on a 5xx                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `src/server/common/helpers/metrics/request-metrics.test.js`                                                                                                                                                                                         | `routeArea` and `routePage` for every route shape; a page request's time from received to completed tagged `method`, `area` and `status.class`; a request no route matches as `unmatched` `4xx`; a request the client aborts as `4xx`; health not published; a posted answer shown again with an error summary counted for its page, an accepted one and a page view not; the page-request counts tagged `request.kind` `page` when `callCounts.metrics.enabled` is on, and none when it is off                                                                                                                                                                                                                                                                                                                                                               |
| `src/server/common/helpers/call-counts/call-counts.test.js`                                                                                                                                                                                         | A route's calls added up per page request; health and `/call-counts` never counted; `DELETE` clearing the totals                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `src/server/common/helpers/redis-connection-events.test.js`                                                                                                                                                                                         | No availability before the client is first ready or closed, even after a minute and an error; 1 once ready and again every minute; ready then closed gives 0, one lost connection and one log line per change; ready again gives 1, 0, 1; a client that stops reconnecting logged once at error with `event.action` `redis/end`; each change logged with `event.category` `external-dependency` and its client event as `event.action`, and no `dependency` field; a client that never connected counts no lost connection; each client error and Cluster node error logged with its `event.action` and counted tagged `dependency` `redis`, a node error with its `server.address`                                                                                                                                                                           |
| `src/server/common/helpers/redis-client.test.js`                                                                                                                                                                                                    | A client that connects is published as available and logged once                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `src/server/common/helpers/session-cache/hit-counting-redis-engine.test.js`                                                                                                                                                                         | A hit, and a miss in another segment, each counted once tagged `cache` `session`; a failed `get` rethrown and counted as neither hit nor miss                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/server/common/helpers/logging/logger.test.js`                                                                                                                                                                                                  | A child logger's fatal line written in ECS with the child's bindings and recorded by `recordCdpCheckedLines`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `src/server/app/engine/persistence/records.test.js`                                                                                                                                                                                                 | Each journey counter after its write; a stale save counted as a conflict and rethrown; a stale submit counted as a conflict and not as a submission                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/server/app/sets/live-animals/journeys/linear/flow/entry-guard.test.js`                                                                                                                                                                         | A redirect counted once, a journey with an answer not counted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| The Defra ID tests: `src/auth/get-oidc-config.test.js`, `get-oidc-config-with-retry.test.js`, `verify-token.test.js`, `refresh-tokens.test.js`, `token-exchange-timer.test.js`, `src/plugins/auth.test.js` and `src/server/auth/controller.test.js` | Each Defra ID call, through `nock` and the real logger, recorded under its dot-case operation with its interface id in `tenant.message`; a 5xx answer and a call not answered in time each a failure, a 400 refusal a success logged with its status; the token exchange timed from Bell's token lookup, a sign-in that did not authenticate a failed exchange, and nothing recorded when Bell never reached the token call                                                                                                                                                                                                                                                                                                                                                                                                                                 |

Each was checked to go red without the change it covers. Run the repo's
`npm run format:check`, `npm run lint` and `npm test` before pushing.

## Ported to plants-frontend

`trade-imports-plants-frontend` has the same files at the same paths,
with `plants-backend` as its backend dependency. What differed:

- It has no cdp-uploader and no document uploads, so its backend
  operations are the nine notification ones and its reference-data
  operations `get-countries` and `get-ports-of-entry`.
- It has no transporters, so its address-book operations are
  `list-addresses` and `get-address`.
- Its entry guard is
  `src/server/app/sets/high-risk-plants/journeys/linear/flow/entry-guard.js`,
  tested beside it in `entry-guard.test.js`.
- Its records stub does not check concurrency tokens, so
  `records.test.js` proves the conflict count by configuring an adapter
  that refuses with a stale-token `BackendRequestError`
  (`staleConcurrencyRefusal` in `src/server/app/engine/test-support.js`).
- Its submit takes no concurrency token: `records.submit(journeyId, actor)`.
- Its `BackendRequestError` is always a `plants-backend` refusal: the
  constructor takes the operation and the response,
  `new BackendRequestError(operation, response)`.
- Its `recordCdpCheckedLines()` returns every reader above but
  `linesAtLevel(level)`.
- Its route table, booted in stub mode: 49 routes (29 GET, 19 POST, 1
  DELETE), 37 under `/high-risk-plants/notifications/{journeyId}/`, 26
  areas, of which 22 are page areas, and 41 method and area pairs.

## Ported to ins-frontend

`trade-imports-ins-frontend` (EUDPA-817) has the dependency and endpoint
layers, Redis and the test helpers at the same paths. What differed:

- It has no journey engine and no journey backend, so it has no engine
  layer, no `journey.validation.failure`, no call counts and no
  page-request counts. `request-metrics.js` publishes only
  `http.server.requests`, and `external-call-metrics.js` counts nothing
  per request.
- Its HTTP choke point is `requestDependency(call, url, init)`
  (`src/server/app/services/http/request-dependency.js`), which every
  client calls. Its `RefusedCallError` is constructed differently, and
  this is the agreed difference between the twins:

  |                 | animals-frontend                                                                                                                                                 | ins-frontend                                                                                                                                                                                                                                                                        |
  | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Constructor     | `new RefusedCallError({ dependency, operation, action }, response)`                                                                                              | `new RefusedCallError({ dependency, operation }, response, body = {})`                                                                                                                                                                                                              |
  | Action in words | `action`, else the operation id read as words                                                                                                                    | always the operation id read as words, since no ins call needs another                                                                                                                                                                                                              |
  | Message         | `<dependency> refused to <action>: <status> <status text>`                                                                                                       | `<dependency> refused to <operation in words>: <status>[ <status text>]`, then ` - <reason>` when the problem body gives one (its `detail`, else `message`, else `title`) that is not the status text again, such as `address-book refused to get address: 404 - Address not found` |
  | Problem body    | not kept; a caller adds what it needs to the error itself (`Object.assign` of `url` in `reference-data/request.js`, `error.field` in `document-uploads/stub.js`) | kept as `error.body`, because the address and transporter forms show the address book's validation errors from it                                                                                                                                                                   |

  When animals next needs a refusal's body, it takes the same third
  `body` parameter and reason in its message, and drops the properties
  its callers attach, rather than ins-frontend gaining animals' shape.
  Its dependencies:

  | Dependency       | Choke point                                                                                                                                                                                                                                                                                              | Operations                                                                                                                                                                                      |
  | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `address-book`   | `requestAddressBook(operation, organisationId, url, request)` (`src/server/app/services/address-book-request.js`)                                                                                                                                                                                        | `list-addresses`, `get-address`, `create-address`, `update-address`, `delete-address`, `list-transporters`, `get-transporter`, `create-transporter`, `update-transporter`, `delete-transporter` |
  | `ins-backend`    | `requestDependency` in `ins-backend/client.js` and `address-lookup/client.js`                                                                                                                                                                                                                            | `list-notifications`, `lookup-address`                                                                                                                                                          |
  | `reference-data` | `requestDependency` in `countries/client.js`                                                                                                                                                                                                                                                             | `get-countries`                                                                                                                                                                                 |
  | `defra-id`       | `measureExternalCall` around each Wreck call (`src/auth/get-oidc-config.js`, `verify-token.js`, `refresh-tokens.js`), with the descriptors from `callsFor` in `src/auth/identity-providers.js`; the token exchange started in `src/auth/bell-options.js` and recorded by `src/server/auth/controller.js` | `openid-configuration`, `jwks`, `token-exchange`, `token-refresh`                                                                                                                               |
  | `idm`            | the same files, for the hidden IDM sign-in served only when `IDM_OIDC_CONFIGURATION_URL` is set; its token exchange is recorded by `src/server/auth/idm-sign-in.js`                                                                                                                                      | `openid-configuration`, `jwks`, `token-exchange`                                                                                                                                                |

- `src/auth/get-permissions.js` simulates its RPS and Siti Agri calls with
  mock data and makes no network call, so it is not a dependency.
- Its service tests fake the network with nock (`real-mode.js`), not
  `vitest-fetch-mock`, so `dependency-operations.test.js` answers every
  method at each dependency's base URL with nock.
- `request-metrics.test.js` also boots the service's own server and sees
  a page request published, which turns red if `server.js` does not
  register `requestMetrics`. The two reference frontends have no such
  test.
- Its route table, booted in stub mode: 32 routes (21 GET, 11 POST), 29
  page routes in 18 areas.
