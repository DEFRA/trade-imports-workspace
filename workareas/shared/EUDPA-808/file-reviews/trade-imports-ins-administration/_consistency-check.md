# Consistency Check: trade-imports-ins-administration

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #10 | **Commit:** 6ca3965

Compared against the Node peers (animals-frontend #539, plants-frontend #191, ins-frontend #135, routing-proxy #18) file by file. The Java peers share only the guide (`docs/best-practices/logging.md`, workspace #406) and the field mapping, so they were checked for mapping only.

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `@defra/cdp-log-pipeline` exact-pinned `0.1.0` (devDependency) | animals-fe ✅, plants-fe ✅, ins-fe ✅, routing-proxy ✅ | ✅ `package.json:76` | CONSISTENT |
| `log-fields.js` (`eventFields`, `tenantFields`, `userFields`, `responseStatusFields`, `mergeLineFields`) | routing-proxy byte-identical; animals-fe identical bar `journeyId` param; ins-fe identical bar an inlined key list and an extra `parseFailureWithoutInput` | ✅ `src/server/common/helpers/logging/log-fields.js` | CONSISTENT |
| `named-values-text.js`, `request-log-fields.js`, `logger.js` | routing-proxy byte-identical; frontends same body | ✅ | CONSISTENT |
| `logger-options.js` ECS formatter, mixin, `logDestination` | routing-proxy identical; ins-fe identical bar import paths | ✅ `src/server/plugins/logger-options.js` (plus `setAuditDestination`, see Unique) | CONSISTENT |
| `request-logger.js` with `customRequestErrorMessage: () => 'Request failed'` and `recordRequestLogFields` | all four Node peers ✅ | ✅ `src/server/plugins/request-logger.js:24,44` | CONSISTENT |
| Pipeline check in tests: `ecs-log-lines.js` + `ecs-log-lines.test.js` (AC 6) | all four Node peers ✅ | ✅ `test-helpers/ecs-log-lines.js` (identical to routing-proxy) | CONSISTENT |
| Fixed messages for shared lines (`Unhandled rejection`, `OIDC discovery failed[, retrying]`, `Request failed`, `Server started successfully`, `Frontend is available on localhost`, `Redis connection error`) | frontends ✅, routing-proxy ✅ | ✅ same text and same fields (`url.full`, `tenant.message attempt N`, `server.address`) | CONSISTENT |
| An error already logged is not logged again (`markErrorLogged` / `isErrorLogged` in `logged-error.js`) | animals-fe ✅, plants-fe ✅ | ❌ client logs the refusal, controller logs the same failure again | INCONSISTENT |
| What `user.id` holds | animals-fe and plants-fe: `profile.sub`; ins-fe: `crn` and `contactId` | `crn` (`src/server/plugins/auth.js:103`) | INCONSISTENT |
| Equivalent animals and plants lines carry the same message shape (AC 7) | n/a (twin clients live in this repo) | animals refusals unqualified, plants refusals say "plant" | INCONSISTENT |
| `external-call` lines and dependency metrics | frontends (pre-existing observability work) | ❌ none | EXPECTED — not part of this ticket; no new external-call wrapper was added anywhere in this PR set |
| Docs (`src/server/app/docs/architecture.md` etc.) updated | frontends ✅ | no docs folder; `AGENTS.md`/`README.md` say nothing about log fields | EXPECTED |

## Missing Changes

1. **Refusals logged twice.** `logAndThrowWhenRefused` (`src/server/common/clients/log-and-throw-when-refused.js:22`) now logs every refusal at warn (4xx) or error (5xx) with `http.response.status_code`, `event.reference` and `tenant.message`, then throws. The callers catch it and log again:
   - `src/server/routes/animals/dlq-events/controller.js:63` — `request.logger.error({ err }, 'Failed to list DLQ messages')`, the same message the client line already wrote.
   - `src/server/routes/animals/dlq-events/controller.js:107` — `'Failed to run DLQ action'`.
   - `src/server/routes/animals/outbox-events/controller.js:53` (warn, `'Could not check DLQ status for warning banner'`) and `:94` (`'Failed to replay outbox events'`, again the client's own message).

   A 404 the client logs at warn becomes a second line at error, and the controller line has no `event.reference` or status. animals-frontend and plants-frontend solve this with `logged-error.js` (`markErrorLogged` in the sender, `isErrorLogged` before the catch logs). The house rule is one line per outcome-changing branch. Expected here: mark the thrown error as logged in `logAndThrowWhenRefused`, and have the controllers skip `err` (or the line) when it is already logged, as the frontends do.

## Unique Changes

- `setAuditDestination(logDestination)` is now called unconditionally (`src/server/plugins/logger-options.js:87`), with `logDestination` a pino-pretty transport outside ECS format. animals-fe, plants-fe and routing-proxy depend on `@defra/cdp-auditing` but none calls `setAuditDestination`; only admin writes audit lines. Intentional for an admin service. Not suspicious.
- `@hapi/boom` added as a devDependency only for `src/server/common/helpers/errors.test.js`. Peers already carry it as a runtime dependency. Harmless.
- `'Sign-in token has expired, refreshing it'` at info with `user.id` (`src/server/plugins/auth.js:102`). The line existed before; only its field moved from `crn` to `user.id`. ins-fe's equivalent branch logs nothing. Not raised: the ticket moves fields, it does not add or remove lines.
- New test-helpers (`restore-config-after.js`, `use-auth-disabled*.js`, `use-auth-enabled-server.js`, `use-running-server.js`, `backend-answers.js`) support the new log-line assertions. Admin-only layout; expected.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/server/plugins/auth.js:103`, `src/server/common/helpers/notification-rules.js:48` | `user.id` holds the Defra ID `crn` here (`userFields({ userId: userSession.crn })`). animals-frontend (`src/server/auth/controller.js:36`) and plants-frontend (`src/server/auth/controller.js:40`) put `profile.sub` in the same field; ins-frontend uses `profile.crn` (`src/server/auth/controller.js:51`) in one place and `contactId` (`src/server/auth/idm-sign-in.js:78`) in another. One field, three identifiers, so a filter on `user.id` cannot follow one person across services. The ticket names the actor ID (`contactId` for traders, Entra `sub` for internal users). | `user.id` holds one identifier across every service, and `docs/best-practices/logging.md` names it. | Agree the identifier in the guide's `user.id` row and change this repo's `userFields` callers (and `operatorIdOf`) to it, with the peers in the same change. |
| `src/server/common/clients/notification-client.js:33,118,147` vs `src/server/common/clients/plants-notification-client.js:29,56,82` | Twin clients write different fixed messages for the same refusal: `'Failed to delete notifications'` / `'Failed to delete all notifications'` / `'Failed to get all notification reference numbers'` for animals, `'Failed to delete plant notifications'` / `'Failed to delete all plant notifications'` / `'Failed to get all plant notification reference numbers'` for plants. The success lines in the same PR are symmetric (`'Deleted every animal notification'`, `'Deleted every plant notification'`). Searching the fixed message for animals also matches nothing that says "animal", and AC 7 asks equivalent services to log the same event the same way. | Each animals refusal message names the journey the way its plants twin does (or neither does, with the journey in a field). | `'Failed to delete animal notifications'`, `'Failed to delete all animal notifications'`, `'Failed to get all animal notification reference numbers'`, with the client tests' expected messages. |

## Statements Made Untrue

*None identified (searched in the review clone's `README.md`, `AGENTS.md`, JSDoc, line comments and test titles: `discoveryUrl`, `traceId` in log context, `statusText`, `referenceNumbers`, `crn:`, `failed after .* attempts`, `Access your frontend`, `Redis connection error ${`, template-literal log messages, "in the message").* The `logAndThrowWhenRefused` JSDoc dropped `traceId` with the code; the `get-oidc-config-with-retry` test title "logs the discovery URL and final attempt" still matches what it asserts (`url.full`, `tenant.message attempt 4`).

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 3 inconsistencies found
**Summary:** The logging helpers, pipeline check and shared messages match routing-proxy and the frontends almost line for line, but refusals are logged twice where the frontends mark errors as logged, `user.id` holds a different identifier from the animals and plants frontends, and the animals refusal messages are not the twins of the plants ones.
