# Consistency Check: trade-imports-ins-frontend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #135 | **Commit:** ecb5ff0

Compared against the Node peers (animals-frontend #539, plants-frontend #191, ins-administration #10, routing-proxy #18) file by file for the shared logging helpers, and against the Java peers for the field mapping only.

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `@defra/cdp-log-pipeline` 0.1.0 (dev), `@elastic/ecs-pino-format` 1.5.0, `hapi-pino` 13.0.0, `pino` 10.4.0 | animals-fe ✅, plants-fe ✅, ins-admin ✅, routing-proxy ✅ | ✅ `package.json:60,80,87,93` | CONSISTENT |
| `log-fields.js` with `eventFields` / `tenantFields` / `userFields` / `responseStatusFields` / `mergeLineFields` | all 4 Node peers ✅ | ✅ | CONSISTENT (but see the next three rows) |
| `eventFields` parameter name for the notification | animals-fe, plants-fe: `journeyId`; ins-admin, routing-proxy: `notificationReference`; workspace guide: `journeyId` | `notificationReference` (`log-fields.js:13`) | SUSPICIOUS: one concept, two names across the shared helper (see Naming and Reuse) |
| `mergeLineFields` keys joined one level deep | all 4 Node peers: named `const NESTED_KEYS_JOINED_ONE_LEVEL_DEEP = ['http', 'url']` | inline `for (const key of ['http', 'url'])` (`log-fields.js:32`) | SUSPICIOUS: a copied helper that has drifted from every peer copy |
| `parseFailureWithoutInput` (removes the parsed input from a `SyntaxError` before it is logged) | ❌ in all 4 Node peers. animals-fe and plants-fe log the raw `SyntaxError`, body excerpt included (`real.requests.test.js:597-598` in animals-fe expects `message: "Unexpected token 'C', \"Conflict\" is not valid JSON"`) | ✅ `log-fields.js:40-50`, used in `services/http/request-dependency.js:18` and `address-lookup-spike/controller.js` | SUSPICIOUS: AC 8 guard present here only. Either the peers need it or it belongs in the shared shape |
| `named-values-text.js`, `request-log-fields.js`, `logger.js` | all 4 Node peers ✅ | ✅ identical to animals-fe and plants-fe; same as ins-admin and routing-proxy apart from the import path of `logger-options.js` | CONSISTENT |
| `logger-options.js` / `request-logger.js` location | animals-fe, plants-fe: `helpers/logging/`; ins-admin, routing-proxy: `server/plugins/` | `helpers/logging/` | CONSISTENT with the frontend twins (Expected) |
| `request-logger.js` `ignoreFunc` | all 4 Node peers: local `pathToIgnore` (`/public`, `/health`, `/favicon.ico`) | `!isPageRequest(request)` from the repo's existing `helpers/page-request.js` (honours the configured `assetPath`) | EXPECTED: reuses the repo's own existing rule rather than adding a second one |
| `ecs-log-lines.js` test helper running lines through `@defra/cdp-log-pipeline` (AC 6) | animals-fe, plants-fe: `src/server/common/test-helpers/`; ins-admin, routing-proxy: `test-helpers/` | ✅ `src/server/common/test-helpers/ecs-log-lines.js` | CONSISTENT. Repo-specific line builders (`noTypeChosenLine`, `ANY_ECS_ERROR` here; `backendRefusalLine`, `linesAtLevel` in animals-fe) are Expected |
| `journey-log-arguments.js`, `logged-error.js` | animals-fe ✅, plants-fe ✅; ins-admin ❌, routing-proxy ❌ | ❌ | EXPECTED: journey and journey-backend-client mechanisms; this repo has no journeys |
| `request-metrics.js` registration log line moved to `tenantFields` | animals-fe ✅, plants-fe ✅ | not changed | EXPECTED: this repo's `request-metrics.js` and `dependency-availability.js` write no log line |
| `wreck-agent.js` retry line: `server.address` replaces `host`/`port`; proxied hostnames through `tenantFields` | ins-admin ✅ | ✅ `src/auth/wreck-agent.js:27-30,104-107` | CONSISTENT |
| `get-oidc-config-with-retry.js` fields through `tenantFields` | ins-admin ✅, animals-fe ✅, plants-fe ✅ | ✅ | CONSISTENT |
| Manifest-read failure line: `'Webpack manifest not found'` with `tenant.message` manifest name | animals-fe ✅, plants-fe ✅ (routing-proxy and ins-admin are Vite, own wording) | ✅ `context.js:40-46` | CONSISTENT |
| `catchAll` 5xx line `'Request failed'` with `http.response.status_code` | animals-fe ✅, plants-fe ✅, ins-admin ✅ | ✅ `errors.js:25-32` | CONSISTENT |
| `user.id` on `'Sign-in rejected: missing organisationId in Defra ID token'` | animals-fe `userFields({ userId: profile.sub })` (`server/auth/controller.js:36`), plants-fe `profile.sub` (`:40`) | `userFields({ userId: profile.crn })` (`server/auth/controller.js:51`), where `profile.crn = payload.contactId` (`plugins/auth.js:47`) | SUSPICIOUS: AC 7, same event, same message, different value in `user.id`. The ticket names the Defra ID `contactId`, so this repo's value looks right and the twins' looks wrong, but the three must agree |
| Fields on `'Token verification failed for /auth/sign-in-oidc'` and `'Failed to load user permissions at sign-in'` | animals-fe, plants-fe: `{ err }` only | `{ err, user.id, tenant.id }` (`server/auth/controller.js:60-64,80-85`) | SUSPICIOUS: AC 7, same events, different fields across the twins |
| Field mapping (notification → `event.reference`, reason → `event.reason`, organisation → `tenant.id`, other values → `tenant.message`, user → `user.id`) | Java peers ✅ (e.g. address-book `logging/LogFields.java`, `NamedValuesText.java`) | ✅ (`architecture.md` "Log lines") | CONSISTENT |

## Missing Changes

*None identified.* The peer files this repo lacks (`journey-log-arguments.js`, `logged-error.js`, a changed `request-metrics.js`) are journey or metrics code this repo does not have or does not log from.

## Unique Changes

- `src/server/common/helpers/logging/log-fields.js:40-50` `parseFailureWithoutInput`. It keeps the input of an unparsable body (for example an HTML error page or a refusal body) out of `error.message`, which serves AC 8. No peer has it, and animals-fe and plants-fe write the excerpt today (`trade-imports-animals-frontend/src/server/app/services/persistence/records/real/real.requests.test.js:597-598`, `trade-imports-plants-frontend/.../real.requests.test.js:281-283`). This is suspicious in the cross-repo sense. Either the twins take the same guard, or this repo drops it with a recorded reason. A `SyntaxError` from a refusal body is a case every frontend has.
- `src/server/app/services/http/request-dependency.js` is new: one dependency call with external-call metrics, logging an unreadable refusal body at warn as `'Refusal body was not JSON'`. ins-admin has a counterpart for refusals (`common/clients/log-and-throw-when-refused.js`), but they differ in shape and message. Expected, since the services and backends differ.
- `request-logger.js` ignores what `isPageRequest` rejects instead of a local `pathToIgnore`. Intentional, because it reuses the repo's existing rule.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/server/common/helpers/logging/log-fields.js:13-14` | `eventFields({ notificationReference, reason })` here and in ins-admin and routing-proxy, but `eventFields({ journeyId, reason })` in `trade-imports-animals-frontend/.../log-fields.js:13` and `trade-imports-plants-frontend/.../log-fields.js:13`. Both feed the same `event.reference`, so it is one concept with two names in one shared helper. Callers here already hold it as `referenceNumber` (`dashboard/view-model/list.js:80`: `eventFields({ notificationReference: referenceNumber })`), which gives a third name. The ticket points at EUDPA-848's `referenceNumber`. | One parameter name for `eventFields` in all five Node copies and in `docs/best-practices/node/pino-logging.md` | Name it `referenceNumber` in every copy (per EUDPA-848), so `eventFields({ referenceNumber })` reads the same everywhere |
| `src/server/common/helpers/logging/log-fields.js:32` | The `mergeLineFields` key list is inline here, but every other copy names it `NESTED_KEYS_JOINED_ONE_LEVEL_DEEP`. One helper, two shapes. | The five copies of `log-fields.js` stay identical apart from deliberate differences | Restore the named constant, or drop it in every copy |
| `src/server/auth/controller.js:51,63,83` | `userFields({ userId: profile.crn })`, where `crn` holds `payload.contactId` (`src/plugins/auth.js:47`), and `idm-sign-in.js:78` names the same person `contactId`. Within the repo, one user id has two names (`crn`, `contactId`). The twins log `profile.sub` for the same event. | One user identifier, under one name, in `user.id` across the frontends | Log `user.id` from one agreed source (the Defra ID `contactId`, per the ticket) in all three frontends |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `trade-imports-workspace/docs/best-practices/node/pino-logging.md:3,110,115,119,142,148` (and the examples at `:232,245,273,434,436,483,579,592,624,632,635`) | Line 3 lists `trade-imports-ins-frontend` as a user of the guide. Line 110 says "The journey id goes in `event.reference` … through `eventFields`", and every example calls `eventFields({ journeyId … })` | In this repo (and ins-admin and routing-proxy) `eventFields` takes `notificationReference`. `eventFields({ journeyId })` here drops the value silently, because `nestedUnlessEmpty` filters the undefined `reference` | The guide states the parameter every listed repo accepts | Settle the one name (see Naming and Reuse), then update the guide's prose and examples to it |

Also searched with no stale hit in this repo: `journeyId`, `organisationId` as a top-level log field, `host:`/`port:` as log fields, `message-naming`/`messageNaming`, template-literal log messages (`logger.*(\``), `{ hostnames }` as a raw field. Searched in `README.md`, `src/server/app/docs/*.md` (`architecture.md` "Log lines", `features.md`, `testing.md`, `add-a-page.md`), JSDoc and test titles. `architecture.md:167-182` and `features.md:242,286,303` already state the new field mapping.

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 6 inconsistencies found
**Summary:** The shared logging helpers, dependencies and ECS test check match the Node peers. The suspicious rows are: the `eventFields` parameter name split (`notificationReference` against `journeyId`, also stale in the workspace pino guide), a drifted `mergeLineFields` constant, an AC 8 parse-failure guard that only this repo has, and two AC 7 differences from the frontend twins on the sign-in failure lines (which value goes in `user.id`, and whether user and tenant ids are logged at all).
