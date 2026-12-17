# Pino Logging — Best Practices

Project baseline: Pino with `@elastic/ecs-pino-format` for ECS output, `hapi-pino` plugin, `@defra/hapi-tracing` for trace ID propagation. Used in `trade-imports-animals-frontend`, `trade-imports-plants-frontend`, `trade-imports-ins-frontend`, `trade-imports-ins-administration` and `trade-imports-routing-proxy`.

---

## 1. Why Pino

Performance benchmarks (from Pino docs):

| Logger  | Time (basic string log) |
| ------- | ----------------------- |
| Pino    | ~115ms                  |
| Winston | ~270ms                  |
| Bunyan  | ~377ms                  |

Pino serialises directly to JSON and writes to a stream. It avoids the overhead of Winston's transport abstraction and Bunyan's circular-reference handling.

**Never use `console.log`** in a deployed service. It:

- Has no log levels
- Produces unstructured output that can't be parsed by log aggregators
- Has no redaction
- Has no context binding

---

## 2. Creating a logger

```js
import pino from 'pino'
import ecsFormat from '@elastic/ecs-pino-format'

// Production (ECS format, no transport)
const logger = pino({
  ...ecsFormat({ serviceName: 'trade-imports-animals-frontend' }),
  level: process.env.LOG_LEVEL ?? 'info',
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers'],
    remove: true // remove field entirely rather than replacing with [Redacted]
  }
})

// Local dev (human-readable)
const logger = pino({
  level: 'debug',
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'HH:MM:ss',
      ignore: 'pid,hostname'
    }
  }
})
```

Switch format by environment:

```js
const isLocal = process.env.NODE_ENV === 'development'

export const createLogger = () =>
  pino(
    isLocal
      ? {
          level: 'debug',
          transport: { target: 'pino-pretty', options: { colorize: true } }
        }
      : {
          ...ecsFormat({ serviceName: 'trade-imports-animals-frontend' }),
          level: process.env.LOG_LEVEL ?? 'info',
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'res.headers'
            ],
            remove: true
          }
        }
  )
```

---

## 3. Log levels

| Level   | When to use                                                  |
| ------- | ------------------------------------------------------------ |
| `trace` | Very fine-grained detail — never in production               |
| `debug` | Diagnostic detail for troubleshooting                        |
| `info`  | Normal operations — default production level                 |
| `warn`  | Unexpected but handled (e.g. fallback used, retry succeeded) |
| `error` | Operation failed, needs attention                            |
| `fatal` | Process-ending failure                                       |

Set production level to `info`. Only enable `debug` behind an environment variable:

```js
level: process.env.LOG_LEVEL ?? 'info'
```

---

## 4. Structured logging — core pattern

Log an **object of fields CDP keeps** first, then a **fixed message**.

CDP's OpenSearch pipeline keeps only the fields it lists and drops any other field without an error. [`../logging.md`](../logging.md) says which field holds which context. The message is fixed text with no value in it. The journey id goes in `event.reference` and the refusal reason in `event.reason` through `eventFields`, the organisation and every other value in `tenant` through `tenantFields` (`tenant.id`, and the rest as `name value, name value` in `tenant.message`), the user in `user.id` through `userFields`, and a dependency's status through `responseStatusFields`. All are in `src/server/common/helpers/logging/log-fields.js`. Spread them into one object: `mergeLineFields` joins an `http` or `url` object a line already has.

`eventFields` takes the reference under a different key in each service: `journeyId` in `trade-imports-animals-frontend` and `trade-imports-plants-frontend`, and `notificationReference` in `trade-imports-ins-frontend` and `trade-imports-ins-administration`. `trade-imports-routing-proxy` has no `eventFields` or `userFields`. The examples in this guide use `journeyId`.

The animals and plants frontends also have `journeyLogArguments(values, message)` in `src/server/common/helpers/logging/journey-log-arguments.js`. It returns `[fields, message]` for one journey line: `journeyId` and `reason` go to `event` through `eventFields`, `organisationId` to `tenant.id` and every other key to `tenant.message` through `tenantFields`, and `err` with its status through `responseStatusFields`, unless `isErrorLogged(err)` says the error was already logged where it was raised. The other three services have no such helper. Their catch-all logs `{ err, ...responseStatusFields(statusCode) }` directly, with `err` as `response.data?.cause ?? response` in `trade-imports-ins-frontend` and `response` in `trade-imports-ins-administration` and `trade-imports-routing-proxy`.

```js
// Correct — kept by CDP, searchable by field and by fixed message
request.logger.info(
  eventFields({ journeyId: referenceNumber }),
  'Notification saved'
)
request.logger.error(
  { err, ...eventFields({ journeyId: referenceNumber }) },
  'Failed to save notification'
)

// Wrong — CDP drops journeyId and referenceNumber
logger.info({ journeyId, referenceNumber }, 'Notification saved')

// Wrong — values in the message, so no two lines group together
logger.info('Notification ' + referenceNumber + ' saved by ' + userId)
```

Full request lifecycle example:

```js
server.route({
  method: 'POST',
  path: '/notifications/{journeyId}',
  handler: async (request, h) => {
    const { journeyId } = request.params

    try {
      await notificationClient.save(request, journeyId)
      request.logger.info(eventFields({ journeyId }), 'Notification saved')
      return h.redirect('/confirmation')
    } catch (err) {
      request.logger.error(
        { err, ...eventFields({ journeyId }) },
        'Failed to save notification'
      )
      return h.redirect('/error')
    }
  }
})
```

---

## 4a. What to log

Logging fails here more often by silence than by noise. Support must be able to answer "what happened to this notification, and why?" from the logs alone.

**Every branch that changes an outcome logs once.** An outcome-changing branch is a refusal, a redirect away from the page asked for, a retry, a fallback, or a state switch. Log it at the branch that decides, once. Do not log the same decision again further up. A caller that decides something of its own about an error already logged, such as the error page or a save fallback after a refused backend call, logs its decision without `err`, so the error is written once. Which line writes `err` for a failed call is in [`LOGGING.md`](../../../.claude/skills/service-observability/references/LOGGING.md) → "Every other line".

**Carry the ids support searches by.** At least one of these, whichever the code has:

| Id                      | Where it goes                                                          |
| ----------------------- | ---------------------------------------------------------------------- |
| Journey                 | `event.reference`, through `eventFields`                        |
| Why it was refused      | `event.reason`, through `eventFields`                           |
| Request                 | `http.request.id` and `trace.id`, set on every line by the mixin       |
| Organisation            | `tenant.id`, through `tenantFields({ organisationId })`                |
| User                    | `user.id`, through `userFields`                                        |
| A dependency's status   | `http.response.status_code`, through `responseStatusFields`            |
| An upload, the thing decided about | `tenant.message`, through `tenantFields`, for example `uploadId`, `portCode` |

If the branch does not have the id in scope, pass it in. Do not log without it.

**Never a field of its own.** CDP drops every field outside its schema, such as `journeyId`, `organisationId` or `route`, without an error. A `trade-imports-animals-frontend`, `trade-imports-plants-frontend` or `trade-imports-ins-frontend` test that records a line with such a field fails: `cdpCheckedRecordingLogger` and `recordCdpCheckedLines` (`src/server/common/test-helpers/ecs-log-lines.js`; plants names them `recordingLogger` and `recordEcsLogLines`) run every line through CDP's own pipeline (`@defra/cdp-log-pipeline`) and reject a dropped path (other than `event.dataset`) or a repeated top-level key. `trade-imports-ins-administration` and `trade-imports-routing-proxy` keep that helper at `test-helpers/ecs-log-lines.js`. Where each value goes is in [`../logging.md`](../logging.md).

**Log the error as `{ err }`.** Never a template string. The `err` serialiser keeps the type, the stack and the `cause` chain. `err.message` alone drops them. The rule, and its one exception for a failure that is rethrown and logged in full where it is handled, is the "Log the throwable" bullet in [`code-quality.md`](../../../.claude/rules/code-quality.md) "Logging and errors".

**No bodies.** Never log a request or response body, at any level, apart from the excerpt below. Log the status, the size or the field names instead. A body may hold personal data, and it buries the line support needs. If a body is the only way to tell two failures apart, log a bounded excerpt that holds no personal data, at `warn`, on the failure path only ([`../logging.md`](../logging.md) Rule 6).

**Pick the level by who must act.** `warn` for a handled fallback or retry, and for another service refusing what this one accepted, such as the backend rejecting a form the frontend validated: the two sides' rules have drifted. `error` for a failure someone must look at. `info` for an expected refusal, such as a not-found, a dead link or a refused return address.

**Do not log a user's own input errors.** A field the user left blank or mistyped, shown back to them on the form, is the page doing its job. Logging it buries the lines support needs and risks writing personal data.

### Bad and good

**A silent retry.** A client that retries a backend connection that never opened, and says nothing, hides the cost. When the stack is slow, support cannot tell that every page is paying for a retry. `backendFetch` in the animals and plants frontends logs the retry as below: the connection error as `err` and the operation in `event.action` through `externalCallAction`, under a fixed message.

```js
// Bad
} catch (error) {
  if (!isConnectError(error)) {
    throw error
  }
  return fetchOnce(url, init)
}

// Good
} catch (error) {
  if (!isConnectError(error)) {
    throw error
  }
  logger.warn(
    {
      err: error,
      event: {
        action: externalCallAction({
          dependency: BACKEND_DEPENDENCY,
          operation
        })
      }
    },
    'Backend connection did not open, retrying once'
  )
  return fetchOnce(url, init)
}
```

**A failure with no cause.** The Java external-call metrics (`ExternalCallMetrics.java`) log "failure in 5 ms" and drop the error. Support sees that a call failed, but not whether it was a timeout, a refusal or a 500. The same mistake in pino:

```js
// Bad
logger.warn({ integration, durationMs }, 'External call failed')
```

Good: the house external-call line, which carries the cause as `error` and the status as `http.response.status_code`. Its fields are listed once, in [`service-observability/references/LOGGING.md`](../../../.claude/skills/service-observability/references/LOGGING.md) → "The line"; the Node form is in [`references/NODE.md`](../../../.claude/skills/service-observability/references/NODE.md) → "The log line".

**A warning without the thing it warns about.** A Java port-type fallback (`PortType`) warns inside the enum, where the port code is not in scope, so the line cannot say which port. Log where the code is in scope, or pass the code in. In pino:

```js
// Bad
logger.warn('Unknown port type, using default')

// Good
logger.warn(
  { ...eventFields({ journeyId }), ...tenantFields({ portCode }) },
  'Unknown port type, using default'
)
```

**A message that hides the error.**

```js
// Bad
request.logger.error(`Failed to save notification: ${err.message}`)

// Good
request.logger.error(
  { err, ...eventFields({ journeyId }) },
  'Failed to save notification'
)
```

When you add a `catch`, a retry or a fallback, answer two questions before you finish: which line logs it, and which ids does that line carry?

---

## 5. Child loggers

Child loggers **bind fields** to every subsequent log call. A bound field is written on every line, so it must be on CDP's schema too:

```js
// Good — a schema field
const log = logger.child({ server: { address: 'redis:6379' } })
log.warn('Redis is unavailable')
// → { "server": { "address": "redis:6379" }, "message": "Redis is unavailable", ... }

// Bad — CDP drops module from every line
const log = logger.child({ module: 'notification-client' })
```

With `hapi-pino`, `request.logger` is **already a child logger**. The request fields `url.path`, `http.request.method` and `http.request.id` reach every line through the logger's mixin (section 9), as does `trace.id`. Always use `request.logger` inside route handlers:

```js
handler: async (request, h) => {
  // Use request.logger — not the module-level logger
  request.logger.info(eventFields({ journeyId }), 'Processing')
}
```

Use `server.logger` inside plugin registration code (outside request context).

---

## 6. Serialisers

Serialisers transform objects before logging — critical for `Error` objects:

```js
import pino from 'pino'

pino({
  serializers: {
    req: pino.stdSerializers.req, // captures method, url, headers
    res: pino.stdSerializers.res, // captures statusCode, headers
    err: pino.stdSerializers.err // captures message, type, stack
  }
})
```

What `pino.stdSerializers.err` captures:

```js
// Error object
new Error('Something failed')

// Serialised as:
{
  "type": "Error",
  "message": "Something failed",
  "stack": "Error: Something failed\n    at ..."
}
```

Custom serialiser example:

```js
serializers: {
  user: (user) => ({
    id: user.id
    // omit name, email — PII
  })
}
```

---

## 7. Redaction

This project's production redact config:

```js
redact: {
  paths: [
    'req.headers.authorization',  // bearer tokens
    'req.headers.cookie',         // session cookies
    'res.headers'                 // response headers (may include Set-Cookie)
  ],
  remove: true  // delete the field entirely
}
```

Additional patterns:

```js
// Replace with [Redacted] (default behaviour without remove)
redact: ['req.headers.authorization', '*.password']

// Wildcard — redact password at any depth
redact: { paths: ['*.password', '*.token'], remove: true }

// Array items
redact: ['users[*].password']
```

Never log: JWT tokens, session IDs, passwords, National Insurance numbers, dates of birth, addresses.

---

## 8. ECS format (`@elastic/ecs-pino-format`)

ECS (Elastic Common Schema) is required by Defra CDP for log aggregation.

```js
import ecsFormat from '@elastic/ecs-pino-format'

const logger = pino(
  ecsFormat({
    convertReqRes: true // automatically serialise req/res using ECS fields
  })
)
```

ECS field mapping:

| Pino field       | ECS field                   |
| ---------------- | --------------------------- |
| `time`           | `@timestamp`                |
| `level`          | `log.level`                 |
| `msg`            | `message`                   |
| `err.message`    | `error.message`             |
| `err.stack`      | `error.stack_trace`         |
| `err.type`       | `error.type`                |
| `req.method`     | `http.request.method`       |
| `req.url`        | `url.path`                  |
| `res.statusCode` | `http.response.status_code` |

Always use ECS format in deployed environments. Use `pino-pretty` only for local development — it's too slow for production and breaks log parsing.

---

## 9. hapi-pino integration

hapi-pino's defaults write fields CDP drops: it binds the whole request as `req` to every `request.logger` line, writes `res` and `tags`, and logs `server.info` on start. The frontends register it like this (`src/server/common/helpers/logging/request-logger.js`):

```js
import hapiPino from 'hapi-pino'

const requestFields = (request) => ({
  url: { path: request.path },
  http: {
    request: {
      method: request.method.toUpperCase(),
      id: request.info.id
    }
  }
})

await server.register({
  plugin: hapiPino,
  options: {
    instance: createLogger(),
    ignoreFunc: pathToIgnore,
    logEvents: ['response', 'request-error'],
    getChildBindings: () => ({}),
    customRequestCompleteMessage: () => 'Request completed',
    customRequestErrorMessage: () => 'Request failed'
  }
})

server.ext('onRequest', (request, h) => {
  recordRequestLogFields(request.logger, requestFields(request))
  return h.continue
})
```

- `instance` makes hapi-pino write through the service's own logger, so its lines take the same ECS formatter and the tests can record them.
- The request fields are nested, because CDP drops the flat `http.request.method` key. They are not bindings: a binding is written as its own chunk, and the completed request's `http.response` would replace a nested `http` binding. An `onRequest` step records them against the request's logger, and the logger's `mixin` reads them onto every line, with `mixinMergeStrategy` joining them with the `http` the line already has (`mergeLineFields`).
- The two messages are fixed text, so every completed request and every failed one reads the same.
- The formatter in `logger-options.js` writes the completed request's `res` as `http.response.status_code` and leaves `responseTime` for CDP to rename to `http.response.response_time`. It leaves out `tags`.
- `logEvents` leaves out hapi-pino's server started and stopped lines, whose `server.info` fields are off the schema. The service logs its own start and stop instead: `start-server.js` logs `Server started successfully` after `server.start()`, and `Server stopped` from an `onPostStop` extension.

Inside route handlers:

```js
handler: async (request, h) => {
  // url.path, http.request.method, http.request.id and trace.id come from the logger's mixin
  request.logger.info(eventFields({ journeyId }), 'Handler called')
  request.logger.error(
    { err, ...eventFields({ journeyId }) },
    'Handler failed'
  )
}
```

`server.logger` for use in plugins (outside request lifecycle):

```js
register: async (server, options) => {
  server.logger.info('Auth plugin registered')
}
```

---

## 10. Trace ID propagation via `@defra/hapi-tracing`

The `@defra/hapi-tracing` plugin reads the `x-cdp-request-id` request header and binds it to every log in that request's context:

```js
import { createTracing } from '@defra/hapi-tracing'

await server.register({
  plugin: createTracing,
  options: { tracingHeader: 'x-cdp-request-id' }
})
```

Every line will then include `trace.id`, which the logger's mixin reads from it. Propagate the header to downstream services:

```js
const response = await fetch(backendUrl, {
  headers: {
    'x-cdp-request-id': request.info.id,
    'Content-Type': 'application/json'
  }
})
```

---

## 11. Error logging — correct pattern

```js
// Correct — pass Error as `err` key so the serialiser handles it
request.logger.error(
  { err, ...eventFields({ journeyId }) },
  'Failed to fetch notification'
)
// Logs: { "error": { "type": "Error", "message": "...", "stack_trace": "..." }, "event": { "reference": "..." }, "message": "Failed to fetch notification" }

// Wrong — loses stack trace and type
logger.error(err.message) // just a string — no stack trace
logger.error(`Failed: ${err.message}`) // same problem
logger.error(err) // Pino passes as first arg without err serialiser key
logger.error({ message: err.message }) // doesn't trigger err serialiser
```

Always use `{ err }` as the property name — this is what `pino.stdSerializers.err` keyed on `err` will pick up. The house external-call line is the one exception: it carries the cause as `error`, as [`service-observability/references/LOGGING.md`](../../../.claude/skills/service-observability/references/LOGGING.md) → "The line" says.

---

## 12. Defra CDP conventions

1. **ECS format in all deployed environments** — parse errors in the log aggregator break alerting
2. **Suppress health check endpoints** — hapi-pino's `ignoreFunc` skips the health paths (section 9)
3. **Include trace ID** — via `@defra/hapi-tracing`, propagate to all downstream calls
4. **Production level: `info`** — never deploy with `debug` or `trace`
5. **No `console.log`** — configure ESLint `no-console` rule
6. **Service name through `ecsFormat`** — `ecsFormat({ serviceName: 'trade-imports-animals-frontend' })` writes `service.name` on every line; a `base: { service }` would write a top-level `service` text CDP drops
7. **Schema fields over strings** — every field a line carries is one `docs/best-practices/logging.md` maps, under a fixed message, and every other value goes in `tenant.message` through `tenantFields` (section 4)

---

## 13. Transports

**Local development:**

```js
transport: {
  target: 'pino-pretty',
  options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' }
}
```

**Production:** no transport — raw JSON output, fastest path:

```js
// No transport option — writes JSON directly to stdout
const logger = pino(ecsFormat({ serviceName: 'trade-imports-animals-frontend' }))
```

**Multiple targets** (e.g. different levels to different destinations):

```js
transport: {
  targets: [
    { target: 'pino-pretty', level: 'debug', options: { colorize: true } },
    { target: '@elastic/ecs-pino-transport', level: 'warn', options: { ... } }
  ]
}
```

---

## 14. Async destinations

```js
import pino from 'pino'

// Async stdout — faster for high-throughput services
const dest = pino.destination({ dest: 1, sync: false })
const logger = pino({ level: 'info' }, dest)

// Must flush on graceful shutdown
process.on('SIGTERM', () => {
  logger.flush()
  process.exit(0)
})

process.on('uncaughtException', (err) => {
  logger.error({ err }, 'Uncaught exception')
  logger.flush()
  process.exit(1)
})
```

Do **not** use async destinations in Lambda or short-lived processes — the process may exit before the buffer flushes.

---

## 15. Common mistakes

**1. String concatenation instead of structured object**

```js
// Wrong
logger.info('Saving notification ' + referenceNumber + ' for user ' + userId)
// Wrong — CDP drops both fields
logger.info({ referenceNumber, userId }, 'Saving notification')
// Correct
logger.info(
  { ...userFields({ userId }), ...eventFields({ journeyId: referenceNumber }) },
  'Saving notification'
)
```

**2. Logging errors without `err` key**

```js
// Wrong — loses stack trace
logger.error('Failed: ' + err.message)
logger.error({ message: err.message })
// Correct
logger.error(
  { err, ...eventFields({ journeyId }) },
  'Failed to save notification'
)
```

**3. Using `console.log`**

```js
// Wrong
console.log('Server started on port', port)
// Correct
logger.info(tenantFields({ port }), 'Server started')
```

**4. Logging sensitive fields without redaction**

```js
// Wrong — logs bearer token, and CDP drops headers anyway
logger.info({ headers: request.headers }, 'Request received')
// Correct — the request fields come from the logger's mixin
request.logger.info('Request received')
```

**5. Creating a new logger per request**

```js
// Wrong — expensive, and its lines miss the request fields the mixin adds
handler: async (request, h) => {
  const logger = pino()  // new logger per request
}
// Correct — use request.logger, whose lines carry the request fields from the mixin
handler: async (request, h) => {
  request.logger.info(eventFields({ journeyId }), 'Handler called')
}
```

**6. Using `error` level for expected/handled cases**

```js
// Wrong — 404s are expected, not errors
logger.error(eventFields({ journeyId }), 'Notification not found')
// Correct
logger.info(
  eventFields({ journeyId, reason: 'not-found' }),
  'Notification not found — returning 404'
)
```

**7. Not naming the service**

```js
// Wrong — can't tell which service this log came from
const logger = pino()
// Correct — ecsFormat writes service.name on every line
const logger = pino(ecsFormat({ serviceName: 'trade-imports-animals-frontend' }))
```

**8. Using `pino-pretty` in production**

```js
// Wrong — slow, breaks ECS parsing
transport: {
  target: 'pino-pretty'
}
// Correct — no transport in production
```

**9. Not flushing async destination on shutdown**

```js
// Wrong — last logs may be lost
process.on('SIGTERM', () => process.exit(0))
// Correct
process.on('SIGTERM', () => {
  logger.flush()
  process.exit(0)
})
```

**10. Dynamic message strings**

```js
// Wrong — no fixed text to group logs by
logger.info(`User ${userId} performed ${action} on ${entity}`)
// Wrong — CDP drops userId, action and entity
logger.info({ userId, action, entity }, 'User performed action')
// Correct — fixed message, the values in mapped fields
logger.info({ ...userFields({ userId }), ...tenantFields({ action, entity }) }, 'User performed action')
```
