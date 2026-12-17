# Best practices applicable to trade-imports-animals-frontend

Concatenated from `docs/best-practices/` at prepare-review time.
Apply these standards when reviewing files in this repo.


---

## Source: `docs/best-practices/playwright/BEST_PRACTICES.md`

# Playwright Best Practices

**Golden rule:** design tests for simplicity. A spec reads like the page it tests, not like a logic puzzle.

These rules apply to every spec in `trade-imports-ins-tests`. Its domains, and the words used here, are defined in [Test and spec vocabulary](../../testing/test-and-spec-vocabulary.md). Each domain has one directory per test type (`e2e`, `a11y`, `security`). For layout, fixtures, locators and config, see [`node/playwright.md`](../node/playwright.md).

## Test design

### Arrange, act, assert

Keep the three parts in that order, separated by a blank line.

```typescript
test('shows an error summary when submitted unconfirmed', async ({ pages, animalsPages }) => {
  await animalsPages.declaration.continueButton.click();

  await expect(pages.page.getByRole('heading', { name: 'There is a problem' })).toBeVisible();
});
```

### A title states what the assertions prove

Read the assertions, then write the title. If the title says "submitted", the test must assert a submitted state.

```typescript
// Bad: the body checks one heading
test('checkout test', ...)
test('declaration works end to end', ...)

// Good
test('shows an error summary when submitted unconfirmed', ...)
```

No ticket keys, backlog or acceptance-criteria ids, release names or session words in titles, describe blocks or comments. No history: no "after the change", no `REMOVED_*` constants. A test that proves something was removed asserts the exact text that is there now.

A test must fail without the change it covers.

### Keep specs flat

No conditionals in a spec. If a spec needs a branch, it is two tests.

## Reaching the page under test

A spec reaches its page through a `to*` method on its domain's journey flow, in `flows/<domain>/journey.ts`. The fixture is `animalsJourney` or `plantsJourney`. A domain with no journey flow yet gets one the first time two specs share a route to a page; the admin domains use the `adminNavigation` flow.

```typescript
// Bad: the spec walks the journey itself
test.beforeEach(async ({ animalsPages }) => {
  await animalsPages.dashboard.open();
  await animalsPages.dashboard.btnCreateNewNotification.click();
  await animalsPages.originOfImport.heading.waitFor();
});

// Good
test.beforeEach(async ({ animalsJourney }) => {
  await animalsJourney.toOriginOfImport();
});
```

A sequence of steps used by two specs becomes a `to*` method on the journey flow, and the local copies are deleted in the same change.

```typescript
// Bad: the same helper written into arrival.spec.ts and overview-task-return.spec.ts
const toArrivalStatus = async (plantsJourney: PlantsJourney): Promise<string> => {
  const reference = await plantsJourney.startNotification();
  await plantsJourney.chooseCommodityType(PLANTS_FOR_PLANTING);
  await plantsJourney.addCommodityLine(PLANTS_FOR_PLANTING, plantsLine);
  await plantsJourney.toOrigin();
  await plantsJourney.toArrivalStatus(GERMANY);
  return reference;
};

// Good: one method on PlantsJourney, both specs call it, both local copies deleted
const reference = await plantsJourney.toPlantsForPlantingArrivalStatus(GERMANY);
```

A `to*` method ends by waiting for the target page's heading, so the spec starts on a loaded page.

Methods that answer a page (`fillOriginOfImport`, `answerArrivalStatus`) live on the same flow. Locators live on page objects under `page-objects/<domain>/`. Assertions stay in specs.

## When to seed

A journey test's value is the clicks: navigation, task-list progress, and what the user picked carrying through. Seeding a journey test keeps its name and loses its coverage.

Keep a test in the browser when its title, describe block or purpose is about:

- the journey, or the order of pages
- a lifecycle step: submit, amend, resubmit, cancel
- answers being saved and shown again
- what the user picked carrying through to later pages
- hub or task-list state between sections

Seed only when the journey is set-up for a different assertion: one page, one transition, one error message.

```typescript
// Good: the declaration page's own behaviour, reached from a seeded draft
test.beforeEach(async ({ animalsSeededJourney, animalsPages }) => {
  const referenceNumber = await animalsSeededJourney.createDraftNotification();
  await animalsSeededJourney.resumeInUi(referenceNumber, animalsPages.notificationView);
  await animalsPages.notificationView.continueButton.click();
  await animalsPages.declaration.heading.waitFor();
});
```

- Seed through the frontend's own save-and-continue routes (`AnimalsSeededJourney`), never by writing to the backend or the database. Only the frontend writes the full record the UI reads back.
- A seeded draft or submission carries only the mandatory answers, as `submitNotification()` does. Pass `ALL_ANSWERS_WITHOUT_DOCUMENT` when the test needs the optional ones. Never type the answers in the test: read them from the answer sets in `domain/animals/constants/journey-options.ts`.
- When unsure, keep the test in the browser and say so in the pull request.
- Never seed for speed. A slow journey test is coverage worth keeping.
- A test behaves the same on the local stack and on CDP. No flag that seeds on one environment and clicks through on the other.

## Test data is copied, never invented

Seeded state must be indistinguishable from state a user creates through the UI. Invented values break pages that read them back and make tests assert things a real user cannot produce.

- One seed step per page. Each step posts exactly the fields that page's save-and-continue posts. Steps compose in page order to reach any journey state, as in `flows/animals/seed-form-steps.ts`.
- Values come from the data the frontend itself serves. Copy canned entries verbatim; do not write lookalikes.
- Reference lists (countries, ports) are copies of a real call to the service the frontend uses, as in `resources/reference-data/`. Prefer fetching from the running service over a copy that can drift.
- Seeded answers stay in step with the answers the journey flow clicks. `api-seed-parity.spec.ts` compares the two.
- No Faker for a value the frontend serves or a picker chooses. Faker may only pick which canned entry to use, or fill a field a user types freely, such as an internal reference.

```typescript
// Bad: an address that no picker on the page can produce
const consignor = { name: faker.company.name(), postcode: faker.location.zipCode() };

// Good: the record the address book serves, by its real name
consignor: 'Astra Rosales',
```

## Locators

Use role-based and label-based locators. See [`node/playwright.md` §4](../node/playwright.md#4-locators--preferred-approach) for the order of preference and GOV.UK Frontend patterns.

Avoid CSS class selectors (`.govuk-button`), XPath and generated ids.

A page-object accessor returns what its name says. `options` means every rendered option, and a spec asserts that whole list.

## Assertions

### Use web-first assertions

```typescript
// Bad: no retry
expect(await page.getByText('Success').isVisible()).toBe(true);

// Good
await expect(page.getByText('Success')).toBeVisible();
```

For state outside the DOM, use `expect.poll`:

```typescript
await expect.poll(() => collection.countDocuments({ referenceNumber }), { timeout: timeouts.short }).toBe(1);
```

### Assert the whole rendered list

When a test lists the options of a `<select>` or any rendered list, assert every item the page renders, in order: the select text, any divider, then the real options. Do not hide a divider with `option:not([disabled])` or filter it out in a page object. The full list catches a divider being removed by accident.

```typescript
// Bad
const options = page.locator('option:not([disabled])');

// Good
await expect(portOfEntry.options).toHaveText(['Select a port', 'Dover', '──────────', 'Felixstowe', 'Heathrow']);
```

The same applies to unit and component tests whose output includes visual decoration.

### No measured geometry

Do not assert on element positions, heights or spacing with a tolerance. A tolerance turns a design opinion into a magic number that stays red after a correct fix, or green over a real defect.

- Appearance belongs in a `@visual` baseline: one image, reviewed by a person, nothing to tune.
- A true-or-false layout check is fine. For example, no horizontal overflow: `scrollWidth > clientWidth`.

If you find yourself choosing a tolerance, use a baseline instead.

### Fixing a flaky assertion keeps its intent

When an assertion is flaky because it does not wait, replace it with the waiting form of the same check. Do not delete it because a later assertion happens to cover it.

```typescript
// Flaky: does not wait for the rows to render
expect(await rows.count()).toBeGreaterThan(4);

// Good: the same rule, waiting
await expect.poll(() => rows.count()).toBeGreaterThan(4);
```

Deleting the flaky line also stops the flake, but the rule "at least five rows" is then stated nowhere.

Delete an assertion only when it checks nothing, for example a precondition the next line already needs.

## Waiting

Actions such as `click()` and `fill()` wait on their own. When you need to wait, wait for a condition:

```typescript
await page.waitForURL('**/declaration');
await expect(animalsPages.declaration.heading).toBeVisible();
```

Never use `page.waitForTimeout()`.

Never raise a timeout to cure tests that queue behind each other. Find what is slow and fix that. Raising one budget is right only for a test that is slow on purpose on the real environment, through its own `test.setTimeout`.

## Running and diagnosing

### Always run E2E when the work calls for it

Never skip E2E because the change is "test-only", "a pure refactor" or "slow". E2E exists to catch the safe-looking change that is not. The suite is quick: do not hedge about its runtime or offer it as optional.

Run the standard script from the tests repo, against a running stack, and send the output to a file:

```bash
npm --prefix repos/trade-imports-ins-tests run test:docker-compose > /tmp/e2e-run.log 2>&1
```

Use `test:docker-compose:<domain>` for one domain. The script list is in [`node/playwright.md` §12](../node/playwright.md#12-how-tests-run-in-this-project), and the tags and what each one selects are in [`node/playwright.md` §1](../node/playwright.md#1-project-structure). To run what a repo's pull request runs, look up its entry in [`config/e2e-tests-pr-scope.json`](../../../config/e2e-tests-pr-scope.json).

### Diagnose from the test results, not the console

When a test fails, read the files Playwright saves under `test-results/`:

- `test-results/*/error-context.md`: the failed assertion and the page's accessibility tree at the moment it failed
- `test-results/*/test-failed-1.png`: a screenshot of that moment
- `test-results/*/trace.zip`: the trace, when the run retried

Do not diagnose from the last lines of the console output. They lose the assertion detail and element state.

### Run ported specs against the live app

When you port specs from one version of a UI to another, for example when resolving a merge, run each ported spec and each spec that uses a page object you touched against the running app before you report it done. Run them one at a time:

```bash
npm --prefix repos/trade-imports-ins-tests run test:docker-compose -- tests/animals/e2e/pages/origin.spec.ts --workers=1
```

Adapt locators from the failure's `error-context.md` and the frontend's source, never from the old specs. Locators copied from the old UI look right and fail together.

### Keep coverage on the real environment

E2E stability work removes causes of flakiness. Speed is a side effect, never the goal.

- Do not tag a test `@compose` to keep it off CDP, cut its iterations, or replace it with a unit test because it is slow there. Give it its own `test.setTimeout`.
- Name the cause of flakiness each change removes. A change that only makes the suite faster is not a stability fix.
- Fixing the worst flaky test does not make a suite green; it shows the next cause.

### Worker count

`PLAYWRIGHT_WORKERS` sets how many browsers run at once. On the local stack, 16 workers against one frontend is the measured ceiling: 32 workers took no less time. The frontend is the bottleneck, so more workers only queue. Raise it only if the frontend gains real concurrency, and re-measure.

## Common review flags

| Issue | Problem |
|-------|---------|
| `waitForTimeout()` | Slow and flaky |
| A raised timeout to fix queueing | Hides the slow service |
| CSS class selectors | Break on styling |
| `isVisible()` inside `expect()` | No retry |
| A test that depends on another test | Breaks isolation |
| A spec that walks to its page step by step | Use or add a journey `to*` method |
| The same step sequence in two specs | Move it to a `to*` method |
| A journey, lifecycle or persistence test that seeds | Loses the coverage its title claims |
| Seeding by writing to the backend or database | State the UI never produces |
| Faker or invented values | Data a user cannot produce |
| A locator that filters out rendered items | Hides what the page shows |
| Geometry asserted with a tolerance | Use a `@visual` baseline |
| A flaky assertion deleted rather than made to wait | Loses the rule it stated |
| A slow CDP test tagged `@compose` | Drops real-environment coverage |
| Assertions in page objects or flows | Hides intent |
| Missing `await` | Silent failures |
| A title that claims more than the assertions prove | Misleads the reader |
| Ticket keys, ids or history in titles or comments | Meaningless to the next reader |
| Conditionals in a spec | Hides intent; write two tests |
| Signing in inside every test | Slow; the fixtures reuse the session |

---

## Source: `docs/best-practices/node/hapi.md`

# Hapi.js — Best Practices

Project baseline: `@hapi/hapi` 21.4.x, Node >= 26, ESM modules throughout. Used in `trade-imports-animals-frontend` and `trade-imports-ins-administration`.

---

## 1. Server creation and configuration

```js
// src/server/server.js
import Hapi from '@hapi/hapi'
import { config } from '../config/config.js'

export const createServer = async () => {
  const server = Hapi.server({
    host: '0.0.0.0',
    port: config.get('port'),
    router: {
      stripTrailingSlash: true
    },
    routes: {
      security: {
        hsts: true,
        xss: 'enabled',
        noOpen: true,
        noSniff: true,
        referrer: false
      },
      validate: {
        options: {
          abortEarly: false  // report all validation errors, not just first
        }
      }
    }
  })

  await registerPlugins(server)
  return server
}

// src/index.js — start script (separate from server factory)
import { createServer } from './server/server.js'
import { logger } from './server/common/helpers/logging/logger.js'
import { tenantFields } from './server/common/helpers/logging/log-fields.js'

const server = await createServer()
await server.start()
logger.info(tenantFields({ port: server.info.port }), 'Server started')

// Graceful shutdown
process.on('SIGTERM', async () => {
  await server.stop({ timeout: 10000 })
  process.exit(0)
})
```

---

## 2. Route definition

```js
// Route config is exported from a module and spread into server.route()
// src/server/origin/index.js
import { originController } from './controller.js'

export const originRoutes = [
  {
    method: 'GET',
    path: '/origin',
    ...originController.get
  },
  {
    method: 'POST',
    path: '/origin',
    ...originController.post
  }
]
```

```js
// Register all routes
import { originRoutes } from './origin/index.js'
import { commodityRoutes } from './commodity/index.js'

server.route([
  ...originRoutes,
  ...commodityRoutes
])
```

Route object shape:

```js
{
  method: 'GET',                    // 'GET', 'POST', 'PUT', 'DELETE', '*'
  path: '/origin/{id?}',            // {param} required, {param?} optional, {path*} wildcard
  handler: async (request, h) => { ... },
  options: {
    auth: 'session',               // auth strategy name, or false to disable
    tags: ['api'],                 // for OpenAPI grouping
    description: 'Get origin',     // documentation
    validate: { ... },             // Joi validation (see section 3)
    payload: {
      maxBytes: 1048576,           // 1MB
      parse: true                  // parse JSON/form body
    },
    pre: [                         // route lifecycle prerequisites
      { method: loadNotification, assign: 'notification' }
    ]
  }
}
```

---

## 3. Validation with Joi

**Built-in route validation** — Hapi rejects the request if validation fails:

```js
import Joi from 'joi'

{
  method: 'GET',
  path: '/notifications/{referenceNumber}',
  options: {
    validate: {
      params: Joi.object({
        referenceNumber: Joi.string().pattern(/^DRAFT\.IMP\.\d{4}\.\d+$/).required()
      }),
      query: Joi.object({
        returnTo: Joi.string().valid('/check-answers', '/summary').optional()
      }),
      failAction: async (request, h, err) => {
        throw err  // re-throw so the error reaches onPreResponse
      }
    }
  },
  handler: async (request, h) => {
    const { referenceNumber } = request.params
    // ...
  }
}
```

**Every path parameter needs a format constraint.** A handler that does its own `if (!UPLOAD_ID_PATTERN.test(uploadId))` check is one accidental rename away from a 500. Push the format into `validate.params` on the route definition so Hapi rejects malformed input at the routing layer, before the handler runs.

```js
// Wrong — handler-level guard, easy to drop or get wrong
{
  method: 'GET',
  path: '/document-uploads/{uploadId}',
  handler: async (request, h) => {
    const { uploadId } = request.params
    if (!/^[a-zA-Z0-9-]+$/.test(uploadId)) throw Boom.badRequest()
    // ...
  }
}

// Correct — route-level validation
{
  method: 'GET',
  path: '/document-uploads/{uploadId}',
  options: {
    validate: {
      params: Joi.object({
        uploadId: Joi.string().pattern(/^[a-zA-Z0-9-]+$/).min(1).max(50).required()
      })
    }
  },
  handler: async (request, h) => { /* uploadId is guaranteed valid */ }
}
```

**Manual validation in handler** — for GOV.UK-style form validation with field-level errors:

```js
// src/server/origin/schema.js
import Joi from 'joi'

export const originSchema = Joi.object({
  countryCode: Joi.string().min(2).max(3).required().messages({
    'any.required': 'Select a country',
    'string.empty': 'Select a country'
  }),
  requiresRegionCode: Joi.string().valid('yes', 'no').required().messages({
    'any.required': 'Select yes or no'
  })
})
```

```js
// src/server/common/helpers/format-validation-errors.js
export const formatValidationErrors = (joiError) => {
  return Object.fromEntries(
    joiError.details.map(detail => [
      detail.context.key,
      detail.message
    ])
  )
}
```

```js
// controller.js — manual validation
import { originSchema } from './schema.js'
import { formatValidationErrors } from '../common/helpers/format-validation-errors.js'

handler: async (request, h) => {
  const { error, value } = originSchema.validate(request.payload, { abortEarly: false })

  if (error) {
    const errors = formatValidationErrors(error)
    // Re-render the form with errors
    return h.view('origin/origin', {
      ...request.payload,
      errors,
      errorList: Object.entries(errors).map(([key, text]) => ({ text, href: `#${key}` }))
    })
  }

  // Valid — proceed
  await notificationClient.save(request, value)
  return h.redirect('/commodities')
}
```

---

## 4. Lifecycle hooks

**`onPreResponse`** — the catch-all error handler. It runs for every response, including errors.

The catch-all logs a server error once, as the error and `http.response.status_code`, at `error`. It does not log a 4xx: hapi-pino's request-complete line already carries the status, and a refusal is logged with its ids where the handler decided it (see `pino-logging.md` §4a and [`../logging.md`](../logging.md)).

```js
server.ext('onPreResponse', (request, h) => {
  const { response } = request

  if (!response.isBoom) {
    return h.continue
  }

  const statusCode = response.output.statusCode

  if (statusCode >= statusCodes.internalServerError) {
    request.logger.error(
      { ...errFieldUnlessLogged(response), ...responseStatusFields(statusCode) },
      'Request failed'
    )
  }

  return h.view('shared/error', errorPageContext(request, statusCode)).code(statusCode)
})
```

Bad (`src/server/common/helpers/errors.js` in the animals frontend): two lines for one failure, the first a bare stack string with no status, the second a message built from the cause.

```js
request.logger.error(response?.stack)
const cause = response.data?.cause
if (cause) {
  request.logger.error({ err: cause }, `Caused by: ${cause.message}`)
}
```

Carry the cause on the error, not in `data`. Wrap the lower error with `{ cause }` before turning it into a Boom, and the `err` serialiser prints the whole chain in the one line:

```js
} catch (err) {
  throw Boom.boomify(new Error('Could not save notification', { cause: err }))
}
```

Other extension points:

```js
// Before authentication
server.ext('onPreAuth', (request, h) => {
  // e.g. whitelist health check routes
  return h.continue
})

// After credentials set but before route auth check
server.ext('onCredentials', (request, h) => {
  // e.g. enrich credentials with user profile
  return h.continue
})

// After auth succeeds
server.ext('onPostAuth', (request, h) => {
  return h.continue
})
```

Plugin-scoped extensions (only apply to routes registered by this plugin):

```js
register: (server, options) => {
  server.ext({
    type: 'onPreResponse',
    method: handler,
    options: { sandbox: 'plugin' }
  })
}
```

---

## 5. Plugin system

```js
// Plugin shape
const myPlugin = {
  name: 'my-plugin',
  version: '1.0.0',
  register: async (server, options) => {
    // Register routes, extensions, decorations
    server.route([...])
    server.ext('onPreResponse', ...)
    server.decorate('request', 'userId', () => null)  // per-request decorator

    server.app.mySharedState = {}  // shared state
  }
}

// Register
await server.register([
  myPlugin,
  { plugin: anotherPlugin, options: { key: 'value' } }
])
```

**Registration order matters** — auth plugins must be registered before routes that use them.

Typical registration order:
1. Inert (static files)
2. Vision (Nunjucks)
3. hapi-pino (logging)
4. Cookie auth + Bell (auth strategies)
5. Yar (sessions)
6. CSRF plugin
7. CSP plugin
8. Application routes

---

## 6. OIDC auth — Bell + Cookie

```js
import Bell from '@hapi/bell'
import Cookie from '@hapi/cookie'

await server.register([Bell, Cookie])

// Bell provider for OIDC
server.auth.strategy('oidc', 'bell', {
  provider: {
    name: 'defra-id',
    protocol: 'oauth2',
    useParamsAuth: true,
    auth: config.get('oidc.authorizationEndpoint'),
    token: config.get('oidc.tokenEndpoint'),
    profile: async function (credentials, params, get) {
      // Fetch user profile from OIDC userinfo endpoint
      const profile = await get(config.get('oidc.userInfoEndpoint'))
      credentials.profile = { id: profile.sub, email: profile.email }
    },
    scope: ['openid', 'email', 'profile']
  },
  password: config.get('cookiePassword'),
  clientId: config.get('oidc.clientId'),
  clientSecret: config.get('oidc.clientSecret'),
  cookie: 'bell-oidc',
  isSecure: config.get('isProduction')
})

// Cookie session strategy
server.auth.strategy('session', 'cookie', {
  cookie: {
    name: 'tia-session',
    password: config.get('cookiePassword'),
    isSecure: config.get('isProduction'),
    isSameSite: 'Lax',
    ttl: 3600 * 1000  // 1 hour
  },
  validate: async (request, session) => {
    // Called on every authenticated request — good place to refresh tokens
    if (isTokenExpired(session.token)) {
      const refreshed = await refreshToken(session.refreshToken)
      if (!refreshed) {
        return { valid: false }
      }
      return { valid: true, credentials: { ...session, token: refreshed.accessToken } }
    }
    return { valid: true, credentials: session }
  }
})

server.auth.default('session')  // apply to all routes unless overridden
```

Route with `mode: 'try'` (works for both authed and anonymous users):

```js
{
  method: 'GET',
  path: '/public-page',
  options: { auth: { mode: 'try' } },
  handler: async (request, h) => {
    const isAuthed = request.auth.isAuthenticated
    return h.view('public', { isAuthed })
  }
}
```

After auth, `request.auth.credentials` contains:
```js
{
  user: { id: '...', email: '...' },
  token: 'jwt-access-token',
  refreshToken: 'refresh-token',
  sessionId: 'session-uuid'
}
```

---

## 7. Sessions — Catbox + Yar

**Named cache with Redis:**

```js
import { CatboxRedis } from '@hapi/catbox-redis'

// Register cache engine
await server.cache.provision({
  name: 'session',
  provider: {
    constructor: CatboxRedis,
    options: {
      host: config.get('redis.host'),
      port: config.get('redis.port'),
      password: config.get('redis.password'),
      tls: config.get('isProduction') ? {} : undefined
    }
  }
})

// Create a cache policy
server.app.cache = server.cache({
  cache: 'session',
  expiresIn: 3600 * 1000,
  segment: 'sessions'
})
```

**Yar for per-request sessions:**

```js
import Yar from '@hapi/yar'

await server.register({
  plugin: Yar,
  options: {
    name: 'tia-session',
    maxCookieSize: 0,  // always use server-side storage
    storeBlank: false,
    cache: {
      cache: 'session',
      expiresIn: 3600 * 1000
    },
    cookieOptions: {
      password: config.get('cookiePassword'),
      isSecure: config.get('isProduction'),
      isSameSite: 'Lax'
    }
  }
})
```

Session helper pattern:

```js
// src/server/common/helpers/session.js
export const getNotification = (request) =>
  request.yar.get('notification') ?? {}

export const setNotification = (request, data) =>
  request.yar.set('notification', data)

export const clearNotification = (request) =>
  request.yar.clear('notification')
```

In-memory fallback (for local dev without Redis):

```js
const cacheProvider = config.get('redis.host')
  ? { constructor: CatboxRedis, options: redisOptions }
  : { constructor: CatboxMemory }
```

---

## 8. Request / response

```js
handler: async (request, h) => {
  // Accessing request data
  const { id } = request.params          // path parameters
  const { page = 1 } = request.query    // query string
  const data = request.payload           // request body (POST)
  const token = request.headers['authorization']
  const { user } = request.auth.credentials

  // Rendering a view
  return h.view('path/to/template', { data, user })

  // Redirect
  return h.redirect('/next-page')
  return h.redirect('/external').permanent()  // 301

  // JSON response
  return h.response({ id: 1 }).code(201)

  // No content
  return h.response().code(204)

  // Set cookie
  return h.response(data).state('my-cookie', 'value', { isSecure: true })

  // Continue (in lifecycle hooks)
  return h.continue
}
```

Cookie auth management:

```js
// Set session credentials (after successful login)
request.cookieAuth.set({ userId: user.id, token: accessToken })

// Clear session (logout)
request.cookieAuth.clear()
```

### Encoding values into outbound URLs

When an HTTP client interpolates user-supplied data (a reference number, an upload ID) into a URL path, always wrap the value with `encodeURIComponent`. Without it, a value containing `/`, `?`, `#`, or whitespace silently rewrites the request URL — at best you get a 404 from the wrong endpoint, at worst you have a request-smuggling vector.

```js
// Wrong — referenceNumber containing "/" or "?" rewrites the path
const response = await fetch(`${baseUrl}/notifications/${referenceNumber}/documents`)

// Correct
const response = await fetch(
  `${baseUrl}/notifications/${encodeURIComponent(referenceNumber)}/documents`
)
```

The same rule applies to query string values (`?ref=${encodeURIComponent(ref)}`). Schema validation on inbound params is not a substitute — clients calling other services need their own encoding layer.

### Error logging shape for fetch clients

When a fetch client throws on a non-OK response, the error must carry the status code. `Failed to submit notification` could be a 4xx (our bug) or a 5xx (backend down), and the response differs.

Attach `status` and `statusText` to the error, so callers, the catch-all and tests can match on them:

```js
if (!response.ok) {
  const error = new Error(`Failed to fetch document: ${response.status} ${response.statusText}`)
  error.status = response.status
  error.statusText = response.statusText
  throw error
}
```

Log the error once, where the outcome is decided, as `{ err }` with the ids. Do not log it in the client and again in the caller.

```js
// Bad: a string, so the stack, type and cause are lost, and no id
} catch (error) {
  logger.error(`Failed to fetch document: ${error.status} ${error.message}`)
  throw error
}

// Good
} catch (err) {
  request.logger.error(
    { err, ...responseStatusFields(err.status), ...eventFields({ journeyId: referenceNumber }), ...tenantFields({ uploadId }) },
    'Failed to fetch document'
  )
  return h.redirect(documentsPath(referenceNumber))
}
```

### File uploads to cdp-uploader without JavaScript

A page that uploads a file must work with JavaScript turned off. The exemplar CDP points to is `DEFRA/fcp-sfd-portal-stub`.

- **Same-origin upload.** A reverse proxy on the frontend's own domain routes `/upload-and-scan/` to cdp-uploader. The browser posts the form straight to it, and cdp-uploader's relative `302` comes back to the frontend. No `fetch` or `redirect: 'manual'` is needed. In the exemplar: `nginx/nginx.conf` (`proxy_pass` for `/upload-and-scan/`, `client_max_body_size 100M`).
- **Initiate on the server.** The route calls cdp-uploader's initiate endpoint and sets the form's `uploadUrl` to the frontend's own domain. In the exemplar: `src/routes/document-upload.js`.
- **Poll status without JavaScript.** A processing page refreshes itself with `<meta http-equiv="refresh">` and a check-status route until the scan finishes. In the exemplar: `src/views/document-upload/processing.njk`.
- **Size limit.** CDP's managed nginx adds a `location /upload-and-scan` to every service, with `client_max_body_size 2304M` (about 2.25 GB), proxied straight to cdp-uploader. So `browser → your-service/upload-and-scan` is not held to the roughly 10 MB limit on normal routes, and needs no platform request. Source: `DEFRA/cdp-nginx-upstreams`, `src/templates/server.conf.tpl`.
- **The stack reproduces it locally.** `docker/stack/config/nginx/animals-frontend.conf`
  is the workspace's own copy of that sidecar, mounted by the
  `animals-frontend-nginx` service, so the cap and the bypass behave locally as
  they do on CDP. See `docker/stack/AGENTS.md`.

---

## 9. Boom errors

```js
import Boom from '@hapi/boom'

// Common constructors
Boom.badRequest('Invalid reference number')   // 400
Boom.unauthorized('Not logged in')            // 401
Boom.forbidden('Insufficient permissions')    // 403
Boom.notFound('Notification not found')       // 404
Boom.conflict('Already exists')               // 409
Boom.tooManyRequests()                        // 429
Boom.badImplementation('Unexpected error')    // 500

// Detect in lifecycle
server.ext('onPreResponse', (request, h) => {
  const { response } = request
  if (response.isBoom) {
    const code = response.output.statusCode
    const message = response.message
    // handle...
  }
  return h.continue
})

// failAction for validation failures
options: {
  validate: {
    payload: schema,
    failAction: async (request, h, err) => {
      // err is a Joi ValidationError wrapped in Boom.badRequest
      throw err
    }
  }
}
```

---

## 10. `server.inject()` for testing

Use `server.inject()` for plugins, auth, routing and error pages. Call `server.initialize()`, not `server.start()`, so no port is bound, and stop with `server.stop({ timeout: 0 })` so the test does not hang.

Feature handlers are tested with `driveHandler` against the stub adapters, and backend clients with a fetch mock at the network boundary. Do not spy on a client from a controller test. See `testing/frontend.md` §2, §3 and §6.

---

## 11. Nunjucks + Vision

```js
import Vision from '@hapi/vision'
import nunjucks from 'docs/best-practices/node/nunjucks'
import path from 'path'

await server.register(Vision)

await server.views({
    engines: {
        njk: {
            compile: (src, options) => {
                const template = nunjucks.compile(src, options.environment)
                return (context) => template.render(context)
            },
            prepare: (options, next) => {
                options.compileOptions.environment = nunjucks.configure(
                    options.path,
                    {autoescape: true, trimBlocks: true, lstripBlocks: true}
                )
                return next()
            }
        }
    },
    // Template search paths
    relativeTo: process.cwd(),
    path: [
        'node_modules/govuk-frontend/dist/',
        'src/server/common/templates',
        'src/server/common/components'
    ],
    // Global context — merged with every h.view() call
    context: async (request) => ({
        serviceName: config.get('serviceName'),
        userSession: request.auth?.credentials,
        navigation: buildNavigation(request),
        csrfToken: request.app.csrfToken,
        assetPath: '/public',
        getAssetPath: (file) => `/public/${file}`
    })
})
```

In handlers:

```js
// Local context merges with global context
return h.view('origin/origin', {
  pageTitle: 'Origin',
  countryCode: 'DE',
  errors: { countryCode: 'Select a country' }
})
```

**Inert** for static files:

```js
import Inert from '@hapi/inert'
await server.register(Inert)

server.route({
  method: 'GET',
  path: '/public/{param*}',
  options: { auth: false },
  handler: {
    directory: {
      path: path.join(process.cwd(), 'public')
    }
  }
})
```

---

## 12. Pino + hapi-pino

Register hapi-pino as [`pino-logging.md`](pino-logging.md) section 9 shows: the frontends record `url.path`, `http.request.method` and `http.request.id` against the request's logger and read them, with `trace.id`, through the logger's mixin, register with `instance`, `ignoreFunc` and `logEvents`, and log their own start and stop.

Usage inside handlers:

```js
handler: async (request, h) => {
  // url.path, http.request.method, http.request.id and trace.id come from the logger's mixin
  request.logger.info(eventFields({ journeyId: referenceNumber }), 'Saving notification')
  request.logger.error({ err, ...eventFields({ journeyId: referenceNumber }) }, 'Save failed')
}
```

Outside request context (plugin registration):

```js
server.logger.info('Auth plugin registered')
```

---

## 13. Project structure

```
src/
├── index.js                    ← start script (creates server, calls server.start())
└── server/
    ├── server.js               ← server factory (createServer() — no start())
    ├── router.js               ← collects all routes from feature folders
    ├── common/
    │   ├── clients/
    │   │   └── notification-client.js
    │   ├── helpers/
    │   │   ├── logging/
    │   │   │   └── logger.js
    │   │   ├── session.js
    │   │   ├── format-validation-errors.js
    │   │   └── errors.js
    │   ├── templates/
    │   │   └── layouts/
    │   │       └── page.njk
    │   ├── components/
    │   │   ├── heading/
    │   │   │   ├── macro.njk
    │   │   │   └── template.njk
    │   └── test-helpers/
    │       ├── mock-oidc-config.js
    │       ├── mock-auth-config.js
    │       └── component-helpers.js
    ├── plugins/
    │   ├── auth.js             ← Bell + Cookie setup
    │   ├── session.js          ← Yar + Catbox
    │   ├── csrf.js
    │   ├── csp.js
    │   ├── nunjucks.js         ← Vision setup
    │   └── static-files.js     ← Inert
    └── origin/                 ← feature folder
        ├── index.js            ← route config (exports routes array)
        ├── controller.js       ← Hapi handlers (get, post)
        ├── schema.js           ← Joi validation schema
        └── origin.njk          ← Nunjucks template
```

**Checklist for adding a new feature route:**

1. Create `src/server/{feature}/` folder
2. `index.js` — export routes array
3. `controller.js` — export handler object with `get` and/or `post`
4. `schema.js` — export Joi schema for POST validation
5. `{feature}.njk` — Nunjucks template extending `layouts/page.njk`
6. `{feature}.test.js` — Vitest test with `beforeAll`/`afterAll` server setup
7. Add routes to `router.js`

---

## 14. Configuration with convict

Config keys validate at `config.get()` time. Catch malformed values at startup, not on first use.

### Validate URL-typed keys with `format: 'url'`

A URL stored as a plain string fails late: `new URL(value)` throws `TypeError: Invalid URL` deep inside whichever helper happens to construct it first. With `format: 'url'`, convict rejects the value when the config is loaded and produces a readable error.

```js
// Wrong — value validated lazily, errors cryptically
backendApiUrl: {
  doc: 'Trade Imports Animals Backend base URL',
  format: String,
  default: 'http://localhost:8085',
  env: 'TRADE_IMPORTS_ANIMALS_BACKEND_URL'
}

// Correct — fails fast at startup with a clear message
backendApiUrl: {
  doc: 'Trade Imports Animals Backend base URL',
  format: 'url',
  default: 'http://localhost:8085',
  env: 'TRADE_IMPORTS_ANIMALS_BACKEND_URL'
}
```

Apply this to every URL-typed key — backend/reference-data API URLs, OIDC endpoints, etc.

### Module-level `readFileSync` / `JSON.parse` must be wrapped

Loading a file at module top-level crashes the server on import if the file is missing or the JSON is malformed. The stack trace points at Node internals, not at the offending file. Wrap and rethrow with a message that names the file.

```js
// Wrong — server fails to start with a cryptic ENOENT or SyntaxError
import { readFileSync } from 'node:fs'
const mockData = JSON.parse(readFileSync(new URL('./mock-data.json', import.meta.url), 'utf8'))

// Correct — readable startup failure
const dataPath = new URL('./mock-data.json', import.meta.url)
let mockData
try {
  mockData = JSON.parse(readFileSync(dataPath, 'utf8'))
} catch (error) {
  throw new Error(`Failed to load ${dataPath.pathname}: ${error.message}`, { cause: error })
}
```

Better still: load lazily inside the handler so a corrupt file affects only the request that needs it, not service startup.

---

## Source: `docs/best-practices/logging.md`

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
| The signed-in user | `user.id` | the user ID, a string |
| Any other value the line decided on | `tenant.message` | one string, `name value, name value` |
| The request method | `http.request.method` | a string, in capitals |
| The request ID | `http.request.id` | a string |
| The request path, without the query | `url.path` | a string |
| A URL the service called | `url.full` | a string, with no query string |
| The address a connection went to | `server.address` | a string, `<host>:<port>` |
| The response status | `http.response.status_code` | a number, not a string |
| The response time | `http.response.response_time` | left to CDP: it renames the `responseTime` the request logger writes |
| The trace | `trace.id` | a string, nested. The CDP request ID |
| An error | `error.type`, `error.message`, `error.stack_trace` | log the throwable (Java) or `{ err }` (pino) and the logger writes them |
| An error code | `error.code` | a string |
| A call to another system | `event.category` (`external-call`), `event.action`, `event.outcome`, `event.duration` | `event.category` and `event.type` are single strings; `event.duration` is a number in nanoseconds |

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
   and `event.dataset`. The one reserved field a service sets is `trace.id`,
   nested, with the CDP request ID.
4. **Types are the schema's.** A number field holds a number: a status in an
   MDC entry is a string, so write it as a key-value pair or an object field.
5. **Node lines never carry `req` or `res`.** hapi-pino's request and response
   serialisers write the headers, which CDP drops and which can hold personal
   data. The request fields come from the logger's mixin, not bindings.
6. **No personal or sensitive data in any field, kept or dropped.** S3 keeps
   the raw line, so a field CDP drops is still stored. That covers names,
   email addresses, phone numbers, postal addresses, request and response
   bodies, and credentials: a session, access, refresh or ID token, a CSRF
   token, a password or a secret. A concurrency token is a record's version
   marker. It grants nothing and identifies no one, so it can go in
   `tenant.message`.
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
  the build on a rejected line or a dropped path other than the exceptions. A
  step in `sonarcloud.yml` runs it after `mvn verify` on every path.

The exceptions are `event.dataset` in both languages, a field the log format
writes and the service cannot stop, and `temp_log/logger` in the Java check.
The pipeline drops `temp_log/logger`, a copy it makes of the nested
`log.logger` that the animals backend's `EcsEventEncoder` writes as this guide
requires. A path joins the list
only when the first pipeline run shows the formatter writes it and the service
cannot stop it. Record it here.

Run the same check locally: `npm --prefix repos/<repo>/.github/scripts run
check` after `mvn verify`, and `npm --prefix repos/<repo> test` for Node.

## CDP's own documents

- [Logging](https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging.md)
- [Logging JSON schema](https://github.com/DEFRA/cdp-documentation/blob/main/how-to/logging-json-schema.md)
- [Logging FAQ](https://github.com/DEFRA/cdp-documentation/blob/main/faq/logging.md)
- [Check logs locally](https://github.com/DEFRA/cdp-documentation/blob/main/how-to/check-logs-locally.md)
- [PII exposure in logs](https://github.com/DEFRA/cdp-documentation/blob/main/how-to/pii-exposure-in-logs.md)

---

## Source: `docs/best-practices/node/pino-logging.md`

# Pino Logging — Best Practices

Project baseline: Pino with `@elastic/ecs-pino-format` for ECS output, `hapi-pino` plugin, `@defra/hapi-tracing` for trace ID propagation. Used in `trade-imports-animals-frontend`, `trade-imports-plants-frontend` and `trade-imports-ins-administration`.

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
      const result = await notificationClient.save(request, journeyId)
      request.logger.info(
        eventFields({ journeyId: result.referenceNumber }),
        'Notification saved'
      )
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
| An upload, a notification reference, the thing decided about | `tenant.message`, through `tenantFields`, for example `uploadId`, `referenceNumber`, `portCode` |

If the branch does not have the id in scope, pass it in. Do not log without it.

**Never a field of its own.** CDP drops every field outside its schema, such as `journeyId`, `organisationId` or `route`, without an error. An animals, plants or ins frontend test that records a line with such a field fails: `recordingLogger` and `recordEcsLogLines` (`src/server/common/test-helpers/ecs-log-lines.js`) run every line through CDP's own pipeline (`@defra/cdp-log-pipeline`) and reject a dropped path (other than `event.dataset`) or a repeated top-level key. Where each value goes is in [`../logging.md`](../logging.md).

**Log the error as `{ err }`.** Never `err.message` alone, and never a template string. The `err` serialiser keeps the type, the stack and the `cause` chain.

**No bodies at INFO.** Never log a request or response body at `info`. Log the status, the size or the field names instead. A body may hold personal data, and it buries the line support needs. If a body is the only way to tell two failures apart, log a bounded excerpt at `warn` on the failure path only.

**Pick the level by who must act.** `warn` for a handled fallback or retry, and for another service refusing what this one accepted, such as the backend rejecting a form the frontend validated: the two sides' rules have drifted. `error` for a failure someone must look at. `info` for an expected refusal, such as a not-found, a dead link or a refused return address.

**Do not log a user's own input errors.** A field the user left blank or mistyped, shown back to them on the form, is the page doing its job. Logging it buries the lines support needs and risks writing personal data.

### Bad and good

**A silent retry.** A client that retries a backend connection that never opened, and says nothing, hides the cost. When the stack is slow, support cannot tell that every page is paying for a retry. `backendFetch` in the animals frontend logs the retry as below: the connection error as `err` and the operation in `tenant.message` through `tenantFields`, under a fixed message.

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
    { err: error, ...tenantFields({ operation }) },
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
// Correct — only schema fields the request logger already binds
request.logger.info('Request received')
```

**5. Creating a new logger per request**

```js
// Wrong — expensive, loses bindings
handler: async (request, h) => {
  const logger = pino()  // new logger per request
}
// Correct — use request.logger (pre-bound by hapi-pino)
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

---

## Source: `docs/best-practices/node/nunjucks.md`

# Nunjucks — Best Practices

Project baseline: Nunjucks with `@hapi/vision`, `autoescape: true`, `trimBlocks: true`, `lstripBlocks: true`. Used in both `trade-imports-animals-frontend` and `trade-imports-ins-administration`.

---

## 1. How this project configures Nunjucks

Both repos share an identical config at `src/config/nunjucks/nunjucks.js`:

```js
import nunjucks from 'docs/best-practices/node/nunjucks'
import path from 'path'
import {formatDate} from '../filters/format-date.js'
import {formatCurrency} from '../filters/format-currency.js'
import {assign} from 'lodash'

export const configureNunjucks = (server) => {
    const env = nunjucks.configure(
        [
            // Search paths — order matters, first match wins
            path.join(process.cwd(), 'node_modules/govuk-frontend/dist/'),
            path.join(process.cwd(), 'src/server/common/templates'),
            path.join(process.cwd(), 'src/server/common/components')
        ],
        {
            autoescape: true,          // HTML-escape all output by default
            throwOnUndefined: false,   // undefined variables render as empty string (not an error)
            trimBlocks: true,          // remove newline after block tags
            lstripBlocks: true,        // strip leading whitespace before block tags
            watch: false,              // don't watch files for changes (nodemon handles this)
            noCache: process.env.NODE_ENV === 'development'
        }
    )

    // Custom filters
    env.addFilter('formatDate', formatDate)            // date-fns based
    env.addFilter('formatCurrency', formatCurrency)    // Intl.NumberFormat based
    env.addFilter('assign', (obj, ...args) => assign({}, obj, ...args))  // lodash merge

    return env
}
```

---

## 2. Template directory structure

```
src/server/
├── common/
│   ├── templates/
│   │   └── layouts/
│   │       └── page.njk        ← project base layout (extends govuk/template.njk)
│   └── components/
│       ├── heading/
│       │   ├── macro.njk       ← component macro (appHeading)
│       │   └── template.njk    ← component template (included by macro)
│       └── service-header/
│           ├── macro.njk       ← appServiceHeader
│           └── template.njk
├── origin/
│   ├── index.js                ← route config
│   ├── controller.js           ← Hapi route handler
│   └── origin.njk              ← page template (extends layouts/page.njk)
```

---

## 3. Template inheritance

Three-level chain:

1. `govuk/template.njk` — GOV.UK Frontend base (HTML skeleton, head, body)
2. `layouts/page.njk` — project layout (header, footer, navigation)
3. `origin.njk` — page-specific content

```nunjucks
{# layouts/page.njk — extends GOV.UK base, adds project chrome #}
{% extends "govuk/template.njk" %}

{% block pageTitle %}{{ pageTitle }} — {{ serviceName }}{% endblock %}

{% block head %}
  <link rel="stylesheet" href="{{ getAssetPath('application.css') }}">
{% endblock %}

{% block bodyStart %}
  {% include "govuk/components/cookie-banner/template.njk" %}
{% endblock %}

{% block header %}
  {{ appServiceHeader({ serviceName: serviceName }) }}
{% endblock %}

{% block content %}
  <div class="govuk-width-container">
    <main class="govuk-main-wrapper" id="main-content" role="main">
      {% block mainContent %}{% endblock %}
    </main>
  </div>
{% endblock %}

{% block footer %}
  {% from "govuk/components/footer/macro.njk" import govukFooter %}
  {{ govukFooter({}) }}
{% endblock %}

{% block bodyEnd %}
  <script src="{{ getAssetPath('application.js') }}"></script>
{% endblock %}
```

```nunjucks
{# origin.njk — page template #}
{% extends "layouts/page.njk" %}

{% set pageTitle = "Where are the goods coming from?" %}

{% block mainContent %}
  <h1 class="govuk-heading-l">{{ pageTitle }}</h1>
  {# page content here #}
{% endblock %}
```

Available blocks from `govuk/template.njk`:

| Block | Purpose |
|-------|---------|
| `pageTitle` | `<title>` content |
| `headIcons` | Favicon links |
| `head` | Additional `<head>` content |
| `bodyStart` | Before skip link (cookie banners) |
| `skipLink` | Skip to main content link |
| `header` | Page header |
| `main` | Entire `<main>` element |
| `content` | Width container + main wrapper |
| `footer` | Page footer |
| `bodyEnd` | Before closing `</body>` (scripts) |

---

## 4. `super()` — extending parent block content

```nunjucks
{# In a child template — append to parent block #}
{% block head %}
  {{ super() }}
  <meta name="description" content="{{ pageDescription }}">
{% endblock %}
```

---

## 5. `{% include %}` vs macros

| Use `{% include %}` | Use macros |
|--------------------|------------|
| Static content shared across templates | Reusable components that accept parameters |
| Partials that don't need parameters | Anything with variability |
| Layout chrome (header/footer) | Form fields, UI components |

```nunjucks
{# Include — no parameters #}
{% include "partials/breadcrumbs.njk" %}

{# Macro — accepts parameters #}
{% from "govuk/components/input/macro.njk" import govukInput %}
{{ govukInput({ id: "email", name: "email", label: { text: "Email address" } }) }}
```

---

## 6. Macros — defining and using

**Defining a macro:**

```nunjucks
{# common/components/heading/macro.njk #}
{% macro appHeading(params) %}
  {% include "common/components/heading/template.njk" %}
{% endmacro %}
```

```nunjucks
{# common/components/heading/template.njk #}
<h1 class="govuk-heading-xl {{ params.classes }}">
  {{ params.text }}
  {% if params.caption %}
    <span class="govuk-caption-xl">{{ params.caption }}</span>
  {% endif %}
</h1>
```

**Importing and calling:**

```nunjucks
{# Always import at the TOP of the file, before any extends or blocks #}
{% from "common/components/heading/macro.njk" import appHeading %}
{% from "govuk/components/input/macro.njk" import govukInput %}
{% from "govuk/components/button/macro.njk" import govukButton %}

{% extends "layouts/page.njk" %}

{% block mainContent %}
  {{ appHeading({ text: "Page title", caption: "Section" }) }}
{% endblock %}
```

**Macro with defaults:**

```nunjucks
{% macro statusTag(params) %}
  {% set colour = params.colour if params.colour else "grey" %}
  {% set text = params.text if params.text else "Unknown" %}
  <strong class="govuk-tag govuk-tag--{{ colour }}">{{ text }}</strong>
{% endmacro %}
```

---

## 7. GOV.UK Frontend macros — import and usage

All GOV.UK components are at `govuk/components/{name}/macro.njk`. The macro name follows the pattern `govuk{ComponentName}`.

**Import syntax:**
```nunjucks
{% from "govuk/components/input/macro.njk" import govukInput %}
{% from "govuk/components/radios/macro.njk" import govukRadios %}
{% from "govuk/components/checkboxes/macro.njk" import govukCheckboxes %}
{% from "govuk/components/select/macro.njk" import govukSelect %}
{% from "govuk/components/button/macro.njk" import govukButton %}
{% from "govuk/components/fieldset/macro.njk" import govukFieldset %}
{% from "govuk/components/error-summary/macro.njk" import govukErrorSummary %}
{% from "govuk/components/summary-list/macro.njk" import govukSummaryList %}
{% from "govuk/components/table/macro.njk" import govukTable %}
{% from "govuk/components/pagination/macro.njk" import govukPagination %}
{% from "govuk/components/breadcrumbs/macro.njk" import govukBreadcrumbs %}
{% from "govuk/components/back-link/macro.njk" import govukBackLink %}
{% from "govuk/components/phase-banner/macro.njk" import govukPhaseBanner %}
{% from "govuk/components/notification-banner/macro.njk" import govukNotificationBanner %}
{% from "govuk/components/inset-text/macro.njk" import govukInsetText %}
{% from "govuk/components/warning-text/macro.njk" import govukWarningText %}
{% from "govuk/components/details/macro.njk" import govukDetails %}
{% from "govuk/components/tag/macro.njk" import govukTag %}
{% from "govuk/components/panel/macro.njk" import govukPanel %}
{% from "govuk/components/date-input/macro.njk" import govukDateInput %}
```

**Text input:**
```nunjucks
{{ govukInput({
  id: "referenceNumber",
  name: "referenceNumber",
  value: referenceNumber,
  label: {
    text: "Reference number",
    classes: "govuk-label--m",
    isPageHeading: true
  },
  hint: { text: "For example, DRAFT.IMP.2026.123" },
  errorMessage: errors.referenceNumber and { text: errors.referenceNumber },
  autocomplete: "off",
  classes: "govuk-input--width-20"
}) }}
```

**Radios:**
```nunjucks
{{ govukRadios({
  idPrefix: "requiresRegionCode",
  name: "requiresRegionCode",
  fieldset: {
    legend: {
      text: "Does the origin have a region code?",
      isPageHeading: true,
      classes: "govuk-fieldset__legend--l"
    }
  },
  hint: { text: "Select one option" },
  errorMessage: errors.requiresRegionCode and { text: errors.requiresRegionCode },
  value: requiresRegionCode,
  items: [
    { value: "yes", text: "Yes" },
    { value: "no", text: "No" }
  ]
}) }}
```

**Checkboxes:**
```nunjucks
{{ govukCheckboxes({
  idPrefix: "certifications",
  name: "certifications",
  fieldset: {
    legend: {
      text: "Which certifications apply?",
      classes: "govuk-fieldset__legend--m"
    }
  },
  errorMessage: errors.certifications and { text: errors.certifications },
  items: [
    { value: "health", text: "Health certificate", checked: "health" in certifications },
    { value: "origin", text: "Certificate of origin", checked: "origin" in certifications }
  ]
}) }}
```

**Select:**
```nunjucks
{{ govukSelect({
  id: "countryCode",
  name: "countryCode",
  label: { text: "Country of origin", classes: "govuk-label--m" },
  errorMessage: errors.countryCode and { text: errors.countryCode },
  value: countryCode,
  items: [{ value: "", text: "Select a country" }] + countryOptions
}) }}
```

**Button:**
```nunjucks
{{ govukButton({ text: "Continue" }) }}
{{ govukButton({ text: "Save as draft", classes: "govuk-button--secondary" }) }}
{{ govukButton({ text: "Delete", classes: "govuk-button--warning", preventDoubleClick: true }) }}
```

**Error summary** — always at top of form, before form element:
```nunjucks
{% if errors %}
  {{ govukErrorSummary({
    titleText: "There is a problem",
    errorList: errors | list | map(attribute="message") | list
  }) }}
{% endif %}
```

Better pattern — build errorList in controller and pass to template:
```nunjucks
{% if errorList %}
  {{ govukErrorSummary({
    titleText: "There is a problem",
    errorList: errorList
  }) }}
{% endif %}
```

**Summary list:**
```nunjucks
{{ govukSummaryList({
  rows: [
    {
      key: { text: "Country of origin" },
      value: { text: countryName },
      actions: {
        items: [{ href: "/origin?returnTo=check-answers", text: "Change", visuallyHiddenText: "country of origin" }]
      }
    },
    {
      key: { text: "Commodity" },
      value: { text: commodityName }
    }
  ]
}) }}
```

**Notification banner:**
```nunjucks
{{ govukNotificationBanner({
  type: "success",
  html: "<h3 class=\"govuk-notification-banner__heading\">Notification submitted</h3>"
}) }}
```

**Breadcrumbs:**
```nunjucks
{{ govukBreadcrumbs({
  items: [
    { text: "Home", href: "/" },
    { text: "Notifications", href: "/notifications" },
    { text: "New notification" }
  ]
}) }}
```

**Back link:**
```nunjucks
{{ govukBackLink({ text: "Back", href: backLink }) }}
```

**Phase banner:**
```nunjucks
{{ govukPhaseBanner({
  tag: { text: "Beta" },
  html: 'This is a new service – <a class="govuk-link" href="/feedback">give us your feedback</a>.'
}) }}
```

**Date input:**
```nunjucks
{{ govukDateInput({
  id: "arrivalDate",
  namePrefix: "arrivalDate",
  fieldset: {
    legend: { text: "What is the expected arrival date?", isPageHeading: true, classes: "govuk-fieldset__legend--l" }
  },
  hint: { text: "For example, 27 3 2026" },
  errorMessage: errors.arrivalDate and { text: errors.arrivalDate },
  items: [
    { name: "day",   classes: "govuk-input--width-2", value: arrivalDate.day },
    { name: "month", classes: "govuk-input--width-2", value: arrivalDate.month },
    { name: "year",  classes: "govuk-input--width-4", value: arrivalDate.year }
  ]
}) }}
```

---

## 8. Variables and context

All context passed from `h.view('template', context)` is available in the template. Global context from `configureNunjucks` is available in every template:

| Variable | Type | Purpose |
|---------|------|---------|
| `serviceName` | string | Service name for header |
| `userSession` | object | Current user's session data |
| `navigation` | array | Navigation items |
| `breadcrumbs` | array | Breadcrumb trail |
| `getAssetPath` | function | Returns versioned asset URL |
| `authEnabled` | boolean | Whether auth is active |

```nunjucks
{# Accessing context #}
<p>Welcome, {{ userSession.user.name }}</p>
<p>{{ serviceName }}</p>

{# With default fallback #}
{{ referenceNumber | default("Not yet assigned") }}

{# Conditional on presence #}
{% if errors %}...{% endif %}
```

---

## 9. Built-in filters

| Filter | Example | Output |
|--------|---------|--------|
| `upper` | `{{ "hello" \| upper }}` | `HELLO` |
| `lower` | `{{ "HELLO" \| lower }}` | `hello` |
| `title` | `{{ "hello world" \| title }}` | `Hello World` |
| `capitalize` | `{{ "hello" \| capitalize }}` | `Hello` |
| `trim` | `{{ "  hi  " \| trim }}` | `hi` |
| `truncate(n)` | `{{ "hello world" \| truncate(5) }}` | `hello...` |
| `replace(a,b)` | `{{ "hello" \| replace("l","r") }}` | `herro` |
| `join(sep)` | `{{ [1,2,3] \| join(", ") }}` | `1, 2, 3` |
| `sort` | `{{ items \| sort }}` | sorted array |
| `groupby(attr)` | `{{ items \| groupby("type") }}` | grouped object |
| `list` | `{{ obj \| list }}` | array of values |
| `dump` | `{{ obj \| dump }}` | JSON string (debug) |
| `safe` | `{{ html \| safe }}` | output without escaping |
| `escape` | `{{ text \| escape }}` | HTML-escaped string |
| `first` | `{{ items \| first }}` | first element |
| `last` | `{{ items \| last }}` | last element |
| `length` | `{{ items \| length }}` | count |
| `int` | `{{ "3" \| int }}` | `3` |
| `float` | `{{ "3.5" \| float }}` | `3.5` |
| `round(n)` | `{{ 3.567 \| round(2) }}` | `3.57` |
| `wordcount` | `{{ text \| wordcount }}` | word count |
| `batch(n)` | `{{ items \| batch(3) }}` | array of chunks |
| `reject(attr)` | `{{ items \| reject("checked") }}` | items without attr |
| `select(attr)` | `{{ items \| select("checked") }}` | items with attr |

**Custom filters (this project):**
```nunjucks
{{ createdAt | formatDate("d MMMM yyyy") }}       {# "10 April 2026" #}
{{ price | formatCurrency }}                       {# "£1,234.56" #}
{{ obj | assign({ extraKey: "value" }) }}          {# merged object #}
```

---

## 10. Adding custom filters

In `nunjucks.js`:

```js
env.addFilter('formatDate', (date, format = 'dd/MM/yyyy') => {
  if (!date) return ''
  return formatDate(new Date(date), format, { locale: enGB })
})

// Async filter
env.addFilter('fetchLabel', async (code, callback) => {
  const label = await labelService.getLabel(code)
  callback(null, label)
}, true)  // true = async
```

---

## 11. Control flow

```nunjucks
{# if / elif / else — use == / != in Nunjucks, NOT === / !== (see §17 #11) #}
{% if status == "APPROVED" %}
  <p class="govuk-body">Approved</p>
{% elif status == "REJECTED" %}
  <p class="govuk-body govuk-!-color-red">Rejected</p>
{% else %}
  <p class="govuk-body">Pending</p>
{% endif %}

{# for loop #}
{% for item in notifications %}
  <p>{{ item.referenceNumber }}</p>
{% else %}
  <p>No notifications found.</p>
{% endfor %}

{# Loop variables #}
{% for item in items %}
  {% if loop.first %}<ul>{% endif %}
  <li class="{% if loop.last %}last{% endif %}">
    {{ loop.index }}. {{ item.text }}
  </li>
  {% if loop.last %}</ul>{% endif %}
{% endfor %}

{# set #}
{% set pageTitle = "Origin of the import" %}
{% set errorCount = errors | length %}

{# set block (multiline) #}
{% set addressHtml %}
  <p>{{ address.line1 }}</p>
  <p>{{ address.city }}, {{ address.postcode }}</p>
{% endset %}
{{ govukSummaryList({ rows: [{ value: { html: addressHtml } }] }) }}
```

Loop variables:

| Variable | Value |
|---------|-------|
| `loop.index` | 1-based index |
| `loop.index0` | 0-based index |
| `loop.first` | `true` on first iteration |
| `loop.last` | `true` on last iteration |
| `loop.length` | Total count |
| `loop.revindex` | Reverse 1-based index |

---

## 12. Whitespace control

`trimBlocks: true` removes the newline after `%}`. `lstripBlocks: true` removes whitespace before `{%`. These are already set in this project's config — don't disable them.

Manual whitespace trimming with `-`:
```nunjucks
{%- if condition -%}
  content
{%- endif -%}
```

---

## 13. Safe HTML

`| safe` disables HTML escaping for a specific value. Only use for **server-generated HTML you control**. Never on user input.

```nunjucks
{# Correct — server-generated HTML passed from controller #}
{{ confirmationHtml | safe }}

{# Correct — summary list value containing links #}
{% set addressHtml %}<a href="/address/edit">{{ address }}</a>{% endset %}
{{ govukSummaryList({ rows: [{ value: { html: addressHtml } }] }) }}

{# WRONG — never on user input #}
{{ userInputFromForm | safe }}  {# XSS vulnerability #}
```

GOV.UK macro params: use `text` for plain text (auto-escaped), use `html` for HTML content (must be trusted):
```nunjucks
{# text — safe, auto-escaped #}
{{ govukInput({ label: { text: userProvidedName } }) }}

{# html — only for trusted server-generated content #}
{{ govukSummaryList({ rows: [{ value: { html: "<a href=...>...</a>" } }] }) }}
```

---

## 14. Globals and context functions

```js
// In nunjucks.js — available in every template
env.addGlobal('year', new Date().getFullYear())
env.addGlobal('getAssetPath', (file) => `/public/assets/${file}`)
env.addGlobal('appVersion', process.env.APP_VERSION ?? 'dev')
```

```nunjucks
{# Use globals in any template without passing in context #}
<p>&copy; {{ year }} Crown copyright</p>
<img src="{{ getAssetPath('images/logo.png') }}" alt="Logo">
```

Per-request context (from Vision's `context` function in server config) — adds to every view:

```js
context: async (request) => ({
  serviceName: config.get('serviceName'),
  userSession: request.auth?.credentials,
  navigation: buildNavigation(request),
  breadcrumbs: request.app.breadcrumbs ?? []
})
```

---

## 15. Hapi controller → template data flow

```js
// controller.js
export const originController = {
  handler: async (request, h) => {
    const { countryCode, errors } = request.app

    // Fetch data
    const countries = await referenceDataClient.getCountries(request)

    // Build error list for error summary
    const errorList = errors
      ? Object.entries(errors).map(([field, message]) => ({
          text: message,
          href: `#${field}`
        }))
      : null

    // Pass context to template
    return h.view('origin/origin', {
      pageTitle: 'Where are the goods coming from?',
      countryCode,
      countryOptions: countries.map(c => ({ value: c.code, text: c.name })),
      errors,      // field-level errors: { countryCode: 'Select a country' }
      errorList    // for error summary component
    })
  }
}
```

```nunjucks
{# origin.njk #}
{% from "govuk/components/error-summary/macro.njk" import govukErrorSummary %}
{% from "govuk/components/select/macro.njk" import govukSelect %}
{% from "govuk/components/button/macro.njk" import govukButton %}

{% extends "layouts/page.njk" %}

{% set pageTitle = "Where are the goods coming from?" %}

{% block mainContent %}
  <h1 class="govuk-heading-l">{{ pageTitle }}</h1>

  {% if errorList %}
    {{ govukErrorSummary({ titleText: "There is a problem", errorList: errorList }) }}
  {% endif %}

  <form method="POST" action="/origin">
    <input type="hidden" name="_csrf" value="{{ csrfToken }}">

    {{ govukSelect({
      id: "countryCode",
      name: "countryCode",
      label: { text: "Country of origin", classes: "govuk-label--m" },
      errorMessage: errors.countryCode and { text: errors.countryCode },
      value: countryCode,
      items: [{ value: "", text: "Select a country" }] + countryOptions
    }) }}

    {{ govukButton({ text: "Continue" }) }}
  </form>
{% endblock %}
```

---

## 16. Error patterns and debugging

Common Nunjucks errors:

| Error | Cause | Fix |
|-------|-------|-----|
| `Template Not Found` | Wrong path in `extends` or `from` | Check search path order; `govuk/components/` not `govuk-frontend/` |
| `Error: 'X' is not defined` | `throwOnUndefined: true` | Set to `false` or pass all required vars |
| `Error: expected block end` | Unclosed `{% block %}` | Check every block has `{% endblock %}` |
| Output contains literal `{%...%}` | Used inside a string with quotes | Ensure tag is outside string context |
| Empty output where content expected | `undefined` variable with `autoescape` | Check controller passes all required context |

Debug with `dump` filter:
```nunjucks
<pre>{{ someObject | dump(2) }}</pre>
```

Set `noCache: true` in development to see template changes without restart.

---

## 17. Common agent mistakes

**1. Importing macros inside a block instead of at file top**
```nunjucks
{# Wrong #}
{% extends "layouts/page.njk" %}
{% block mainContent %}
  {% from "govuk/components/input/macro.njk" import govukInput %}  {# ← wrong position #}
{% endblock %}

{# Correct — import before extends #}
{% from "govuk/components/input/macro.njk" import govukInput %}
{% extends "layouts/page.njk" %}
{% block mainContent %}
  {{ govukInput(...) }}
{% endblock %}
```

**2. Wrong import path for GOV.UK components**
```nunjucks
{# Wrong #}
{% from "govuk-frontend/components/input/macro.njk" import govukInput %}
{% from "node_modules/govuk-frontend/components/input/macro.njk" import govukInput %}

{# Correct #}
{% from "govuk/components/input/macro.njk" import govukInput %}
```

**3. Using `{{ }}` for control flow**
```nunjucks
{# Wrong #}
{{ if condition }}...{{ endif }}

{# Correct #}
{% if condition %}...{% endif %}
```

**4. Passing string instead of object to `errorMessage`**
```nunjucks
{# Wrong #}
{{ govukInput({ errorMessage: errors.field }) }}

{# Correct #}
{{ govukInput({ errorMessage: errors.field and { text: errors.field } }) }}
```

**5. Not including CSRF token in forms**
```nunjucks
{# Wrong — form without CSRF #}
<form method="POST" action="/submit">
  ...
</form>

{# Correct #}
<form method="POST" action="/submit">
  <input type="hidden" name="_csrf" value="{{ csrfToken }}">
  ...
</form>
```

**6. Using `| safe` on user input (XSS)**
```nunjucks
{# WRONG — security vulnerability #}
{{ request.query.searchTerm | safe }}

{# Correct — autoescape handles it #}
{{ request.query.searchTerm }}
```

**7. Forgetting `isPageHeading: true` on question pages**
```nunjucks
{# Wrong — loses h1 for screen readers #}
{{ govukRadios({ fieldset: { legend: { text: "Question?" } }, ... }) }}

{# Correct #}
{{ govukRadios({ fieldset: { legend: { text: "Question?", isPageHeading: true, classes: "govuk-fieldset__legend--l" } }, ... }) }}
```

**8. Variable scoping in for loops**
```nunjucks
{# Wrong — 'found' set inside loop may not behave as expected in all Nunjucks versions #}
{% for item in items %}
  {% if item.active %}{% set found = true %}{% endif %}
{% endfor %}
{{ found }}  {# may be undefined #}

{# Correct — set before loop, use namespace for mutation #}
{% set ns = namespace(found=false) %}
{% for item in items %}
  {% if item.active %}{% set ns.found = true %}{% endif %}
{% endfor %}
{{ ns.found }}
```

**9. Error summary items not linked to field IDs**
```nunjucks
{# Wrong — href doesn't match field id #}
{ text: "Enter a country", href: "#country" }  {# but input id is "countryCode" #}

{# Correct #}
{ text: "Enter a country", href: "#countryCode" }  {# matches id in govukSelect #}
```

**10. Using raw HTML instead of GOV.UK macros**
```nunjucks
{# Wrong — bypasses accessible markup, focus management, error state handling #}
<input type="text" id="name" name="name" class="govuk-input">

{# Correct #}
{{ govukInput({ id: "name", name: "name", label: { text: "Full name" } }) }}
```

**11. Using `===` / `!==` in `{% if %}` — undefined behaviour**

Nunjucks operators are `==` / `!=` (and `eq` / `ne`). `===` / `!==` are not part of the Nunjucks expression grammar — they are silently parsed as something else and produce results that look right in some cases and fail in others. Never use them in templates.

```nunjucks
{# Wrong — silent undefined behaviour #}
{% if status === "APPROVED" %}...{% endif %}
{% if doc.scanStatus !== "PENDING" %}...{% endif %}

{# Correct #}
{% if status == "APPROVED" %}...{% endif %}
{% if doc.scanStatus != "PENDING" %}...{% endif %}
```

**12. Chained property access without null guards**

Nunjucks's `throwOnUndefined: false` only protects the *final* missing key. Accessing `notification.commodity.commodityComplement.length` still throws if `notification.commodity` is null, because each intermediate hop is evaluated. Guard each hop you need.

```nunjucks
{# Wrong — throws if notification.commodity is null #}
{% if notification.commodity.commodityComplement.length %}...{% endif %}

{# Correct — guard each hop #}
{% if notification.commodity
   and notification.commodity.commodityComplement
   and notification.commodity.commodityComplement.length %}
  ...
{% endif %}
```

**13. Rendering raw enum / camelCase API values directly**

Backend constants like `VETERINARY_HEALTH_CERTIFICATE`, `placeOfDestination`, `certifiedFor` are not user-facing strings. Render via a `label` filter with an explicit override map and a generic camelCase-to-Sentence-case fallback.

```js
// nunjucks.js — register filter
const overrides = {
  VETERINARY_HEALTH_CERTIFICATE: 'Veterinary health certificate',
  ITAHC: 'ITAHC',
  placeOfDestination: 'Place of destination'
}
env.addFilter('label', (value) =>
  overrides[value] ?? value.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()).trim()
)
```

```nunjucks
{# In templates — never render the raw value #}
{{ document.documentType | label }}        {# "Veterinary health certificate" #}
{{ notification.reasonForImport | label }} {# "Internal market" #}
```

**14. Silent `else` branches in status mappings**

A bare `else` after known status branches will quietly mis-render any status the team adds later. Make the known branches explicit and surface unexpected values rather than swallowing them.

```nunjucks
{# Wrong — every unknown status renders as "Checking" #}
{% if doc.scanStatus == "COMPLETE" %}<strong class="govuk-tag govuk-tag--green">Clean</strong>
{% elif doc.scanStatus == "REJECTED" %}<strong class="govuk-tag govuk-tag--red">Rejected</strong>
{% else %}<strong class="govuk-tag govuk-tag--blue">Checking</strong>
{% endif %}

{# Correct — PENDING is explicit; truly unknown values are visible, not silent #}
{% if doc.scanStatus == "COMPLETE" %}<strong class="govuk-tag govuk-tag--green">Clean</strong>
{% elif doc.scanStatus == "REJECTED" %}<strong class="govuk-tag govuk-tag--red">Rejected</strong>
{% elif doc.scanStatus == "PENDING" %}<strong class="govuk-tag govuk-tag--blue">Checking</strong>
{% else %}<strong class="govuk-tag govuk-tag--grey">Unknown ({{ doc.scanStatus }})</strong>
{% endif %}
```

---

## Source: `docs/best-practices/rest-api/rest-api.md`

# REST API Design

Based on [Zalando RESTful API Guidelines](https://opensource.zalando.com/restful-api-guidelines/).

## Core Principles

**API First:** Define APIs before implementation using OpenAPI
**API as Product:** Treat APIs as products with ownership
**Robustness (Postel's Law):** Liberal in acceptance, conservative in sending

## URL Design

### Path Structure
Use kebab-case: `^[a-z][a-z\-0-9]*$`

```
GET /sales-orders
GET /sales-orders/{order-id}
GET /sales-orders/{order-id}/items
```

### Resource Naming
| Do | Don't |
|----|-------|
| /customers | /customer |
| /sales-orders | /salesOrders |
| /order-items | /order_items |

- Plural nouns for collections
- Meaningful business names
- Verb-free URLs (use HTTP methods)
- Max 3 sub-resource levels

### Query Parameters
Use snake_case: `?sort=-created_at&limit=20&fields=id,name`

| Parameter | Purpose |
|-----------|---------|
| q | Default search |
| sort | Sort with +/- prefix |
| fields | Partial response |
| embed | Sub-entity expansion |
| offset/limit | Pagination |
| cursor | Cursor pagination |

## HTTP Methods

| Method | Purpose | Safe | Idempotent | Body |
|--------|---------|------|------------|------|
| GET | Read | Yes | Yes | Forbidden |
| POST | Create | No | Consider | Required |
| PUT | Replace | No | Yes | Required |
| PATCH | Partial update | No | Consider | Required |
| DELETE | Remove | No | Yes | Rare |

### Idempotency Patterns
1. **ETag + If-Match:** Prevents concurrent updates
2. **Secondary Key:** Resource-specific unique key
3. **Idempotency-Key Header:** Client-provided retry key

## Status Codes

### Success (2xx)
| Code | Usage |
|------|-------|
| 200 OK | General success |
| 201 Created | Resource created (+ Location) |
| 202 Accepted | Async started |
| 204 No Content | Success, no body |

### Client Errors (4xx)
| Code | Usage |
|------|-------|
| 400 Bad Request | Invalid input |
| 401 Unauthorized | Missing/invalid credentials |
| 403 Forbidden | Insufficient permissions |
| 404 Not Found | Resource missing |
| 409 Conflict | State conflict |
| 429 Too Many Requests | Rate limited |

### Server Errors (5xx)
| Code | Usage |
|------|-------|
| 500 Internal Error | Unexpected error |
| 503 Unavailable | Temporary down |

### Error Response (RFC 9457)
```json
{
  "type": "/problems/out-of-stock",
  "title": "Product out of stock",
  "detail": "Product 123 unavailable",
  "instance": "/orders/456"
}
```
Never expose stack traces.

## JSON Payload

### Property Naming
Use snake_case:
```json
{
  "order_id": "abc123",
  "created_at": "2024-01-15T10:30:00Z",
  "line_items": []
}
```

### Null Handling
- Treat null and absent identically
- Never null for booleans (use enums)
- Empty array `[]` instead of null

### Common Fields
| Field | Purpose |
|-------|---------|
| id | Opaque string identifier |
| xyz_id | Reference to another resource |
| etag | Version for optimistic locking |
| created_at | Creation timestamp |
| modified_at | Last modification |

### Response Structure
Always use objects as top-level, never bare arrays:
```json
{ "items": [...], "cursor": "abc" }
```

### Enumerations
Use UPPER_SNAKE_CASE: `"status": "IN_PROGRESS"`

## Data Formats

### Numbers
| Type | Format | Usage |
|------|--------|-------|
| integer | int32/int64 | Standard integers |
| number | decimal | Money (never float/double) |

### Dates (RFC 3339 / ISO 8601)
| Format | Example |
|--------|---------|
| date | 2024-01-15 |
| date-time | 2024-01-15T10:30:00Z |

Use uppercase T and Z. Prefer UTC.

### Standard Codes
| Data | Format | Example |
|------|--------|---------|
| Country | ISO 3166-1 alpha-2 | GB |
| Language | ISO 639-1 | en |
| Currency | ISO 4217 | GBP |

### Money
```json
{ "amount": "99.99", "currency": "GBP" }
```

## Pagination

### Cursor-Based (Recommended)
```json
{
  "items": [...],
  "self": "...?cursor=abc",
  "next": "...?cursor=def"
}
```
Efficient, stable with concurrent modifications.

### Offset-Based
`GET /orders?offset=20&limit=10`
Simpler but less robust for large datasets.

## Backward Compatibility

### Non-Breaking (Allowed)
- Adding optional properties
- Making mandatory fields optional
- Extending extensible enums

### Breaking (Avoid)
- Removing required fields
- Changing field types
- Adding required fields
- Changing defaults

### Versioning
**Preferred:** Evolve without versioning
**If required:** Media type: `Accept: application/vnd.example+json;version=2`
**Forbidden:** URL versioning `/v1/resources`

## Quick Reference

### Do
- Define APIs before implementation
- kebab-case for paths
- snake_case for properties/params
- UPPER_SNAKE_CASE for enums
- Problem JSON for errors
- Make POST/PATCH idempotent
- Cursor pagination for large datasets

### Don't
- Request body in GET
- camelCase in JSON
- Bare arrays as top-level
- null for empty collections
- float/double for money
- Version numbers in URLs
- Break existing consumers
- Expose stack traces

---

## Source: `docs/best-practices/gds/language.md`

# GDS Language

Based on [UK Government Style Guide](https://www.gov.uk/guidance/style-guide).

## Plain English

### Words to Avoid
| Avoid | Use |
|-------|-----|
| deliver | create, provide |
| leverage | use |
| empower | allow, let |
| facilitate | help, allow |
| utilise | use |
| portal | website, service |

## Voice and Tone

### Active Voice
| Passive (avoid) | Active (preferred) |
|-----------------|-------------------|
| The form was submitted by the user | The user submitted the form |
| Errors were found | We found errors |

### Address Users Directly
Use "you". Avoid gendered pronouns - use "they".

## Sentences
- Under 25 words
- Front-load important information

### Avoid Negative Contractions
| Avoid | Use |
|-------|-----|
| can't | cannot |
| don't | do not |
| won't | will not |

## Capitalisation

Sentence case for all text except:

**Capitalise:** Department titles, job titles with names, benefits (Universal Credit), "The Civil Service"

**Don't capitalise:** "government", "civil servants", general job titles

## Numbers

| Format | Example |
|--------|---------|
| Write out "one" | one item |
| Numerals 2-9 | 5 notifications |
| Commas >999 | 9,000 |
| Percentages | 50% |
| Money (whole) | £75 |
| Money (pence) | £75.50 |

## Dates and Times

- Format: 4 June 2017 (no comma)
- Range: 10 November to 21 December (use "to")
- Time: 5:30pm, 10am to 11am
- Use "midnight" and "midday"

## Hint Text

Source: https://design-system.service.gov.uk/components/text-input/#hint-text
and https://design-system.service.gov.uk/components/date-input/

- A hint says how to answer, or where to find the answer. It never repeats
  the question or explains what the question means.
- Keep it to one short sentence. No links, bullet lists or "please".
- An example goes after "For example," and matches what the field accepts:
  - the date input (day, month, year boxes): "For example, 27 3 2026"
  - a single text box or date picker that takes a slash date: "For example,
    27/3/2026"
  - a time: the clock the service asks for, for example "14:30"
- A hint whose words change with an earlier answer (a hint keyed by state)
  is still one hint per state: change only the state the request names, and
  keep the same pattern across the others.
- Proper nouns keep their capitals in a hint as anywhere else (Great
  Britain, Northern Ireland).

## Abbreviations

**No explanation needed:** BBC, NHS, UK, VAT, PDF, URL
**All others:** Explain on first mention
**Format:** No full stops (BBC not B.B.C.)

## Punctuation
- One space after full stops
- Use "to" in ranges, not hyphens
- No commas at end of address lines

## Technical Content

### Code Formatting
Use backticks for: classes, methods, functions, commands, filenames, paths, HTML elements, HTTP codes

### Preferred Terms
| Preferred | Avoid |
|-----------|-------|
| backend | back-end |
| frontend | front-end |
| filename | file name |
| folder | directory |
| run (a test) | execute, perform |
| set up | instantiate |
| turn on/off | enable/disable |

### Requirement Language
| Phrase | Meaning |
|--------|---------|
| You must | Mandatory |
| You should | Recommendation |
| You can | Option |

### Interface References
- Use "select" not "click"
- Use "page" for web and app

### Words to Minimise
Avoid "quick", "easy", "simple" - demoralising for users who struggle.

## Inclusive Language

- "disabled people" (not "the disabled")
- "women" and "men" (not "males/females")
- "they/them/their" for gender-neutral

---

## Source: `docs/best-practices/gds/styles.md`

# GDS Styles

Based on [GOV.UK Design System](https://design-system.service.gov.uk/styles/).

## Typeface

**Primary:** GDS Transport (service.gov.uk)
**Alternative:** Helvetica or Arial (other subdomains)

## Colours

### Text
| Colour | Hex | Usage |
|--------|-----|-------|
| Primary | `#0b0c0c` | Main body |
| Secondary | `#505a5f` | Supporting |

### Links
| State | Hex |
|-------|-----|
| Default | `#1d70b8` |
| Hover | `#003078` |
| Visited | `#4c2c92` |
| Active | `#0b0c0c` |

### Functional
| Colour | Hex | Usage |
|--------|-----|-------|
| Focus | `#ffdd00` | Focus indicator only |
| Error | `#d4351c` | Error messages |
| Success | `#00703c` | Success messages |
| Border | `#b1b4b6` | Standard borders |

Use Sass variables (e.g., `$govuk-brand-colour`) not hex values.

## Headings

### Standard Pages
| Element | Class |
|---------|-------|
| h1 | `govuk-heading-l` |
| h2 | `govuk-heading-m` |
| h3 | `govuk-heading-s` |

### Content-Heavy Pages
| Element | Class |
|---------|-------|
| h1 | `govuk-heading-xl` |
| h2 | `govuk-heading-l` |
| h3 | `govuk-heading-m` |

Use sentence case for all headings.

## Paragraphs

| Class | Size | Usage |
|-------|------|-------|
| `govuk-body-l` | 24px | Lead paragraphs (max one/page) |
| `govuk-body` | 19px | Standard (default) |
| `govuk-body-s` | 16px | Secondary |

Keep most text at 19px.

## Layout

- Mobile-first
- Single-column default
- Max width: 1020px
- ~75 characters per line

### Grid
| Class | Width |
|-------|-------|
| `govuk-grid-column-full` | 100% |
| `govuk-grid-column-two-thirds` | ~67% |
| `govuk-grid-column-one-half` | 50% |
| `govuk-grid-column-one-third` | ~33% |
| `govuk-grid-column-one-quarter` | 25% |

```html
<div class="govuk-grid-row">
  <div class="govuk-grid-column-two-thirds">Main</div>
  <div class="govuk-grid-column-one-third">Sidebar</div>
</div>
```

## Spacing

Responsive scale (adapts at 640px):

| Unit | Small | Large |
|------|-------|-------|
| 0-3 | Same | Same |
| 4 | 15px | 20px |
| 5 | 15px | 25px |
| 6 | 20px | 30px |
| 7 | 25px | 40px |
| 8 | 30px | 50px |
| 9 | 40px | 60px |

### Override Classes
```html
<p class="govuk-body govuk-!-margin-bottom-6">Text</p>
<p class="govuk-body govuk-!-static-margin-bottom-6">Consistent 30px</p>
```

## Utility Classes

### Display
| Class | Effect |
|-------|--------|
| `govuk-!-display-block` | Block |
| `govuk-!-display-none` | Hide |
| `govuk-visually-hidden` | Hidden but accessible |

## Do

- Use GOV.UK colour palette
- Use Sass variables
- Design mobile-first
- Sentence case headings
- 19px body text
- Responsive spacing

## Don't

- Reassign colour meanings
- Modify button styles
- Change form input borders
- Use colours outside palette
- Create custom heading styles

---

## Source: `docs/best-practices/gds/components.md`

# GDS Components

Based on [GOV.UK Design System](https://design-system.service.gov.uk/components/).

## Navigation
| Component | Description |
|-----------|-------------|
| Back link | Return to previous page |
| Breadcrumbs | Hierarchical navigation |
| Pagination | Navigate between pages |
| Service navigation | Primary menu |
| Skip link | Skip to main content |
| Exit this page | Emergency exit |

## Form Inputs
| Component | Description |
|-----------|-------------|
| Button | Clickable action |
| Checkboxes | Multiple selection |
| Date input | Date entry |
| File upload | Document submission |
| Password input | Secure entry with show/hide |
| Radios | Single selection |
| Select | Dropdown |
| Text input | Single-line text |
| Textarea | Multi-line text |
| Character count | Text with limit tracking |

## Form Structure
| Component | Description |
|-----------|-------------|
| Fieldset | Group related fields |
| Error message | Field validation feedback |
| Error summary | All errors at page top |

## Content Display
| Component | Description |
|-----------|-------------|
| Accordion | Expandable sections |
| Details | Show/hide content |
| Inset text | Important information box |
| Panel | Confirmation container |
| Summary list | Key-value display |
| Table | Data rows/columns |
| Tabs | Tabbed content |
| Tag | Category label |
| Warning text | Alert message |

## Page Structure
| Component | Description |
|-----------|-------------|
| GOV.UK header | Crown branding |
| GOV.UK footer | Standard links |
| Phase banner | Alpha/beta/live |
| Cookie banner | Consent notification |
| Notification banner | Announcements |

## Progress
| Component | Description |
|-----------|-------------|
| Task list | Progress checklist |

## Usage Guidelines

- Always use GOV.UK components as starting point
- Tested with users, meet accessibility standards
- Adapt only when research shows need
- Contribute improvements back

## Stay in the GOV.UK toolbox

If it is not in GOV.UK Frontend, do not build it. Custom CSS forks the design system and loses its accessibility testing and its consistency with other services.

**Layout and look.** Use `govuk-*` components and utility classes: spacing, typography, the grid, `govuk-inset-text`, `govuk-summary-list`, `govuk-summary-card`, `govukDetails`, `govukFieldset`. Do not add a SCSS partial or a CSS rule.

- Bad: a new SCSS partial that wraps each form section in a bordered card.
- Good: a heading for each section and `govuk-!-margin-bottom-*` utilities between them.

If a layout seems to need custom CSS, find the component or utility that does the job and propose that. If nothing in the toolbox does it, state the trade-off and ask before adding CSS.

**JavaScript.** Every page works fully without JavaScript. CSS and JavaScript only enhance it. Never copy a prototype's JavaScript behaviour as it is. Before building, triage each behaviour in this order:

1. Does GOV.UK Frontend do it? Use that.
2. If not, does a tested, accessible component from another government design system do it (MoJ, HMRC, Scottish Government)? Use that.
3. If not, why must the service have it? If nothing compels it, go back to design and say it is not needed.

**A plants-prototype design release.** Alpha research is where a pattern's
evidence is gathered, so a designer may reach step 3 in their own design
release. Their answer to "why must the service have it?" is recorded in the
release's `patterns.md`, and the pattern lives only in that release's
`assets/`. It reaches a real service as a pattern request with that
evidence, never as copied code. Every real service repo follows this
section as written.

The alphagov `accessible-autocomplete`, enhancing a native `<select>`, is an accepted component: with JavaScript off, the user gets the select.

- Bad: a drop zone that only uploads with JavaScript, copied from the prototype.
- Good: a `govukFileUpload` in a form that posts without JavaScript, enhanced by the drop zone when JavaScript runs.

## Examples

### Button
```html
<button class="govuk-button" data-module="govuk-button">
  Save and continue
</button>
```

### Text Input
```html
<div class="govuk-form-group">
  <label class="govuk-label" for="event-name">Event name</label>
  <input class="govuk-input" id="event-name" name="eventName" type="text">
</div>
```

### Error Message
```html
<div class="govuk-form-group govuk-form-group--error">
  <label class="govuk-label" for="event-name">Event name</label>
  <p class="govuk-error-message">
    <span class="govuk-visually-hidden">Error:</span> Enter an event name
  </p>
  <input class="govuk-input govuk-input--error" id="event-name" name="eventName" type="text">
</div>
```

## Accessibility

All components:
- Work with assistive technologies
- Meet WCAG 2.2 AA
- Support keyboard navigation
- Provide ARIA attributes

---

## Source: `docs/best-practices/gds/patterns.md`

# GDS Patterns

Based on [GOV.UK Design System](https://design-system.service.gov.uk/patterns/).

## Ask Users For...

| Pattern | Description |
|---------|-------------|
| Addresses | Postal addresses with appropriate fields |
| Bank details | Secure account collection |
| Dates | Separate day, month, year fields |
| Email addresses | Collection and validation |
| Equality information | Diversity monitoring |
| Names | Context-appropriate collection |
| National Insurance numbers | Collection and validation |
| Passwords | Secure entry with requirements |
| Payment card details | Card information |
| Phone numbers | Accessible format |

## Help Users To...

| Pattern | Description |
|---------|-------------|
| Check a service is suitable | Eligibility before starting |
| Check answers | Review before submitting |
| Complete multiple tasks | Multi-step guidance |
| Confirm a phone number | SMS verification |
| Confirm an email address | Email verification |
| Contact a department | Clear contact info |
| Create a username | Valid username creation |
| Create accounts | Registration flow |
| Exit a page quickly | Safe sensitive page exit |
| Navigate a service | Wayfinding |
| Start using a service | Start pages |
| Recover from validation errors | Error fixing |

## Page Types

| Pattern | Description |
|---------|-------------|
| Confirmation pages | Transaction success |
| Cookies page | Cookie preferences |
| Page not found pages | 404 handling |
| There is a problem pages | 500/error handling |
| Question pages | Question layout |
| Service unavailable pages | Downtime info |
| Step by step navigation | Linear process guide |

## Key Principles

**One thing per page:** Ask for one piece of information at a time
**Minimal friction:** Only ask for what you genuinely need
**Clear guidance:** Help users understand what's asked and why
**Error prevention:** Design to prevent, not just handle

## Common Pattern Examples

### Check Answers Page
- Show all answers in summary list
- Provide "Change" links
- Clear submit button
- Warn this is last chance to check

### Confirmation Page
- Green panel with reference number
- Explain what happens next
- Provide contact details
- Link to related services
- Include feedback link

### Start Page
- Explain what service does
- List what users need
- State eligibility requirements
- Estimate duration
- Clear "Start now" button

### Error Recovery
- Error summary at page top
- Link from summary to each error
- Inline error messages
- Explain how to fix
- Don't clear valid answers

## Usage

- Start with standard pattern
- Adapt only when research shows need
- Test adaptations with users
- Contribute improvements back

---

## Source: `docs/best-practices/gds/accessibility.md`

# GDS Accessibility

Based on [GOV.UK Design System](https://design-system.service.gov.uk/accessibility/).

## WCAG Principles (POUR)

| Principle | Meaning |
|-----------|---------|
| **Perceivable** | Information presentable to users |
| **Operable** | Navigation and components function |
| **Understandable** | Information and operations comprehensible |
| **Robust** | Works with various user agents and AT |

## Universal Design Principles

| Principle | Description |
|-----------|-------------|
| Equitable use | Design for diverse abilities |
| Flexibility | Accommodate preferences |
| Simple and intuitive | Easy to understand |
| Perceptible information | Accessible to all senses |
| Tolerance for error | Minimal mistake consequences |
| Low effort | Minimal physical/cognitive load |
| Appropriate sizing | Adequate interaction space |

## Progressive Enhancement

1. Start with semantic HTML
2. Ensure content accessible without CSS
3. JavaScript enhancements with accessible fallbacks

## Compliance

**Target:** WCAG 2.2 Level AA for all styles, components, patterns, content

**Beyond baseline (AAA):** Pursue when capacity exists and doesn't impact priorities

## Testing

### Automated (~30% of issues)
- WAVE browser plugin
- Axe browser plugin
- jest-axe, @axe-core/puppeteer
- Browser accessibility reports
- Developer tools inspection

### Manual
- Screen readers (NVDA, JAWS, VoiceOver)
- Screen magnifiers
- High contrast modes
- Speech recognition
- Keyboard-only navigation

### Checklist
- [ ] All interactive elements keyboard accessible
- [ ] Focus order logical
- [ ] Focus indicators visible
- [ ] Images have alt text
- [ ] Form fields have labels
- [ ] Errors announced to screen readers
- [ ] Colour contrast 4.5:1 for text
- [ ] Content understandable without colour
- [ ] Works at 400% zoom
- [ ] Content reflows on small screens

## Assistive Technologies

| Technology | Examples |
|------------|----------|
| Screen readers | NVDA, JAWS, VoiceOver, TalkBack |
| Screen magnifiers | ZoomText, Windows Magnifier |
| Speech recognition | Dragon, Voice Control |
| Alternative input | Switch devices, eye tracking |

## Common Issues

### Forms
- Missing/incorrect labels
- Errors not associated with fields
- Required fields not indicated
- Missing autocomplete attributes

### Navigation
- Skip links missing/broken
- Focus not managed after updates
- Keyboard traps
- Inconsistent navigation

### Content
- Missing heading structure
- Images without alt text
- Links unclear out of context
- Complex language

### Visual
- Insufficient colour contrast
- Information by colour alone
- Text cannot be resized
- Content doesn't reflow

## Implementation Checklist

- [ ] Semantic HTML used correctly
- [ ] ARIA only when necessary
- [ ] All functionality works with keyboard
- [ ] Focus management correct
- [ ] Screen reader testing completed
- [ ] Colour contrast meets requirements
- [ ] Works at 400% zoom
- [ ] Error handling accessible
- [ ] Loading states announced
- [ ] Timeouts give adequate warning

## Legal Requirements

- Public Sector Bodies Accessibility Regulations 2018
- Equality Act 2010
- WCAG 2.2 Level AA

---

## Source: `docs/best-practices/node/govuk-frontend.md`

# GOV.UK Frontend — Best Practices

Project baseline: `govuk-frontend ^6.1.0`, Nunjucks templating, Hapi.js + Vision. Used in `trade-imports-animals-frontend` and `trade-imports-ins-administration`.

---

## 1. Project setup

**Package version:** `govuk-frontend ^6.1.0`

**JavaScript initialisation** (in `public/application.js` or equivalent):

```js
import {
    createAll,
    Button,
    Checkboxes,
    ErrorSummary,
    Radios,
    SkipLink
} from 'docs/best-practices/node/govuk-frontend'

// Initialise all required components
createAll(Button)
createAll(Checkboxes)
createAll(ErrorSummary)  // auto-focuses on page load when present
createAll(Radios)
createAll(SkipLink)
```

**Nunjucks template search path** must include `node_modules/govuk-frontend/dist/` first:

```js
nunjucks.configure([
  'node_modules/govuk-frontend/dist/',    // GOV.UK templates
  'src/server/common/templates',          // project layouts
  'src/server/common/components'          // project components
], { autoescape: true, trimBlocks: true, lstripBlocks: true })
```

**Global context** (available in every template):

| Variable | Type | Purpose |
|---------|------|---------|
| `serviceName` | string | Service name for header/title |
| `userSession` | object | Authenticated user's session |
| `navigation` | array | Nav items (active state, href, text) |
| `breadcrumbs` | array | Breadcrumb trail |
| `getAssetPath` | function | Returns `/public/{file}` |
| `authEnabled` | boolean | Whether auth is active |
| `csrfToken` | string | CSRF token for forms |

---

## 2. Template inheritance — three-level chain

```
govuk/template.njk          ← GOV.UK HTML skeleton
  └── layouts/page.njk      ← project layout (header, footer, nav)
        └── {feature}.njk   ← page-specific content
```

`layouts/page.njk`:

```nunjucks
{% extends "govuk/template.njk" %}

{% block pageTitle %}{{ pageTitle }} — {{ serviceName }}{% endblock %}

{% block head %}
  <link rel="stylesheet" href="{{ getAssetPath('application.css') }}">
{% endblock %}

{% block header %}
  {% from "common/components/service-header/macro.njk" import appServiceHeader %}
  {{ appServiceHeader({ serviceName: serviceName, navigation: navigation }) }}
{% endblock %}

{% block content %}
  <div class="govuk-width-container">
    {% from "govuk/components/phase-banner/macro.njk" import govukPhaseBanner %}
    {{ govukPhaseBanner({
      tag: { text: "Beta" },
      html: 'This is a new service — <a class="govuk-link" href="/feedback">give us your feedback</a>.'
    }) }}

    <main class="govuk-main-wrapper" id="main-content" role="main">
      {% block mainContent %}{% endblock %}
    </main>
  </div>
{% endblock %}

{% block footer %}
  {% from "govuk/components/footer/macro.njk" import govukFooter %}
  {{ govukFooter({}) }}
{% endblock %}

{% block bodyEnd %}
  <script src="{{ getAssetPath('application.js') }}" type="module"></script>
{% endblock %}
```

Page template:

```nunjucks
{% from "govuk/components/input/macro.njk" import govukInput %}
{% from "govuk/components/button/macro.njk" import govukButton %}
{% from "govuk/components/error-summary/macro.njk" import govukErrorSummary %}

{% extends "layouts/page.njk" %}

{% set pageTitle = "Reference number" %}

{% block mainContent %}
  {% if errorList %}
    {{ govukErrorSummary({ titleText: "There is a problem", errorList: errorList }) }}
  {% endif %}

  <form method="POST" action="/reference">
    <input type="hidden" name="_csrf" value="{{ csrfToken }}">
    {{ govukInput({ ... }) }}
    {{ govukButton({ text: "Continue" }) }}
  </form>
{% endblock %}
```

Available blocks from `govuk/template.njk`:

| Block | Purpose |
|-------|---------|
| `pageTitle` | `<title>` |
| `head` | Additional `<head>` content |
| `bodyStart` | Before skip link (cookie banners) |
| `skipLink` | Skip to main content link |
| `header` | Page header |
| `main` / `content` | Main content wrapper |
| `footer` | Page footer |
| `bodyEnd` | Before `</body>` (scripts) |

---

## 3. Macro import syntax

**Always import at the top of the file, before `{% extends %}`:**

```nunjucks
{# Correct — imports at top #}
{% from "govuk/components/input/macro.njk" import govukInput %}
{% from "govuk/components/button/macro.njk" import govukButton %}

{% extends "layouts/page.njk" %}
```

Import multiple from one file is not supported — one `{% from %}` per component.

---

## 4. Component reference

### Text input

```nunjucks
{% from "govuk/components/input/macro.njk" import govukInput %}

{{ govukInput({
  id: "referenceNumber",
  name: "referenceNumber",
  value: referenceNumber,
  label: {
    text: "Reference number",
    classes: "govuk-label--l",
    isPageHeading: true
  },
  hint: { text: "For example, DRAFT.IMP.2026.123" },
  errorMessage: errors.referenceNumber and { text: errors.referenceNumber },
  autocomplete: "off",
  classes: "govuk-input--width-20",
  type: "text",
  spellcheck: false,
  inputmode: "text"
}) }}
```

### Radios

```nunjucks
{% from "govuk/components/radios/macro.njk" import govukRadios %}

{{ govukRadios({
  idPrefix: "requiresRegionCode",
  name: "requiresRegionCode",
  value: requiresRegionCode,
  fieldset: {
    legend: {
      text: "Does the origin have a region code?",
      isPageHeading: true,
      classes: "govuk-fieldset__legend--l"
    }
  },
  hint: { text: "Select one option" },
  errorMessage: errors.requiresRegionCode and { text: errors.requiresRegionCode },
  items: [
    { value: "yes", text: "Yes" },
    { value: "no", text: "No" },
    { value: "unsure", text: "I'm not sure",
      hint: { text: "You can find this on the import certificate" } }
  ]
}) }}
```

### Checkboxes

```nunjucks
{% from "govuk/components/checkboxes/macro.njk" import govukCheckboxes %}

{{ govukCheckboxes({
  idPrefix: "certifications",
  name: "certifications",
  fieldset: {
    legend: { text: "Which certifications apply?", classes: "govuk-fieldset__legend--m" }
  },
  hint: { text: "Select all that apply" },
  errorMessage: errors.certifications and { text: errors.certifications },
  items: [
    {
      value: "health",
      text: "Health certificate",
      checked: "health" in (certifications if certifications else [])
    },
    {
      value: "origin",
      text: "Certificate of origin",
      checked: "origin" in (certifications if certifications else []),
      conditional: { html: "<p>Upload the certificate below</p>" }
    }
  ]
}) }}
```

### Select

```nunjucks
{% from "govuk/components/select/macro.njk" import govukSelect %}

{{ govukSelect({
  id: "countryCode",
  name: "countryCode",
  label: { text: "Country of origin", classes: "govuk-label--m" },
  hint: { text: "Select the country the goods are coming from" },
  errorMessage: errors.countryCode and { text: errors.countryCode },
  value: countryCode,
  items: [{ value: "", text: "Select a country" }] + countryOptions
}) }}
```

### Button

```nunjucks
{% from "govuk/components/button/macro.njk" import govukButton %}

{{ govukButton({ text: "Continue" }) }}
{{ govukButton({ text: "Save as draft", classes: "govuk-button--secondary" }) }}
{{ govukButton({ text: "Delete", classes: "govuk-button--warning", preventDoubleClick: true }) }}
{{ govukButton({ text: "Start now", href: "/start", isStartButton: true }) }}
```

### Error summary — place before form, after h1

```nunjucks
{% from "govuk/components/error-summary/macro.njk" import govukErrorSummary %}

{% if errorList %}
  {{ govukErrorSummary({
    titleText: "There is a problem",
    errorList: errorList,
    disableAutoFocus: false
  }) }}
{% endif %}
```

`errorList` items must link to field IDs:
```js
// In controller
const errorList = Object.entries(errors).map(([field, message]) => ({
  text: message,
  href: `#${field}`   // must match the id in the corresponding govuk macro
}))
```

### Notification banner

```nunjucks
{% from "govuk/components/notification-banner/macro.njk" import govukNotificationBanner %}

{# Success #}
{{ govukNotificationBanner({
  type: "success",
  titleText: "Success",
  html: "<h3 class=\"govuk-notification-banner__heading\">Notification submitted</h3>
         <p class=\"govuk-body\">Your reference number is <strong>DRAFT.IMP.2026.1</strong></p>"
}) }}

{# Important information #}
{{ govukNotificationBanner({
  titleText: "Important",
  text: "The service will be unavailable on Saturday from 8am to 10am."
}) }}
```

### Summary list

```nunjucks
{% from "govuk/components/summary-list/macro.njk" import govukSummaryList %}

{{ govukSummaryList({
  rows: [
    {
      key: { text: "Country of origin" },
      value: { text: countryName },
      actions: {
        items: [{
          href: "/origin?returnTo=check-answers",
          text: "Change",
          visuallyHiddenText: "country of origin"
        }]
      }
    },
    {
      key: { text: "Commodity type" },
      value: { html: "<ul class=\"govuk-list\"><li>Live cattle</li><li>Live sheep</li></ul>" }
    }
  ]
}) }}
```

### Table

```nunjucks
{% from "govuk/components/table/macro.njk" import govukTable %}

{{ govukTable({
  caption: "Import notifications",
  captionClasses: "govuk-table__caption--m",
  firstCellIsHeader: true,
  head: [
    { text: "Reference" },
    { text: "Status" },
    { text: "Created", format: "numeric" }
  ],
  rows: notifications | map(n => [
    { html: "<a href=\"/notifications/" + n.referenceNumber + "\">" + n.referenceNumber + "</a>" },
    { text: n.status },
    { text: n.createdAt | formatDate("d MMM yyyy"), format: "numeric" }
  ])
}) }}
```

### Pagination

```nunjucks
{% from "govuk/components/pagination/macro.njk" import govukPagination %}

{{ govukPagination({
  previous: { href: "/notifications?page=" + (currentPage - 1) } if currentPage > 1,
  next: { href: "/notifications?page=" + (currentPage + 1) } if hasNextPage,
  items: paginationItems
}) }}
```

### Breadcrumbs

```nunjucks
{% from "govuk/components/breadcrumbs/macro.njk" import govukBreadcrumbs %}

{{ govukBreadcrumbs({
  items: [
    { text: "Home", href: "/" },
    { text: "Notifications", href: "/notifications" },
    { text: "New notification" }
  ],
  collapseOnMobile: true
}) }}
```

### Back link

```nunjucks
{% from "govuk/components/back-link/macro.njk" import govukBackLink %}
{{ govukBackLink({ text: "Back", href: backLink }) }}
```

### Tag

```nunjucks
{% from "govuk/components/tag/macro.njk" import govukTag %}

{{ govukTag({ text: "Draft", classes: "govuk-tag--grey" }) }}
{{ govukTag({ text: "Approved", classes: "govuk-tag--green" }) }}
{{ govukTag({ text: "Rejected", classes: "govuk-tag--red" }) }}
```

Tag colour modifiers: `govuk-tag--grey`, `govuk-tag--green`, `govuk-tag--turquoise`, `govuk-tag--blue`, `govuk-tag--purple`, `govuk-tag--pink`, `govuk-tag--red`, `govuk-tag--orange`, `govuk-tag--yellow`

### Details (expandable)

```nunjucks
{% from "govuk/components/details/macro.njk" import govukDetails %}

{{ govukDetails({
  summaryText: "Help with region codes",
  text: "A region code is a two-letter code identifying the region within the country of origin."
}) }}
```

### Inset text

```nunjucks
{% from "govuk/components/inset-text/macro.njk" import govukInsetText %}

{{ govukInsetText({
  text: "You can only import goods from approved countries."
}) }}
```

### Warning text

```nunjucks
{% from "govuk/components/warning-text/macro.njk" import govukWarningText %}

{{ govukWarningText({
  text: "You can be fined up to £5,000 if you provide false information.",
  iconFallbackText: "Warning"
}) }}
```

### Panel (confirmation)

```nunjucks
{% from "govuk/components/panel/macro.njk" import govukPanel %}

{{ govukPanel({
  titleText: "Application submitted",
  html: "Your reference number<br><strong>DRAFT.IMP.2026.123</strong>"
}) }}
```

### Date input

```nunjucks
{% from "govuk/components/date-input/macro.njk" import govukDateInput %}

{{ govukDateInput({
  id: "arrivalDate",
  namePrefix: "arrivalDate",
  fieldset: {
    legend: {
      text: "What is the expected arrival date?",
      isPageHeading: true,
      classes: "govuk-fieldset__legend--l"
    }
  },
  hint: { text: "For example, 27 3 2026" },
  errorMessage: errors.arrivalDate and { text: errors.arrivalDate },
  items: [
    { name: "day",   label: { text: "Day" },   classes: "govuk-input--width-2", value: arrivalDate.day },
    { name: "month", label: { text: "Month" }, classes: "govuk-input--width-2", value: arrivalDate.month },
    { name: "year",  label: { text: "Year" },  classes: "govuk-input--width-4", value: arrivalDate.year }
  ]
}) }}
```

---

## 5. Form patterns

### Complete form with error handling

```nunjucks
{% from "govuk/components/error-summary/macro.njk" import govukErrorSummary %}
{% from "govuk/components/select/macro.njk" import govukSelect %}
{% from "govuk/components/radios/macro.njk" import govukRadios %}
{% from "govuk/components/button/macro.njk" import govukButton %}

{% extends "layouts/page.njk" %}

{% set pageTitle = "Where are the goods coming from?" %}

{% block mainContent %}
  {# Error summary — always before the form, always present in DOM when errors exist #}
  {% if errorList %}
    {{ govukErrorSummary({
      titleText: "There is a problem",
      errorList: errorList
    }) }}
  {% endif %}

  <form method="POST" action="/origin" novalidate>
    {# CSRF token — always include #}
    <input type="hidden" name="_csrf" value="{{ csrfToken }}">

    {{ govukSelect({
      id: "countryCode",
      name: "countryCode",
      label: { text: "Country of origin", classes: "govuk-label--m" },
      hint: { text: "Select the country the goods are coming from" },
      errorMessage: errors.countryCode and { text: errors.countryCode },
      value: countryCode,
      items: [{ value: "", text: "Select a country" }] + countryOptions
    }) }}

    {{ govukRadios({
      idPrefix: "requiresRegionCode",
      name: "requiresRegionCode",
      value: requiresRegionCode,
      fieldset: {
        legend: { text: "Does the origin have a region code?", classes: "govuk-fieldset__legend--m" }
      },
      errorMessage: errors.requiresRegionCode and { text: errors.requiresRegionCode },
      items: [
        { value: "yes", text: "Yes" },
        { value: "no", text: "No" }
      ]
    }) }}

    {{ govukButton({ text: "Continue" }) }}
  </form>
{% endblock %}
```

### Controller — build errorList for error summary

```js
// controller.js
const { error, value } = originSchema.validate(request.payload, { abortEarly: false })

if (error) {
  const errors = Object.fromEntries(
    error.details.map(d => [d.context.key, d.message])
  )
  const errorList = Object.entries(errors).map(([field, message]) => ({
    text: message,
    href: `#${field}`   // must match the `id` in the govuk macro
  }))
  return h.view('origin/origin', {
    ...request.payload,  // re-populate form with submitted values
    errors,
    errorList
  })
}

// Valid — POST-Redirect-GET
await notificationClient.save(request, value)
return h.redirect('/commodities')
```

---

## 6. Page layout patterns

### Question page (one question per page — GDS pattern)

```nunjucks
{% from "govuk/components/radios/macro.njk" import govukRadios %}
{% from "govuk/components/button/macro.njk" import govukButton %}
{% from "govuk/components/back-link/macro.njk" import govukBackLink %}

{% extends "layouts/page.njk" %}
{% set pageTitle = "Does the consignment require a health certificate?" %}

{% block mainContent %}
  {{ govukBackLink({ text: "Back", href: "/origin" }) }}

  <form method="POST" novalidate>
    <input type="hidden" name="_csrf" value="{{ csrfToken }}">

    {# Single question — fieldset legend IS the page heading #}
    {{ govukRadios({
      idPrefix: "requiresHealthCertificate",
      name: "requiresHealthCertificate",
      value: requiresHealthCertificate,
      fieldset: {
        legend: {
          text: pageTitle,
          isPageHeading: true,
          classes: "govuk-fieldset__legend--l"
        }
      },
      errorMessage: errors.requiresHealthCertificate and { text: errors.requiresHealthCertificate },
      items: [{ value: "yes", text: "Yes" }, { value: "no", text: "No" }]
    }) }}

    {{ govukButton({ text: "Continue" }) }}
  </form>
{% endblock %}
```

### Check your answers

```nunjucks
{% from "govuk/components/summary-list/macro.njk" import govukSummaryList %}
{% from "govuk/components/button/macro.njk" import govukButton %}

{% extends "layouts/page.njk" %}
{% set pageTitle = "Check your answers before submitting" %}

{% block mainContent %}
  <h1 class="govuk-heading-l">{{ pageTitle }}</h1>

  {{ govukSummaryList({
    rows: [
      {
        key: { text: "Country of origin" },
        value: { text: countryName },
        actions: { items: [{ href: "/origin?returnTo=check-answers", text: "Change", visuallyHiddenText: "country of origin" }] }
      },
      {
        key: { text: "Commodity" },
        value: { text: commodityName },
        actions: { items: [{ href: "/commodities?returnTo=check-answers", text: "Change", visuallyHiddenText: "commodity" }] }
      }
    ]
  }) }}

  <form method="POST" action="/check-answers">
    <input type="hidden" name="_csrf" value="{{ csrfToken }}">
    {{ govukButton({ text: "Accept and submit", preventDoubleClick: true }) }}
  </form>
{% endblock %}
```

### Confirmation page

```nunjucks
{% from "govuk/components/panel/macro.njk" import govukPanel %}

{% extends "layouts/page.njk" %}
{% set pageTitle = "Application submitted" %}

{% block mainContent %}
  {{ govukPanel({
    titleText: "Application submitted",
    html: "Your reference number<br><strong>" + referenceNumber + "</strong>"
  }) }}

  <p class="govuk-body">We have sent a confirmation to <strong>{{ userEmail }}</strong>.</p>

  <h2 class="govuk-heading-m">What happens next</h2>
  <p class="govuk-body">...</p>

  <p class="govuk-body">
    <a class="govuk-link" href="/notifications">View all notifications</a>
  </p>
{% endblock %}
```

---

## 7. Typography, spacing, and layout

**Typography:**

```html
<h1 class="govuk-heading-xl">Extra large heading</h1>
<h2 class="govuk-heading-l">Large heading</h2>
<h3 class="govuk-heading-m">Medium heading</h3>
<h4 class="govuk-heading-s">Small heading</h4>
<p class="govuk-body-l">Large body text</p>
<p class="govuk-body">Standard body text (default)</p>
<p class="govuk-body-s">Small body text</p>
<p class="govuk-body-lead">Lead paragraph (introductory)</p>
<a class="govuk-link" href="/path">Link text</a>
<a class="govuk-link govuk-link--no-visited-state" href="/path">Link (no purple visited)</a>
```

**Spacing overrides:**

```html
<p class="govuk-!-margin-top-6">6 units margin top</p>
<p class="govuk-!-margin-bottom-0">No bottom margin</p>
<div class="govuk-!-padding-4">4 units padding all sides</div>
```

Scale: 0, 1 (5px), 2 (10px), 3 (15px), 4 (20px), 5 (25px), 6 (30px), 7 (40px), 8 (50px), 9 (60px)

**Grid:**

```html
<div class="govuk-grid-row">
  <div class="govuk-grid-column-two-thirds">
    <!-- Main content (forms, questions) -->
  </div>
  <div class="govuk-grid-column-one-third">
    <!-- Sidebar -->
  </div>
</div>

<!-- Full width -->
<div class="govuk-grid-row">
  <div class="govuk-grid-column-full">
    <!-- Tables, wide content -->
  </div>
</div>
```

Grid column options: `full`, `one-half`, `one-third`, `two-thirds`, `one-quarter`, `three-quarters`

---

## 8. Accessibility

**What GOV.UK Frontend handles automatically:**
- ARIA `role="alert"` on error summary (triggers screen reader announcement)
- `aria-describedby` linking inputs to hint/error text
- `aria-expanded` on details component
- Keyboard navigation for all interactive components
- Focus management via `ErrorSummary.init()` (auto-focus on page load)
- High contrast mode compatibility
- Reduced motion support

**What you must do:**
- One `<h1>` per page — use `isPageHeading: true` on the main legend/label
- Meaningful `<title>` — `{% block pageTitle %}{{ pageTitle }} — {{ serviceName }}{% endblock %}`
- Include `<main id="main-content">` with skip link targeting it
- Error summary `errorList` items must `href` to the correct field ID
- `visuallyHiddenText` on "Change" links in summary lists (for screen readers)
- `autocomplete` on personal data fields — WCAG 1.3.5 requirement:

```nunjucks
{{ govukInput({
  id: "firstName",
  name: "firstName",
  autocomplete: "given-name",  // WCAG 1.3.5
  label: { text: "First name" }
}) }}
```

Common `autocomplete` values: `given-name`, `family-name`, `email`, `tel`, `bday`, `street-address`, `postal-code`

---

## 9. Custom project components

Before adding a component, a CSS rule or any JavaScript behaviour, follow "Stay in the GOV.UK toolbox" in `../gds/components.md`: GOV.UK Frontend first, every page works without JavaScript, and each prototype behaviour is triaged before it is built.

Components follow the `macro.njk` + `template.njk` pattern under `src/server/common/components/`:

```nunjucks
{# appHeading — page heading with optional caption #}
{% from "common/components/heading/macro.njk" import appHeading %}

{{ appHeading({
  text: "Where are the goods coming from?",
  caption: "New import notification",
  classes: "govuk-heading-xl"
}) }}
```

```nunjucks
{# appServiceHeader — project service header #}
{% from "common/components/service-header/macro.njk" import appServiceHeader %}

{{ appServiceHeader({
  serviceName: serviceName,
  navigation: navigation,
  signOutHref: "/auth/sign-out"
}) }}
```

---

## 10. Common mistakes

**1. Wrong import path**
```nunjucks
{# Wrong #}
{% from "govuk-frontend/components/input/macro.njk" import govukInput %}
{% from "node_modules/govuk-frontend/components/input/macro.njk" import govukInput %}

{# Correct #}
{% from "govuk/components/input/macro.njk" import govukInput %}
```

**2. Importing macros inside blocks**
```nunjucks
{# Wrong #}
{% extends "layouts/page.njk" %}
{% block mainContent %}
  {% from "govuk/components/input/macro.njk" import govukInput %}  {# too late #}

{# Correct #}
{% from "govuk/components/input/macro.njk" import govukInput %}
{% extends "layouts/page.njk" %}
```

**3. Forgetting `isPageHeading: true` on question pages**
```nunjucks
{# Wrong — no visible h1 for screen readers #}
{{ govukRadios({ fieldset: { legend: { text: "Question?" } } }) }}

{# Correct #}
{{ govukRadios({ fieldset: { legend: { text: "Question?", isPageHeading: true, classes: "govuk-fieldset__legend--l" } } }) }}
```

**4. Error summary items not linking to field IDs**
```js
// Wrong — href doesn't match the id in the govukSelect macro
{ text: "Select a country", href: "#country" }

// Correct — matches id: "countryCode" in govukSelect
{ text: "Select a country", href: "#countryCode" }
```

**5. Omitting CSRF token**
```nunjucks
{# Wrong #}
<form method="POST" action="/submit">

{# Correct #}
<form method="POST" action="/submit">
  <input type="hidden" name="_csrf" value="{{ csrfToken }}">
```

**6. Passing string instead of error object**
```nunjucks
{# Wrong — errorMessage expects an object {text: '...'} #}
{{ govukInput({ errorMessage: errors.field }) }}

{# Correct #}
{{ govukInput({ errorMessage: errors.field and { text: errors.field } }) }}
```

**7. Placing error summary inside the form**
```nunjucks
{# Wrong #}
<form>
  {{ govukErrorSummary({ ... }) }}

{# Correct — error summary is before the form element #}
{{ govukErrorSummary({ ... }) }}
<form>
```

**8. Not re-populating form values after validation failure**
```js
// Wrong — user loses their input
return h.view('origin/origin', { errors, errorList })

// Correct — spread payload to re-populate fields
return h.view('origin/origin', {
  ...request.payload,
  errors,
  errorList
})
```

**9. Using `<button>` markup directly**
```nunjucks
{# Wrong — bypasses double-click prevention, GOV.UK styling, accessible type attribute #}
<button class="govuk-button">Continue</button>

{# Correct #}
{{ govukButton({ text: "Continue" }) }}
```

**10. Using `href="#"` on back links**
```nunjucks
{# Wrong #}
{{ govukBackLink({ text: "Back", href: "#" }) }}

{# Correct — real URL or JavaScript history.back() #}
{{ govukBackLink({ text: "Back", href: backLink }) }}
```

**11. Missing `visuallyHiddenText` on "Change" links**
```nunjucks
{# Wrong — screen reader says "Change Change Change" #}
actions: { items: [{ href: "/edit", text: "Change" }] }

{# Correct — screen reader says "Change country of origin" #}
actions: { items: [{ href: "/edit", text: "Change", visuallyHiddenText: "country of origin" }] }
```

**12. Using `html` param with user input (XSS)**
```nunjucks
{# Wrong — XSS if userText contains HTML #}
{{ govukSummaryList({ rows: [{ value: { html: userText } }] }) }}

{# Correct — use text for user-provided values #}
{{ govukSummaryList({ rows: [{ value: { text: userText } }] }) }}
```

**13. Breaking heading hierarchy**
```nunjucks
{# Wrong — skips from h1 to h3 #}
<h1 class="govuk-heading-l">Page title</h1>
<h3 class="govuk-heading-m">Section</h3>

{# Correct — sequential hierarchy #}
<h1 class="govuk-heading-l">Page title</h1>
<h2 class="govuk-heading-m">Section</h2>
```

**14. Not adding `autocomplete` to personal data fields**
```nunjucks
{# Wrong — fails WCAG 1.3.5 for personal data fields #}
{{ govukInput({ id: "email", name: "email", label: { text: "Email" } }) }}

{# Correct #}
{{ govukInput({ id: "email", name: "email", autocomplete: "email", label: { text: "Email" } }) }}
```

**15. Duplicate `<h1>` from `appHeading` + `isPageHeading: true`**

A page either uses the project `appHeading` macro **or** sets `isPageHeading: true` on the main form macro — never both. Both produce an `<h1>`, and two h1s on a page is a WCAG 1.3.1 violation.

```nunjucks
{# Wrong — two h1s on the page #}
{{ appHeading({ text: "Choose commodity" }) }}
{{ govukSelect({
  label: { text: "Choose commodity", isPageHeading: true, classes: "govuk-label--l" },
  ...
}) }}

{# Correct — pick one. For form-led pages, the macro's label is the page heading. #}
{{ govukSelect({
  label: { text: "Choose commodity", isPageHeading: true, classes: "govuk-label--l" },
  ...
}) }}
```

**16. Tables without a `<caption>`**

A `<table>` rendered next to a heading is not programmatically associated with it. Screen readers announce the table cold, with no context. Add a `<caption>` — visually hidden if the table sits under a visible heading.

```nunjucks
{# Wrong — no association between heading and table #}
<h2 class="govuk-heading-m">Documents added</h2>
<table class="govuk-table">
  <thead>...</thead>
</table>

{# Correct — caption is the table's accessible name #}
<table class="govuk-table">
  <caption class="govuk-visually-hidden">Documents added</caption>
  <thead>...</thead>
</table>

{# Or visible caption (use govuk-table__caption--m, not govuk-body) #}
<table class="govuk-table">
  <caption class="govuk-table__caption govuk-table__caption--m">Documents added</caption>
  <thead>...</thead>
</table>
```

**17. Inputs inside table rows without per-row labels**

The column header alone is not sufficient for a per-row input. A screen reader user navigating the inputs hears "5" without knowing which item or row it belongs to. Give each input an `aria-label` that includes the row context.

```nunjucks
{# Wrong — input has no row context for screen readers #}
<td class="govuk-table__cell">
  <input class="govuk-input govuk-input--width-3" name="count-{{ item.id }}" type="number">
</td>

{# Correct — aria-label binds the input to its row #}
<td class="govuk-table__cell">
  <input class="govuk-input govuk-input--width-3"
         name="count-{{ item.id }}"
         type="number"
         aria-label="Quantity for {{ item.name }}">
</td>
```

**18. `disabled` on non-form buttons that should remain perceivable**

The HTML `disabled` attribute removes a button from the keyboard tab order and the accessibility tree. For a "Continue" button that's blocked because some upstream condition isn't met (documents still scanning, no items added), use `aria-disabled="true"` paired with `aria-describedby` so screen reader users can still find the button and hear *why* it's blocked.

```nunjucks
{# Wrong — button vanishes from keyboard navigation, no explanation #}
{{ govukButton({ text: "Continue", disabled: true, href: "/next" }) }}

{# Correct — button stays focusable; screen reader hears the reason #}
<p id="cannot-continue-reason" class="govuk-visually-hidden">
  You cannot continue until all documents have been scanned.
</p>
{{ govukButton({
  text: "Continue",
  href: "/next",
  attributes: {
    'aria-disabled': 'true',
    'aria-describedby': 'cannot-continue-reason'
  }
}) }}
```

The handler / client-side code is responsible for actually preventing the action — `aria-disabled` is purely for assistive tech.

---

## Source: `docs/best-practices/node/code-style.md`

# JavaScript / TypeScript — Code Style

Project baseline: Node >= 26, ESM modules throughout. These conventions apply across all Node.js repos in this workspace.

The house rules in `.claude/rules/code-quality.md` apply on top of these 16 rules and win where they differ.

---

## 1. Do one thing

Every function should have a single, clear responsibility. If you find yourself writing "and" when describing what a function does, split it.

```js
// bad — fetches AND transforms AND validates
const processUserData = async (id) => {
  const response = await fetch(`/users/${id}`)
  const data = await response.json()
  if (!data.name) throw new Error('missing name')
  return { ...data, name: data.name.trim().toLowerCase() }
}

// good — each step is its own concern
const fetchUser = (id) => fetch(`/users/${id}`).then((res) => res.json())
const normaliseUser = (user) => ({ ...user, name: user.name.trim().toLowerCase() })
const validateUser = (user) => {
  if (!user.name) throw new Error('missing name')
  return user
}

const processUser = async (id) => fetchUser(id).then(validateUser).then(normaliseUser)
```

---

## 2. Prefer fat-arrow functions

Use fat arrows for all functions that are not class methods or top-level named exports requiring hoisting.

```js
// bad
function double(value) {
  return value * 2
}

// good
const double = (value) => value * 2
```

Single-expression bodies should drop the braces and `return`:

```js
// bad
const isActive = (user) => {
  return user.status === 'active'
}

// good
const isActive = (user) => user.status === 'active'
```

---

## 3. Drop unnecessary braces and returns

Braces and explicit `return` add noise. Remove them when the body is a single expression.

```js
// array methods — no braces needed
const names = users.map((user) => user.name)
const admins = users.filter((user) => user.role === 'admin')
const total = orders.reduce((sum, order) => sum + order.amount, 0)

// chained pipelines read left-to-right without clutter
const adminNames = users
  .filter((user) => user.role === 'admin')
  .map((user) => user.name)
  .sort()
```

Exception: multi-step logic that would be unreadable on one line should stay in a block — clarity beats brevity.

---

## 4. Prefer functional style

Reach for `map`, `filter`, `reduce`, `find`, and `flatMap` over imperative loops. Avoid mutating arrays or objects in place.

```js
// bad — mutation, imperative loop
const result = []
for (const item of items) {
  if (item.active) {
    result.push(item.id)
  }
}

// good
const result = items.filter((item) => item.active).map((item) => item.id)
```

Use spread and object rest to produce new values rather than mutating:

```js
// bad
user.name = 'Alice'

// good
const updatedUser = { ...user, name: 'Alice' }
```

---

## 5. Small, composed functions over large blocks

Break logic into small named functions and compose them. Named functions act as inline documentation — a well-named helper removes the need for a comment.

```js
// bad — one large function doing everything
const buildEmailPayload = (order) => {
  const items = order.lines
    .filter((line) => line.quantity > 0)
    .map((line) => `${line.name} x${line.quantity}`)
  const total = order.lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  const greeting = order.customer.preferredName ?? order.customer.firstName
  return {
    to: order.customer.email,
    subject: `Order ${order.ref} confirmed`,
    body: `Hi ${greeting},\n\n${items.join('\n')}\n\nTotal: £${total.toFixed(2)}`
  }
}

// good — each helper tells a story
const activeLines = (lines) => lines.filter((line) => line.quantity > 0)
const formatLine = (line) => `${line.name} x${line.quantity}`
const orderTotal = (lines) => lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
const displayName = (customer) => customer.preferredName ?? customer.firstName

const buildEmailPayload = (order) => ({
  to: order.customer.email,
  subject: `Order ${order.ref} confirmed`,
  body: [
    `Hi ${displayName(order.customer)},`,
    '',
    ...activeLines(order.lines).map(formatLine),
    '',
    `Total: £${orderTotal(order.lines).toFixed(2)}`
  ].join('\n')
})
```

---

## 6. Naming

Names should reveal intent. Never use single-character variable names. Avoid abbreviations and generic names like `data`, `info`, `obj`, `temp`.

```js
// bad
const d = await getData(id)
const fn = (user) => user.active
const users = items.filter((u) => u.active)

// good
const user = await fetchUser(id)
const isActive = (user) => user.active
const activeUsers = users.filter((user) => user.active)
```

This applies everywhere — including inline callbacks and destructured parameters:

```js
// bad
orders.reduce((a, b) => a + b.total, 0)
items.map(({ n, v }) => `${n}: ${v}`)

// good
orders.reduce((total, order) => total + order.total, 0)
items.map(({ name, value }) => `${name}: ${value}`)
```

Name a parameter or local for what it holds at that point, not for its type or source:

```js
// bad
const findLiveAddress = async (orgId, id) => { ... }

// good
const findLiveAddress = async (organisationId, addressId) => { ... }
```

Boolean variables and functions should read as predicates:

```js
const isValid = (value) => value !== null && value !== undefined
const hasPermission = (user, action) => user.roles.includes(action)
```

### The naming test

A name must predict what the code returns and what it changes. Read the body, then ask: did the name tell me both? If not, rename it or split the code until it does. A name that needs a comment to explain it fails this test.

```js
// bad — returns the kept lines and a count; "dropped by" names neither
const linesDroppedBy = (lines, commodityType) => ...
const { kept, removed } = linesDroppedBy(linesOf(current), value.commodityType)

// good — the name says what comes back
const keepLinesAllowedBy = (lines, commodityType) => ...
```

```js
// bad — a comment decodes the name, and the name hides which states it covers
// c-201: an amendment opens with no errors; Continue refused shows them.
const holdsSilently = readOnly || (journey.status === state.AMEND && !refused)

// good — the name carries the meaning, so the comment goes
const hidesAnswerErrors = readOnly || (journey.status === state.AMEND && !refused)
```

```js
// bad — "report" promises a read, but this also clears expired faults
report () {
  return { integrations: [...states.values()].map((state) => reportOf(state, now())) }
}

// good — the side effect has its own name; report() only reads
clearExpiredFaults()
report()
```

### No metaphors

Name the behaviour, not its effect. A metaphor makes the reader open the file to find out what happens.

```js
// bad
const lightenRemote = () => ...
const slimRepo = () => ...

// good
const excludeGhPagesFromFetch = () => ...
const pruneGhPagesObjects = () => ...
```

### No positional boolean flags

A bare `true` or `false` at a call site says nothing. Pass a named option, or split the function.

```js
// bad
saveActions(true, false, true)

// good
saveActions({ readOnly: true, showCancel: true })
```

The same applies to Nunjucks macros and Java methods.

### One concept, one name

One value keeps one name from the request header to the repository, and across twin repos. A rename covers the concept's whole vocabulary: keys, variables, copy keys and test titles. Search for the concept word, not only the old identifier.

```js
// bad — four names for the person who owns the notification
headers['User-Id']
const { userId } = request.auth
notification.ownerId
// "actor id" in a log line (fields: ../logging.md)

// good — one name everywhere
headers['User-Id']
const { userId } = request.auth
notification.userId
logger.info(userFields({ userId }), 'Notification saved')
```

---

## 7. Destructuring and defaults

Destructure early to reduce repeated property access:

```js
// bad
const greet = (user) => `Hello ${user.profile.firstName} ${user.profile.lastName}`

// good
const greet = ({ profile: { firstName, lastName } }) => `Hello ${firstName} ${lastName}`
```

Use default parameter values rather than guard clauses where possible:

```js
// bad
const paginate = (items, page, size) => {
  const currentPage = page ?? 1
  const pageSize = size ?? 20
  return items.slice((currentPage - 1) * pageSize, currentPage * pageSize)
}

// good
const paginate = (items, page = 1, size = 20) => items.slice((page - 1) * size, page * size)
```

---

## 8. Early returns over nested conditionals

Return early to eliminate nesting. The happy path should be the last thing in the function.

```js
// bad
const processPayment = (payment) => {
  if (payment) {
    if (payment.amount > 0) {
      if (payment.currency === 'GBP') {
        return charge(payment)
      }
    }
  }
}

// good
const processPayment = (payment) => {
  if (!payment) return null
  if (payment.amount <= 0) return null
  if (payment.currency !== 'GBP') return null
  return charge(payment)
}
```

---

## 9. Avoid clever one-liners at the expense of clarity

Functional and terse is good. Clever and unreadable is not. When a pipeline becomes hard to follow, name the intermediate steps.

```js
// too clever
const result = data.reduce((acc, { key, val }) => ({ ...acc, [key]: (acc[key] ?? []).concat(val) }), {})

// better — name what you're building
const groupByKey = (items) =>
  items.reduce((groups, { key, value }) => {
    const existing = groups[key] ?? []
    return { ...groups, [key]: [...existing, value] }
  }, {})

const result = groupByKey(data)
```

A pipeline is not readable just because it is functional. When a `map`, `filter` or `flatMap` callback branches, returns early or derives a value in several steps, move each case into a named helper so the top function reads as a few named steps.

---

## 10. Module exports

Prefer named exports. Default exports make refactoring harder and IDE support weaker.

```js
// bad
export default function formatDate(date) { ... }

// good
export const formatDate = (date) => ...
```

Prefer more nesting to less. Group related modules in a folder, and split a crowded module into small modules inside that folder. A folder holding one small module is fine.

```
// bad — one crowded module
src/utils/date.js          formatDate, parseDate, isExpired, addWorkingDays, welshMonthName

// good — a folder of small modules
src/utils/date/format.js
src/utils/date/parse.js
src/utils/date/expiry.js
src/utils/date/working-days.js
src/utils/date/welsh-month-names.js
```

Push back on a deeper folder only when it breaks a layer rule (for example the repo's dependency-cruiser checks) or when its name misleads.

---

## 11. `const` over `let`, never `var`

Default to `const`. Only reach for `let` when you genuinely need to reassign. Never use `var`.

```js
// bad
var count = 0
let name = 'Alice'  // never reassigned

// good
const name = 'Alice'

// let is justified here
let retries = 0
while (retries < 3) {
  retries++
}
```

If you find yourself needing `let` for a value built up over time, that is usually a sign to use `map`, `filter`, or `reduce` instead.

---

## 12. Optional chaining and nullish coalescing

Use `?.` and `??` to handle absent values without verbose null checks.

```js
// bad
const city = user && user.address && user.address.city
const label = value !== null && value !== undefined ? value : 'unknown'

// good
const city = user?.address?.city
const label = value ?? 'unknown'
```

Prefer `??` over `||` for defaults — `||` triggers on any falsy value (`0`, `''`, `false`), which is rarely what you want:

```js
// bad — treats 0 and '' as missing
const count = total || 0
const title = input || 'Untitled'

// good — only falls back when null or undefined
const count = total ?? 0
const title = input ?? 'Untitled'
```

---

## 13. No magic numbers or strings

Extract bare literals that carry meaning into named constants. The name documents the intent; the constant makes it easy to change.

```js
// bad
if (user.role === 3) { ... }
setTimeout(sync, 86400000)
if (password.length < 8) { ... }

// good
const ROLE_ADMIN = 3
const ONE_DAY_MS = 24 * 60 * 60 * 1000
const MIN_PASSWORD_LENGTH = 8

if (user.role === ROLE_ADMIN) { ... }
setTimeout(sync, ONE_DAY_MS)
if (password.length < MIN_PASSWORD_LENGTH) { ... }
```

A literal value used by one function lives in that function. Module scope is for values the module shares, and for module set-up such as a logger, a template path or a value a test imports.

```js
// bad — a module constant that only one function reads
const PARSE_BASE = 'https://relative-path.invalid'
const toInsPath = (path) => new URL(path, PARSE_BASE) /* ... */

// good — the constant sits beside its one use
const toInsPath = (path) => {
  const standInOrigin = 'https://relative-path.invalid'
  /* ... new URL(path, standInOrigin) ... */
}
```

---

## 14. Prefer `async`/`await`

Use `async`/`await` over `.then()` chains. It reads sequentially, handles errors uniformly with `try`/`catch`, and is easier to debug.

```js
// bad
const loadDashboard = (userId) =>
  fetchUser(userId)
    .then((user) => fetchPermissions(user.role))
    .then((permissions) => fetchWidgets(permissions))
    .catch((err) => logger.error(err))

// good
const loadDashboard = async (userId) => {
  const user = await fetchUser(userId)
  const permissions = await fetchPermissions(user.role)
  return fetchWidgets(permissions)
}
```

Exception: short single-expression pipelines where `.then()` reads cleanly as a transformation are fine:

```js
const fetchUser = (id) => fetch(`/users/${id}`).then((res) => res.json())
```

---

## 15. Self-documenting code — no comments

Code is near-bare of comments. Names and structure carry the meaning. Comments drift out of step with the code; a name is read at every call site, so a wrong one gets noticed.

When you feel the urge to write a comment, rename or extract a function instead:

```js
// bad — comment compensating for a poor name
// multiply by 1.2 to add VAT
const total = subtotal * 1.2

// bad — comment describing what the code does
// filter out inactive users and get their IDs
const result = users.filter((user) => user.active).map((user) => user.id)

// good — the code reads as its own explanation
const VAT_MULTIPLIER = 1.2
const totalWithVat = subtotal * VAT_MULTIPLIER

const activeUserIds = users.filter((user) => user.active).map((user) => user.id)
```

A comment that describes other code is wrong as soon as that code changes, and nobody editing the other code sees it. Never describe callers, other modules, the backend, a library, the UI or a test. Put the guarantee in code where it is enforced:

```js
// bad — describes the library and the route config, not the line below
// Hapi validates the full payload before route handlers run,
// so by the time we reach here the token is guaranteed present.
const { token } = request.payload

// good — the route's own validation states the guarantee; the handler needs no comment
export const confirmRoute = {
  method: 'POST',
  path: '/confirm',
  options: {
    validate: { payload: Joi.object({ token: Joi.string().required() }) }
  },
  handler: (request, h) => confirmToken(request.payload.token, h)
}
```

Rationale (why a rule exists, a ruling, a known gotcha) goes in the repo's `docs/` or the behaviour spec, where it is found and kept up to date. If deleting a comment would lose a fact that is in neither, move that fact to `docs/`.

No history in code. Git holds it.

```js
// bad
// Renamed from telephone in the contact-details rework.
// The country hint used to say "Start typing to search for a country."
const REMOVED_INTERNAL_REFERENCE_LIMIT = 'It can be up to 58 characters.'

// good — the code and its tests state how things are now
await expect(field).toHaveAccessibleDescription(copy.internalReference.hint)
```

No ticket keys, backlog or ruling ids, release names or session words in comments or test titles:

```js
// bad
// EUDPA-310: options come from reference data.
// c-201: an amendment opens with no errors.
test('shows the region hint, as in the real service', ...)

// good — no comment; the test title says what it proves
test('shows the region question with the health-certificate hint', ...)
```

When a comment is stale, delete it. Do not reword it. When a comment explains a name, the name is the defect: rename, then delete the comment in the same change.

The only doc comments allowed state the contract of an exported public API. See `docs/best-practices/doc-comments/jsdoc.md`.

---

## 16. Modern array and object methods

Prefer built-in methods over manual implementations. They are more readable and signal intent clearly.

```js
// last element — no need to compute length
const last = items.at(-1)

// searching from the end
const lastError = events.findLast((event) => event.type === 'error')

// check a condition holds for every item
const allApproved = items.every((item) => item.approved)

// check at least one item matches
const hasErrors = items.some((item) => item.type === 'error')

// flatten one level and map in one pass
const tags = posts.flatMap((post) => post.tags)

// group into an object by a key (Node 22+)
const byStatus = Object.groupBy(orders, (order) => order.status)

// build an object from entries
const index = Object.fromEntries(users.map((user) => [user.id, user]))
```

---

## Running packages with `npx`

Not a style rule, but it applies to every script, CI step and doc example. Unscoped package names on npm can be taken by anyone, so a bare binary name can run a stranger's code.

```sh
# bad — runs whatever package is called "lhci"
npx lhci autorun

# good — the scoped package, or a script that resolves through node_modules
npx @lhci/cli autorun
npm run lighthouse
```

If you are not sure what a name resolves to, check with `npm view <name>` first. In CI, install with `npm ci` and call an `npm run` script.

---

## Source: `docs/best-practices/node/testing/frontend.md`

# Testing Node services

Applies to the Node frontends (`trade-imports-animals-frontend`, `trade-imports-plants-frontend`, `trade-imports-ins-administration`, `trade-imports-ins-frontend`) and to `tim/`. The house rules in `.claude/rules/code-quality.md` come first. `tim/` adds its own rules in `tim/.claude/rules/test-patterns.md`.

Unit tests use **Vitest** in a Node environment. Feature integration tests (FIT) are Playwright specs that live in each frontend under `fit/` and in each feature's `fit/` folder. End-to-end tests live in `trade-imports-ins-tests`.

```bash
npm test            # unit tests, with coverage
npm run test:watch  # unit tests, watch mode
npm run test:fit    # Playwright feature integration tests
```

---

## 1. Test input and output

A test gives the code an input and checks what comes out. What comes out is something a user, a caller or support can see:

- a return value or a thrown error
- the rendered view and its context, a redirect or a status code
- the answers stored for a journey
- the HTTP request a client sent, and what it did with the response
- the log line or metric written

If a test still passes after you rewrite the code with a different internal structure but the same input and output, it tests behaviour. If it breaks, it tests implementation. Rewrite it.

**No spy assertions.** Do not use `toHaveBeenCalled`, `toHaveBeenCalledWith` or `toHaveBeenCalledTimes`. They pin which internal function ran with which arguments, so a refactor breaks them while the behaviour holds. Before reaching for one, ask: what observable thing should change? That is the assertion. If you cannot observe it, change the seam so you can.

The one exception is a call that is itself the external side effect, such as an outbound webhook or an analytics event. Capture the payload with a fake and assert on the captured payload, not on the spy's call record.

```js
// Bad: pins an internal call, and passes whatever ends up stored
expect(store.replaceFulfilment).toHaveBeenCalledWith(
  journeyId,
  expect.any(Object)
)

// Good (origin/controller.test.js): drive the handler, then read what was stored
const result = await driveHandler(post, {
  payload: {
    countryOfOrigin: 'ES-CN',
    regionOfOriginCodeRequirement: 'no',
    internalReferenceNumber: ''
  }
})

expect(result.view).toBeUndefined()
expect(result.after.countryOfOrigin).toBe('ES-CN')
expect(result.after.countryOfOriginSubdivisionCode).toBe('ES-CN')
```

---

## 2. Mock at the network boundary

Fake the outermost thing your code does not own: the network, the filesystem, the clock. Never fake a layer inside the service.

| Dependency                                            | Fake it with                                                                                                                                                        | Never                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| A backend over HTTP (`fetch`)                         | `vitest-fetch-mock`: `createFetchMock(vi)`, then assert on `fetchMocker.requests()`                                                                                 | `vi.mock` of the client module, `vi.spyOn(client, …)`, `global.fetch = vi.fn()` |
| A backend over HTTP in `tim/`                         | `nock` through `src/test-support/http-mock.js`                                                                                                                      | `vi.mock` of `src/clients/*`                                                    |
| Records, session and reference data in a feature test | The stub adapters, wired with `configureRecords(SET_ID, recordsStub)` and `configureSession(SET_ID, sessionStub)`. These are the stubs the stack runs in stub mode. | `vi.mock` of `store`, `records` or a service module                             |
| Filesystem                                            | A real temporary folder (`os.tmpdir()`)                                                                                                                             | `vi.mock('node:fs')`                                                            |
| Clock                                                 | Real time. `vi.useFakeTimers()` only when the assertion depends on time moving. `runInZone` for a timezone.                                                         | Mocking `Date` by hand                                                          |
| Config and OIDC discovery when a server starts        | `vi.mock` of `config.js` through `mockAuthConfig`, and of `get-oidc-config.js` returning `mockOidcConfig`                                                           | A hand-written config or OIDC fake                                              |

Do not `vi.mock()` your own modules. It leaves the mocked module untested and turns the feature test into a check of which module calls which.

**Bad** (a client test that pins the call record):

```js
global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => body })
await records.create()
expect(fetch).toHaveBeenCalledWith(
  'http://localhost:8085/notifications',
  expect.any(Object)
)
```

**Good** (`services/persistence/records/real/real.requests.test.js`):

```js
const fetchMocker = createFetchMock(vi)
fetchMocker.enableMocks()

it('Should create a notification via POST /notifications with an empty fulfilments payload', async () => {
  fetchMocker.mockResponse(JSON.stringify(canonical()), { status: 200 })

  const created = await records.create()

  const requests = fetchMocker.requests()
  expect(requests.map(({ method, url }) => ({ method, url }))).toEqual([
    { method: 'POST', url: notificationsUrl }
  ])
  expect(await jsonOf(requests[0])).toEqual({
    notification: { fulfilments: [] }
  })
})
```

The real client code runs. The test reads the request that reached the network and the value the client returned.

---

## 3. Test support: reuse it, never copy it

Set-up used by two tests goes in a shared helper. Extend the helper with an option rather than writing a local copy of its body. When you promote a local helper into shared support, delete every local copy in the same commit.

Feature folders stay independent in production code only. Test support is shared: importing a shared helper, or a sibling feature's helper, is fine.

**Bad:** the same submit-then-amend set-up pasted into five controller test files. **Good:** `driveHandler(post, { seed, amend: true })`.

### Handler tests: `src/server/app/engine/test-support.js`

Both frontends have this file. The rows below are in both unless a row says otherwise.

| Export                                                                                                                                             | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `driveHandler(handler, options)`                                                                                                                   | Creates a journey, seeds its answers, runs one handler, and returns `{ journeyId, before, after, response, view, logger }`. Both take `payload`, `seed`, `params`, `query` and `pathOf` (the request's path for the journey id). Animals also takes `state` (the request's cookies), `journeyId` (drive an existing journey instead of creating one) and `startingFrom` (the starting states below), throws on any other option, and also returns `cookies` (the cookies the handler set) and `unstated` (the names of the cookies the handler unstated). Plants takes `amend` (submit and open an amendment first) and `saveFailure` (the error every save the handler makes is refused with) instead of `startingFrom` |
| `amendmentOpened()`, `withFlowOnlyAnswers(answers)`, `refusingSaves(failure)`, `amendmentOpenedFromChangeLink()` (animals only)                    | Starting states for `driveHandler`'s `startingFrom`: the journey submitted with an amendment opened; `answers` held in the session only; every save the handler makes refused with `failure`; and an amendment opened from a check your answers Change link                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `trailQuery(...places)`, `reviewChangeLinkQuery()`, `trailRequestOf(places)`                                                                       | The query of a request that carries a trail, newest place last; the query of a check your answers Change link; and a request for journey `j-1` carrying that trail                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `useStubbedJourney(setId, dispatchPages)`                                                                                                          | Configures the stub stores and builds the dispatch before a describe, then restores the stub records and clears the store before each test. Put it and `useBackendRecords` on sibling describes, never nested                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `useFreshDraftJourney(setId)` (plants only)                                                                                                        | Puts the set on the stub records and session with an empty store, as `useStubbedJourney` does, and creates one draft journey before each test; returns `journeyId()` and `request()`, a request made for it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `purgeTestJourney()` (animals only)                                                                                                                | Configures the stub records and session, creates a journey and returns what the purge tests drive it with: `seed`, `durable`, `wipeOf` and `buildRequest`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `getHandlerOf(featureModule)` (animals only)                                                                                                       | The GET handler from a feature's `routes`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `getHandlerEndingWith(featureModule, pathSuffix)` (animals only)                                                                                   | The GET handler whose path ends with `pathSuffix`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `postHandlerOf(featureModule)`                                                                                                                     | The POST handler from a feature's `routes`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `postHandlerEndingWith(featureModule, pathSuffix)`                                                                                                 | The POST handler whose path ends with `pathSuffix`, for features with several POST routes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `stubH(request, { writesStateToRequest })` (the option is plants only)                                                                             | A response toolkit that records the view, redirect and cookies a handler produced. With `writesStateToRequest`, each cookie is also written onto `request.state`, so a later read in the same request sees it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `requestAsSessionHoldingNoJourney(journeyId, { get, post })` (plants only)                                                                         | Runs a GET and a POST handler as a session that holds no journey and returns both requests and both responses                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `recordingH()`                                                                                                                                     | A toolkit that records `state` and `unstate` cookie calls                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `journeyRequest(journeyId, overrides)`                                                                                                             | A signed-in request for a known journey                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `actWithSessionOrganisation(request, fn)` (animals only)                                                                                           | Runs `fn` with the organisation of the request's session bound, as a request does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `registerTestSessionAuth(server)`                                                                                                                  | Signs every request in as `authenticatedCredentials` on a real server                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `authenticatedCredentials`, `authenticatedActor`                                                                                                   | The signed-in user's credentials and the actor the backend sees                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `registerTestRequestLogger(server)`                                                                                                                | Gives every request on a real server a `recordingLogger`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `registerSharedTestRequestLogger(server)` (animals only)                                                                                           | Gives every request on a real server one shared `recordingLogger` and returns it, so a test reads every line logged across several injects                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `recordingLogger()`                                                                                                                                | A request logger that keeps every line it is given in `entries`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `expectOneLogged(logger, { level, fields, message })`                                                                                              | Asserts the logger holds exactly one line                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `expectOneRefusalLogged(logger, refusal)`                                                                                                          | Asserts the logger holds exactly the one refusal line `kit.logRefusal` writes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `ecsLine({ level, message, fields })`                                                                                                              | The whole ECS line a logger writes: the platform fields, `log.level`, the message and the fields given                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `refusalLogged({ journeyId, reason, errorCodes, ...details })`                                                                                     | The refusal `kit.logRefusal` logs, as `{ level, message, fields }` for `expectOneLogged`: journey id and reason in `event`, other details and error codes named in the message                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `saveFallbackLogged({ journeyId, ...ids })`                                                                                                        | The save fallback as logged, as `{ level, message, fields }` for `expectOneLogged`: journey id in `event`, the ids named in the message; at info in animals, at warn with the error in plants                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `expectOneSaveFallbackLogged(logger, fallback)`                                                                                                    | Asserts the logger holds exactly the one save-fallback line, with no `err`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `expectRecoverableSaveFallback(result, fallback)` (animals only)                                                                                   | Asserts a `driveHandler` result is a save fallback: the page shown again with its recoverable banner at HTTP 500, and the fallback logged once with the ids given                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `loggedBackendRefusal(operation)`                                                                                                                  | The recoverable records error for a backend that answered 503 to `operation`, marked as already logged by the records adapter, for seeding a failing store                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `staleConcurrencyRefusal(operation)` (plants only)                                                                                                 | The records error for a backend that refused `operation` with 409 and the `STALE_CONCURRENCY_TOKEN` code                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `errorViewContextFor(response)` (animals only)                                                                                                     | The view context `catchAll` renders the error page with for a Boom response                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `backendJourneyId`, `backendNotification(options)`                                                                                                 | A backend journey id and a backend notification to answer a read with                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `completeNotification()`, `itahcAnswers()`, `commodityLine(fields)`, `completeCommodityLine(overrides)` (animals only)                             | A fresh copy of the happy-path notification's answers; the documents answers of one ITAHC; a commodity line with a commodity code and species plus the fields given; and a commodity line with every required field answered                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `expectBackLinkIsPage(result, slug)`                                                                                                               | Asserts the view's back link is the journey page at `slug`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `expectBackLinkIsPath(result, path)`                                                                                                               | Asserts the view's back link is the given path                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `sampleText(value, sampleArguments)` (animals: `copy-test-support.js`)                                                                             | The text a copy leaf gives: the string itself, or what the copy function returns for the sample arguments                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `crumbProtectedServerMounting(routes, prefix)` (animals only)                                                                                      | A real server with the crumb plugin and test session auth, mounting the routes under the prefix                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `expectNoRefusalLogged(logger)`                                                                                                                    | Asserts the logger holds no refusal line                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `useReferenceDataServing()`                                                                                                                        | Registers `resetMocksAndConfigAfterTests()` itself and returns a function that serves given rows as the reference-data response                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `useBackendRecords(setId)`                                                                                                                         | Registers the real records and the stub session for a describe, enables the shared `fetchMock` and clears its calls before each test, and resets the mocks and config after each test. Put it and `useStubbedJourney` on sibling describes, never nested: the stubbed describe's per-test restore would put the stub records back under it                                                                                                                                                                                                                                                                                                                                                                               |
| `fetchMock`                                                                                                                                        | The shared `vitest-fetch-mock` instance that `useBackendRecords`, `addressBookAnswering` and `useReferenceDataServing` drive; enable it and set its response in a test, with `resetMocksAndConfigAfterTests()` registered. Plants keeps it in `common/test-helpers/dependency-answers.js`, and this file passes it on                                                                                                                                                                                                                                                                                                                                                                                                    |
| `resetMocksAndConfigAfterTests(...configKeys)`                                                                                                     | Registers an `afterEach` that resets fetch mocks and restores `stubMode` and the named config keys                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `addressBookAnswering(addressResponse)`, `addressBookRefusingAddresses()`, `addressBookRequestUrls()`                                              | Stub the address book's answers and report the URLs it was asked for. Animals keeps them in `engine/address-book-test-support.js`, with `listedAddress(id, name, overrides)` (an address book row, live and with no role) and `addressBookPage(items)` (a one-page search response holding `items`)                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `expectRemovalRefusedLogged({ logger, journeyId }, { message, ...ids })` (animals only)                                                            | Asserts the logger holds exactly the one info line a refused removal writes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `itHoldsCopyAtEveryLeaf(en, cy, sampleArguments)` and `expectEveryLeafToBeCopy(locale, bundle, sampleArguments)` (animals: `copy-test-support.js`) | Register or run the check that every leaf of a copy bundle is a non-empty string or copy function, and resolves to a non-empty string — calling a copy function with the given sample arguments                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### Address feature tests: `src/server/app/sets/live-animals/journeys/linear/features/addresses/test-support.js`

Animals only.

| Export                                                                                  | What it does                                                                                                                                                                   |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `addedAddressBannerState(addressName)`, `expectAddedAddressBannerShownOnce(getHandler)` | The request state of a trader who has just added an address in the address book, and the check that a landing page's GET shows the added address banner once, then unstates it |

### Server and helper tests: `src/server/common/test-helpers/`

| Helper                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mockAuthConfig(importOriginal, { authEnabled })` (not admin)                                                                                                                                                                                                                                                                                                                                                                                                            | Wraps the real config with test auth settings; `authEnabled: false` turns auth off                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `restoreWreckAgentAfterEach()` (`restore-wreck-agent.js`, admin only)                                                                                                                                                                                                                                                                                                                                                                                                    | After each test, destroys the installed Wreck plain-HTTP agent and puts Wreck's original back                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `useAuthEnabledServer()` (`use-auth-enabled-server.js`, admin only)                                                                                                                                                                                                                                                                                                                                                                                                      | Call inside a `describe`: starts a server with auth enabled before each test, stops it after, and restores `auth.enabled`; returns `{ server }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `renderComponent(componentName, params, callBlock)` (`component-helpers.js`, admin only)                                                                                                                                                                                                                                                                                                                                                                                 | Renders a component's Nunjucks macro with the app's globals and filters                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `mockOidcConfig`                                                                                                                                                                                                                                                                                                                                                                                                                                                         | A static OIDC discovery document                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `sessionAuth(sessionId, overrides)` (not admin)                                                                                                                                                                                                                                                                                                                                                                                                                          | The `auth` option for `server.inject`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `restoreConfigAfterEach(keys)` (`restore-config-after-each.js`)                                                                                                                                                                                                                                                                                                                                                                                                          | Registers an `afterEach` that puts the named config keys back to their values when it was called                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `recordEmfDocuments()`, `EMF_TEST_NAMESPACE`, `availabilityPublish(dependency, value)`, `DEPENDENCY_AVAILABLE` (`emf-documents.js`, animals, plants and ins)                                                                                                                                                                                                                                                                                                             | Call inside a `describe`: captures the EMF documents published in each test under `EMF_TEST_NAMESPACE`, silences every `console.log` call during each test, and restores `console.log` and the namespace after. Returns readers of what was captured, in the order published: `documents()`, `documentsWith(name)`, `valuesOf(name)`, `publishesOf(name)` (each publish's `value`, `unit` and `dimensions`), `onlyDocument()`, `availabilityOf(dependency)` (the `DEPENDENCY_AVAILABLE` publishes tagged that dependency, comparable with `availabilityPublish`), `externalCalls()` and `onlyExternalCall()` (each `{ dependency, operation, failure }`), and `publishMarkerAndAwaitEarlierPublishes()`, which publishes a marker metric, kept out of `documents()`, and waits for it to be written                                                                                                                                                                                                                                                                                                             |
| `recordEcsLogLines()`, `ECS_PLATFORM_FIELDS` (`ecs-log-lines.js`, animals, plants and ins; animals also `backendRefusalLine({ tenant, error, ...fields })`)                                                                                                                                                                                                                                                                                                            | Call `recordEcsLogLines()` inside a `describe`: it raises the module logger to the configured level, sends its and its child loggers' lines to itself by spying the logger options' ECS destination (`logDestination` in `logging/logger-options.js`) and keeps the parsed JSON. In animals, plants and ins, every line is run through CDP's own pipeline (`@defra/cdp-log-pipeline`), and the test fails on a line it rejects, a path it drops other than `event.dataset`, or a top-level key the raw text repeats. Needs `LOG_FORMAT` `ecs`, which the unit suite sets. In every frontend it returns, each in the order written, `lines()`, `linesWithMessage(message)`, `levelledMessages()` (each line's `{ level, message }`), `externalCallLine(action)` (the first external-call line with that `event.action`) and `onlyExternalCallLine()`, which fails the test unless exactly one external-call line was written. Animals and plants also return `linesBesideExternalCalls()` and `externalCallLines()`, and animals `linesAtLevel(level)`. `ECS_PLATFORM_FIELDS` matches the fields the ECS format writes on every line: spread it into an expected line so `toEqual` compares the rest exactly. In animals, `backendRefusalLine({ tenant, error, ...fields })` builds the expected warn line for a backend refusal under the fixed message `Backend refused request`: the literal `tenant: { id, message }`, and a `BackendRequestError` as `error` |
| `recordModuleLoggerInfo()` (`module-logger-lines.js`, admin and ins; ins also `recordModuleLoggerWarn`, `recordModuleLoggerError`, `recordRequestLoggerError(getServer)`)                                                                                                                                                                                                                                                                                                | Call inside a `describe`: records the module logger's lines at that level as `{ fields, message }`, or with `recordRequestLoggerError` each request logger's error lines; `entriesWith(message)` returns the matching ones                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `useDefraIdNetwork()`, `defraIdDiscoveryDocument`, `defraIdDiscoveryCall` (`defra-id-network.js`, animals and plants; plants also `defraIdDiscoveryUrl`, `defraIdJwksCall`, `defraIdTokenExchangeCall` and `defraIdTokenRefreshCall`)                                                                                                                                                                                                                                    | Call `useDefraIdNetwork()` inside a `describe`: it points Defra ID discovery at a host only `nock` answers and refuses every other outbound connection. Both return `discoverAt(origin)`, `interceptDiscovery()`, `serveDiscovery()` and `interceptJwks()`; animals also returns `defraId()`, and plants `interceptToken(form)`, `failEveryDiscoveryAttempt(newError)` (the first attempt and every retry fail, each with a fresh error) and `stepThroughDiscoveryRetries(delaysMs)`. With `setTimeout`, `clearTimeout` and `Date` faked, `stepThroughDiscoveryRetries` waits on the event loop for each failed attempt and its retry timer, moves the clock to that timer and asserts it fires exactly its delay after the failure, so the clock moves only by the delays. The `defraId…Call` constants are each call as `recordEmfDocuments().externalCalls()` lists it, without `failure`                                                                                                                                                                                                                    |
| `switchToStubMode()`, `switchToRealMode()`, `resetModulesAndRunModeEachTest()` (`run-mode.js`, animals only)                                                                                                                                                                                                                                                                                                                                                             | Set `STUB_MODE`, and reset the modules before each test and `STUB_MODE` after it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `resetModulesStubModeAndStubbedGlobals()` (`reset-modules-stub-mode-and-globals.js`, plants only)                                                                                                                                                                                                                                                                                                                                                                        | Resets the modules before each test, and after it unstubs the globals and restores `STUB_MODE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `fetchMock`, `useDependencyAnswers()`, `okAnswer(body)`, `refusedAnswer(status, statusText)`, `okOnlyFor({ pathname, blocks }, body)` (`dependency-answers.js`, plants only)                                                                                                                                                                                                                                                                                             | `fetchMock` is the one `vitest-fetch-mock` instance; a test fakes a dependency through it and never creates its own. Call `useDependencyAnswers()` at a file's top or in a `describe`: it returns `answerWith(answer)`, which makes every fetch answer through `fetchMock` with what `answer(request)` gives and returns the mock for `requests()`, and it stops the faking after each test. The other three build answers with real statuses                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `okResponse(body)`, `stubFetch(impl)`, `okOnlyForBlock(block, body)` (`reference-data-fetch.js`, animals only)                                                                                                                                                                                                                                                                                                                                                           | A 200 response serving `body`; `fetch` stubbed globally with `impl`; and a fetch that serves `body` only to a request for that `blocks` value and refuses any other with a 400                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `replyAfter(delayMs, statusCode, body)` (`reply-after.js`, animals only)                                                                                                                                                                                                                                                                                                                                                                                                 | A `nock` reply that sends nothing, headers included, until `delayMs` has passed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `startStubModeServer()` (`stub-mode-server.js`, animals and plants)                                                                                                                                                                                                                                                                                                                                                                                                      | Starts an initialised server in stub mode; returns `{ server, stop }`, where `stop` restores `stubMode`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `setStackDefraIdRewrite()`, `STACK_DEFRA_ID_REWRITE_KEYS` (`stack-defra-id-rewrite.js`, not admin)                                                                                                                                                                                                                                                                                                                                                                       | Sets the Docker stack's Defra ID browser-facing hostname rewrite; pass the keys to `restoreConfigAfterEach`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `useInsFrontendBaseUrl()` (`use-ins-frontend-base-url.js`, animals and plants)                                                                                                                                                                                                                                                                                                                                                                                           | Restores the INS frontend base URL after each test and returns the setter that points it somewhere                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `runInZone(zone, assertions)` (not admin)                                                                                                                                                                                                                                                                                                                                                                                                                                | Runs assertions with `TZ` moved off UTC, then restores it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `documentOf(html)`, `trimmedTextOf(element)` (`document-of.js`, animals and plants)                                                                                                                                                                                                                                                                                                                                                                                      | Parse rendered HTML into a document to query, and read an element's trimmed text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ins only: `address-book-requests.js`, `address-book-stub.js`, `address-form-autocomplete.js`, `expect-add-form-country-select.js`, `expect-address-form-autocomplete.js`, `expect-address-form-errors.js`, `expect-address-form-widths.js`, `expect-draft-journey-strip.js`, `expect-healthy.js`, `journey-handshake.js`, `journey-strip.js`, `open-empty-address-book-with-cookies.js`, `real-mode.js`, `rendered-text.js`, `serve-oidc-discovery.js`, `test-server.js` | The address-book stubs and request paths, the page drivers and their checks, and the test and real-mode servers of `trade-imports-ins-frontend`. Each file's exports are its full list                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

Shared fixtures live in `test/fixtures/`.

### Feature integration tests: `fit/`

| Repo    | Helper                            | What it gives you                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| animals | `fit/live-animals-journey.js`     | `signIn`, `startNotification`, one `answer…` function per section, `completeAnswerSections`, `openReviewFromHub`, `chooseTypeAheadOption`, `chooseCountryOfOrigin`, `choosePortOfEntry`, `openOverview`, `openFromOverviewRow`, `openNotificationView`, `saveAndContinue`, `errorSummary`, `backLink`, `expectThreeSaveControls`, `expectNoSeriousOrCriticalViolations`, `PHONE_VIEWPORT`, `journeyUrl`, `journeyIdFromPage`                                                                                                                         |
| plants  | `fit/high-risk-plants-journey.js` | `startNotification`, `startNotificationAtOrigin`, `startNotificationAtOverview`, `startPotatoNotification`, `completePotatoNotification`, `chooseCommodityType`, `addCommodityLine`, `saveOrigin`, `openDeclaration`, `saveAndContinue`, `saveAndReturnToHub`, `errorSummary`, `errorSummaryLinks`, `backLink`, `journeyFormOf`, `chooseCountryOfOrigin`, `chooseTypeAheadOption`, `visitOverviewThenOpen`, `expectThreeSaveControls`, `expectNoSeriousOrCriticalViolations`, `withoutJavaScript`, `describeAddressPicker`, `describeDatePickerLook` |
| plants  | `fit/set-base.js`                 | `BASE`, `setUrl`, `setPath`, `journeyIdFromPage`, `pageUrlOnWalk`, `pageUrlWithTrail`, `pagePathWithTrail`, `notificationPageWithTrail`                                                                                                                                                                                                                                                                                                                                                                                                              |
| plants  | `fit/seed-fields.js`              | `seedFields(step, today)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| both    | `fit/sign-in.js`                  | `signIn(page, { organisationId })`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

Each helper file is the full list of what it exports. Each set's testing guide describes the rest of its shared browser-test helpers: plants in `trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/docs/testing.md` ("Shared browser-test helpers"), animals in `trade-imports-animals-frontend/src/server/app/sets/live-animals/docs/testing.md` ("Browser-test drivers").

A sequence of page steps used by two specs becomes a function in the set's journey helper.

---

## 4. What a test proves

**A test title states what its assertions prove.** Write the assertion first, then derive the title from it. Never copy the title from an acceptance criterion.

- Bad: titled "Should flip status to submitted and stamp submittedAt on submit" while asserting `SUBMITTED_ACTION_REQUIRED`.
- Bad: titled "…chosen again after No" in a test that never chooses Yes.
- Good: the title names the status, page or value the assertions check, and nothing more.

A title that claims more than its assertions check is a defect in that test, not a matter of naming.

**A test must fail without its change.** Prove it before you finish: break or remove the production line the test covers, run the test and see it fail, then restore the line. A test that stays green is dead or tests the wrong thing.

**State the end state.** No ticket keys, acceptance-criteria ids or session words in titles. No `REMOVED_*` constants. Prove a removal with an exact positive assertion of what the page shows now.

**One concern per test.** Arrange, act, assert, with a blank line between each.

---

## 5. No coverage-padding tests

Every assertion pins the behaviour the title names. Before you keep a test, ask: if someone broke the thing in the title (the truncation, the fallback, the refusal), would an assertion fail? If not, strengthen the assertion or delete the test.

- Bad: `shouldTruncateLongErrorBodyInLog` that only checks the exception type, which other tests already check.
- Good: the same test asserts the logged body's length.

A defensive line with no realistic route to it can stay uncovered. Coverage gates measure tests; they do not design them.

When a coverage gate fails, check the build config before writing tests. A tier left out of the report (JaCoCo `report` bound to `test` instead of `verify`, or a Vitest `coverage.exclude` that is too wide) looks like a coverage gap.

Do not write tests that pin diagnostic or temporary log lines. A line that is pinned carries its context in the fields [`../../logging.md`](../../logging.md) maps.

---

## 6. Kinds of test

| Kind         | Use for                                                                     | How                                                                            |
| ------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Pure unit    | Functions with no side effects: formatters, validators, view models         | Call it, assert the return value or thrown error                               |
| Handler      | A feature's GET or POST handler                                             | `driveHandler` against the stub adapters                                       |
| Server       | Plugins, auth, routing, error pages, anything that needs the hapi lifecycle | `createServer()`, `server.initialize()`, `server.inject()`                     |
| Real adapter | A client that calls a backend                                               | `vitest-fetch-mock`; assert on `fetchMocker.requests()` and the returned value |
| Template     | A layout or macro                                                           | Render with the Nunjucks environment and query the HTML with Cheerio           |
| FIT          | A page or a short journey in a real browser against the stub stack          | Playwright, using the `fit/` helpers                                           |

### Server tests

Create the server once in `beforeAll` and stop it in `afterAll` with `{ timeout: 0 }`, or the test can hang while connections drain.

```js
vi.mock('../../auth/get-oidc-config.js', () => ({
  getOidcConfig: vi.fn(() => Promise.resolve(mockOidcConfig))
}))

describe('#healthController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should answer GET /health with 200 and a success message', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/health'
    })

    expect(result).toEqual({ message: 'success' })
    expect(statusCode).toBe(statusCodes.ok)
  })
})
```

OIDC discovery (`mockOidcConfig`) and auth config (`mockAuthConfig`) are the only module mocks a server test may use. For a route behind sign-in, pass `auth: sessionAuth('TEST_SESSION_ID')` to `server.inject`. Use the `statusCodes` constants for status checks other than a `302` redirect.

### DOM assertions with Cheerio

Use Cheerio when you need to query by element, attribute or structure. Assert the full list, not a filtered part of it.

```js
const $ = load(result)
expect(
  $('input[name="requiresRegionCode"]')
    .map((_, el) => $(el).val())
    .get()
).toEqual(['yes', 'no'])
```

---

## 7. Assertion specificity

Tests that pass for the wrong reason paint a green tick on broken behaviour.

**`expect.objectContaining` over `expect.any(Object)`.** `expect.any(Object)` matches `{}`, `[]`, a `Date` or a `Map`. Pin the fields that matter.

```js
// Bad
expect(result).toEqual(expect.any(Object))

// Good
expect(result).toEqual(
  expect.objectContaining({ status: SUBMITTED, referenceNumber: journeyId })
)
```

**Assert the error contract, not just that something threw.**

```js
// Bad: passes for any rejection
await expect(records.submit(journeyId)).rejects.toThrow()

// Good
await expect(records.submit(journeyId)).rejects.toMatchObject({
  message: 'Failed to submit notification: 500 Internal Server Error',
  status: 500
})

// Joi: assert each detail
expect(error.details[0].message).toBe('"issueDate-day" must be a number')
expect(error.details[0].path).toContain('issueDate-day')
```

**Restore what you change.** A test that changes `process.env`, `process.env.TZ`, `window.location` or a module-level fake must put it back in `afterEach`, or the next test inherits it. Use `runInZone` for timezones.

**Group by outcome.** Failure cases go in `describe('… invalid …')`, success cases in `describe('… valid …')`.

---

## 8. Files and names

| Convention     | Detail                                                                 |
| -------------- | ---------------------------------------------------------------------- |
| Unit test file | `*.test.js`, next to the source file                                   |
| FIT spec       | `*.fit.spec.js`, in the repo's `fit/` or the feature's `fit/` folder   |
| `describe`     | `#functionName` for a function or module, `METHOD /path` for a handler |
| Test title     | "Should" plus what the assertions prove                                |
