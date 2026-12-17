# Best practices applicable to trade-imports-workspace

Concatenated from `docs/best-practices/` at prepare-review time.
Apply these standards when reviewing files in this repo.


---

## Source: `docs/best-practices/k6/BEST_PRACTICES.md`

# k6 Best Practices

**Golden Rule:** Design tests for clarity and realism.

## Test Design

### Do

- **Four-step procedure:** Script, Assert, Model, Iterate
- **Name descriptively:** smoke-user-login.js, load-checkout-flow.js
- **Define thresholds:**
  ```typescript
  export const options = {
    thresholds: {
      http_req_duration: ['p(95)<500', 'p(99)<1000'],
      http_req_failed: ['rate<0.01'],
      checks: ['rate>0.99'],
    },
  }
  ```
- **Start with smoke tests:** `k6 run --iterations 5 script.js`

### Don't

- Tests without thresholds - just monitoring, no pass/fail
- Complex logic in test functions - keep VU code linear

## Load Modelling

### Executors

```typescript
// Virtual Users
executor: 'constant-vus', vus: 50, duration: '5m'

// Arrival Rate (requests/second)
executor: 'constant-arrival-rate', rate: 100, timeUnit: '1s'
```

### Ramping
```typescript
stages: [
  { duration: '2m', target: 50 },   // Ramp up
  { duration: '5m', target: 50 },   // Steady
  { duration: '2m', target: 100 },  // Peak
  { duration: '2m', target: 0 },    // Down
]
```

### Always Include Sleep
```typescript
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js'
sleep(randomIntBetween(1, 5))  // Realistic think time
```

## Checks and Thresholds

### Checks (functional validation)
```typescript
check(res, {
  'login successful': (r) => r.status === 200,
  'has auth token': (r) => r.json('token') !== undefined,
})
```

### Thresholds (pass/fail criteria)
```typescript
thresholds: {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<500'],
  checks: ['rate>0.99'],
}
```

### Abort on Critical Failure
```typescript
http_req_failed: [{ threshold: 'rate<0.10', abortOnFail: true }]
```

### Tag for Granular Thresholds
```typescript
thresholds: {
  'http_req_duration{name:login}': ['p(95)<300'],
  'http_req_duration{name:search}': ['p(95)<500'],
}
http.post('/api/login', payload, { tags: { name: 'login' } })
```

## Test Data

### SharedArray for Large Datasets
```typescript
import { SharedArray } from 'k6/data'
const users = new SharedArray('users', () => JSON.parse(open('./users.json')))
```

### Setup for Auth
```typescript
export function setup() {
  const res = http.post('/login', JSON.stringify(creds))
  return { token: res.json('token') }
}

export default function (data) {
  const headers = { Authorization: `Bearer ${data.token}` }
  http.get('/protected', { headers })
}
```

### Never Load Data in Default Function
```typescript
// Bad - runs every iteration
export default function () {
  const users = JSON.parse(open('./users.json'))  // Wrong!
}
```

## HTTP Requests

### URL Grouping
```typescript
// Groups metrics under one name
http.get('/users/123', { tags: { name: 'GetUser' } })
```

### Batch Parallel Calls
```typescript
const responses = http.batch([
  ['GET', '/users'],
  ['GET', '/products'],
])
```

### Use Environment Variables
```typescript
const BASE_URL = __ENV.BASE_URL || 'https://api.dev.example.com'
```

## Common Review Flags

| Issue | Problem |
|-------|---------|
| No thresholds | Test cannot fail |
| sleep(0) or no sleep | Unrealistic load |
| Checks without threshold on rate | Failures don't fail test |
| Hardcoded URLs/IDs | Brittle tests |
| Data loaded in default function | File I/O every iteration |
| No error handling | Silent failures |
| p(100) threshold | Any outlier fails test |
| No tags for dynamic URLs | Scattered metrics |

## Test Types

| Type | Configuration |
|------|---------------|
| Smoke | `iterations: 5` |
| Load | `vus: 50, duration: '10m'` |
| Stress | `vus: 200, duration: '30m'` |
| Spike | Ramping: 0→200→0 quickly |
| Soak | `vus: 50, duration: '2h'` |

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
