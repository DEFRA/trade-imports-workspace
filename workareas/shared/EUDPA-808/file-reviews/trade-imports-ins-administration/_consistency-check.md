# Consistency Check: trade-imports-ins-administration

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #10 | **Commit:** 6a6da0676e67284d666053834b32966f45a5b84c

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `userFields` helper | animals-frontend ✅, ins-frontend ✅; plants-frontend ❌ | ✅ `log-fields.js:22-23`; used in `plugins/auth.js:103` | CONSISTENT with animals / INS frontend |
| `logDestination` always exported | animals-frontend, plants-frontend, ins-frontend always export (`logger-options.js:78-81`: `pino.destination(1)` or pretty transport) | ❌ ecs only, async: `pino.destination({ fd: 1, sync: false })`, else `undefined` (`plugins/logger-options.js:82-85`); `logger.js:9-11` rebuilds the missing destination | INCONSISTENT |
| `NESTED_KEYS_JOINED_ONE_LEVEL_DEEP` | animals-frontend / plants-frontend inside `mergeLineFields`; ins-frontend module-scope | ❌ Module-scope (`log-fields.js:30`) | INCONSISTENT with journey frontends |
| `ecs-log-lines` `JSON_TOKENS` | animals-frontend (`ecs-log-lines.js:59`), plants-frontend (`:59`), ins-frontend (`:66`) inside `topLevelKeysOf` | ❌ Module-scope `JSON_TOKENS` / `OPENERS` / `CLOSERS` (`test-helpers/ecs-log-lines.js:55-57`) and formatter-owned set (`:46-48`) | INCONSISTENT |
| `catchAll` `Request failed` | animals-frontend unwraps cause; plants-frontend logs the Boom; ins-frontend unwraps cause | Unwraps `response.data?.cause ?? response` (`errors.js:32`) | CONSISTENT with INS frontend / animals |
| `journeyLogArguments` | animals-frontend / plants-frontend ✅ | ❌ None | Expected (no journey engine) |
| `parseFailureWithoutInput` | ins-frontend ✅ | ❌ None | Expected (no JSON-body refusal client like `request-dependency.js`) |
| publish-metrics join | animals / plants `'+'`; ins-frontend `', '` | ❌ No `publish-metrics.js` | Expected (admin has no CDP metrics publisher) |

## Missing Changes

Inc-005 Decision 18 said the three frontend logger modules become this module. The frontends instead always export a destination (`logger-options.js:78-81`). This copy still exports `logDestination` only for ecs, asynchronously (`plugins/logger-options.js:82-85`), and `logger.js:9-11` rebuilds pretty/stdout. One module should own one destination for every format, matching the frontend twins (or the frontends should have become this module; they did not).

`JSON_TOKENS`, `OPENERS`, `CLOSERS` and the formatter-owned field set should move into the functions that use them, as animals `ecs-log-lines.js:58-61` and `:91-93`.

`NESTED_KEYS_JOINED_ONE_LEVEL_DEEP` should move into `mergeLineFields`, as animals `log-fields.js:31`.

## Unique Changes

- `setAuditDestination(logDestination)` when ecs (`plugins/logger-options.js:87-88`). Intentional: this service has CDP audit; the journey frontends do not.
- No `journeyLogArguments`. Expected.
- `eventFields({ notificationReference })` (`log-fields.js:13`). Expected: admin lines are about notifications, not journeys.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/server/plugins/logger-options.js:82-85` | `logDestination` is `pino.destination({ fd: 1, sync: false })` only for ecs, and `undefined` for pretty. Animals `logger-options.js:78-81`, plants `logger-options.js:78-81` and INS frontend `logger-options.js:78-81` always export a destination (`pino.destination(1)` or the pretty transport). Admin `logger.js:9-11` then rebuilds the missing destination, so two modules own one rule. | One module owns the log destination for every format, built the same way as the frontend twins. | Export `logDestination` for both formats as the three frontend `logger-options` modules do, using a synchronous ecs destination, and pass it straight to `pino`. |
| `src/server/common/helpers/logging/log-fields.js:30` | `NESTED_KEYS_JOINED_ONE_LEVEL_DEEP` sits at module scope. Animals `log-fields.js:31` and plants `log-fields.js:28` keep the list inside `mergeLineFields`. INS frontend `log-fields.js:30` matches this module-scope copy. | A one-function literal lives in that function in every `log-fields.js`. | Move the list into `mergeLineFields` as the journey frontends do. |
| `test-helpers/ecs-log-lines.js:55-57` | `JSON_TOKENS`, `OPENERS` and `CLOSERS` sit at module scope; `FIELDS_THE_FORMATTER_WRITES_AND_THE_SERVICE_CANNOT_STOP` sits at `:46-48`. Animals `ecs-log-lines.js:59-61` keeps the token pattern and opener/closer sets inside `topLevelKeysOf`, and `:91-93` keeps the formatter-owned set inside `reasonsCdpWouldNotKeepTheLine`. Plants and INS frontend match animals. | Each one-function literal lives inside the function that uses it. | Move the three token values into `topLevelKeysOf` and the formatter-owned set into `reasonsCdpWouldNotKeepTheLine`. |

## Statements Made Untrue

*None identified in this clone (searched: `journeyEventFields`, `messageNaming`, `journeyId` in a backend line, dropped-field advice that tells people to use custom fields).*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 3 inconsistencies found
**Summary:** Admin has `userFields` and the cause-unwrapping `Request failed` line, but its log destination is ecs-only and async, and its nested-keys and JSON-token literals stayed at module scope after the frontend twins moved them inside the function.
