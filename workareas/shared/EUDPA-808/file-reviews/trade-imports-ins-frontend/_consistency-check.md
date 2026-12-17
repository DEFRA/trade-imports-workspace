# Consistency Check: trade-imports-ins-frontend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #135 | **Commit:** 610cead480e559fe0a715444d719937ace7b811c

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `userFields` on missing-organisationId sign-in | animals-frontend ✅ (`auth/controller.js:35-37`); plants-frontend ❌ | ✅ `auth/controller.js:57-59` with `userFields({ userId: profile.crn })`; helper at `log-fields.js:22-23` | CONSISTENT with animals |
| `logDestination` always exported | animals-frontend ✅, plants-frontend ✅ (`logger-options.js:78-81`); admin ❌ ecs-only async | ✅ Always (`logger-options.js:78-81`) | CONSISTENT with frontends |
| `NESTED_KEYS_JOINED_ONE_LEVEL_DEEP` | animals-frontend / plants-frontend inside `mergeLineFields` (`log-fields.js:31` / `:28`); admin module-scope (`log-fields.js:30`) | ❌ Module-scope (`log-fields.js:30`) | INCONSISTENT |
| publish-metrics join | animals-frontend / plants-frontend `'+'` (`publish-metrics.js:32`) | `', '` (`publish-metrics.js:32`) | INCONSISTENT |
| `parseFailureWithoutInput` | animals-frontend / plants-frontend ❌ | ✅ `log-fields.js:54-64`, used in `request-dependency.js:18` | Unique (see Unique Changes) |
| `ecs-log-lines` `JSON_TOKENS` inside `topLevelKeysOf` | animals-frontend ✅ (`ecs-log-lines.js:59`), plants-frontend ✅; admin ❌ module-scope | ✅ Inside (`ecs-log-lines.js:66`) | CONSISTENT with frontends |
| `catchAll` `Request failed` | animals-frontend unwraps cause via `journeyLogArguments`; plants-frontend logs the Boom; admin unwraps cause (`errors.js:32`) | Unwraps `response.data?.cause ?? response` (`errors.js:28`); no journey helper (this service has no journey) | Expected vs journey twins; CONSISTENT with admin |
| `eventFields` reference argument | animals / plants `journeyId` (`log-fields.js:13`) | `notificationReference` (`log-fields.js:13`) | Expected (INS has no journey id) |

## Missing Changes

`NESTED_KEYS_JOINED_ONE_LEVEL_DEEP` should live inside `mergeLineFields`, as animals `log-fields.js:31` and plants `log-fields.js:28`. Inc-005 moved it in the journey frontends; this copy stayed at module scope (`log-fields.js:30`).

Metric names in `tenant.message` should not use `', '`, the pair separator in `docs/best-practices/logging.md`. Animals `publish-metrics.js:32` and plants `publish-metrics.js:32` join with `'+'`.

## Unique Changes

- `parseFailureWithoutInput` (`log-fields.js:54-64`) used when `request-dependency.js:18` cannot parse a refusal body. Intentional for this client: it is the one frontend that logs a JSON parse failure on a dependency body. Animals and plants `refusal-code.js:1-2` can throw the same `SyntaxError` and `send.js:22-29` logs `{ err }` without sanitising; that gap belongs on those twins, not as a deletion here.
- `eventFields({ notificationReference })` rather than `journeyId`. Expected: INS has no journey.
- No `journeyLogArguments`. Expected: no journey engine.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/server/common/helpers/logging/log-fields.js:30` | `NESTED_KEYS_JOINED_ONE_LEVEL_DEEP` sits at module scope. Animals `log-fields.js:31` and plants `log-fields.js:28` keep the same list inside `mergeLineFields`, the only function that reads it. Admin `log-fields.js:30` matches this module-scope copy. | A one-function literal lives in that function in every `log-fields.js`. | Move the list into `mergeLineFields` as the journey frontends do. |
| `src/server/common/helpers/metrics/publish-metrics.js:32` | Metric names are joined with `', '`, the same separator `tenant.message` uses between pairs (`logging.md` "What goes where"). Animals `publish-metrics.js:32` and plants `publish-metrics.js:32` join with `'+'`. The INS test (`publish-metrics.test.js:66`) pins `metricNames external.call.duration, external.call.failure, dependency address-book, operation list-addresses`. | Metric names in `tenant.message` use a separator that cannot be read as extra pairs. | Join with `'+'` as the animals and plants publishers do. |

## Statements Made Untrue

*None identified in this clone (searched: `journeyEventFields`, `messageNaming`, `journeyId` in a backend line, dropped-field advice that tells people to use custom fields, `userFields` leftover as a custom field).*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 2 inconsistencies found
**Summary:** INS frontend has `userFields` and the frontend log destination, but leaves the nested-keys list at module scope and joins metric names with the `tenant.message` pair separator.
