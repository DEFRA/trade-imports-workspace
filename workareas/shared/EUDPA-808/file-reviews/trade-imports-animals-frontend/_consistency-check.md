# Consistency Check: trade-imports-animals-frontend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #539 | **Commit:** 981ee031d7282a94dd41edb3f2d7491207393e77

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `userFields` on missing-organisationId sign-in | plants-frontend ❌ (auth/controller.js:36-38, no `userFields` in log-fields.js), ins-frontend ✅ (auth/controller.js:57-59) | ✅ Present (`auth/controller.js:35-37`, `log-fields.js:22-23`) | INCONSISTENT (plants missing) |
| already-logged helper in `journeyLogArguments` | plants-frontend uses `errFieldUnlessLogged` (`journey-log-arguments.js:6-12`) | `isErrorLogged` (`journey-log-arguments.js:6-11`) | INCONSISTENT |
| `catchAll` `Request failed` line | plants-frontend inlines `errFieldUnlessLogged(response)` (`errors.js:31-39`); ins-frontend / admin unwrap `response.data?.cause ?? response` | `journeyLogArguments` with `response.data?.cause ?? response` (`errors.js:36-47`) | INCONSISTENT (plants) |
| `logDestination` always exported | plants-frontend ✅, ins-frontend ✅ (`logger-options.js:78-81`); admin ❌ ecs-only async (`logger-options.js:82-85`) | ✅ Always (`logger-options.js:78-81`) | CONSISTENT with frontends |
| `NESTED_KEYS_JOINED_ONE_LEVEL_DEEP` inside `mergeLineFields` | plants-frontend ✅ (`log-fields.js:28`); ins-frontend ❌ (`log-fields.js:30`), admin ❌ (`log-fields.js:30`) | ✅ Inside (`log-fields.js:31`) | CONSISTENT with plants |
| publish-metrics join | plants-frontend `'+'` (`publish-metrics.js:32`); ins-frontend `', '` (`publish-metrics.js:32`) | `'+'` (`publish-metrics.js:32`) | CONSISTENT with plants |
| `parseFailureWithoutInput` on JSON parse failure | ins-frontend ✅ (`log-fields.js:54`, `request-dependency.js:18`); plants-frontend ❌ | ❌ Not found; `refusal-code.js:1-2` parses JSON and `send.js:22-29` logs `{ err }` | INCONSISTENT |
| `ecs-log-lines` `JSON_TOKENS` inside `topLevelKeysOf` | plants-frontend ✅ (`ecs-log-lines.js:59`), ins-frontend ✅ (`ecs-log-lines.js:66`); admin ❌ module-scope (`ecs-log-lines.js:55`) | ✅ Inside (`ecs-log-lines.js:59`) | CONSISTENT with frontends |
| AC7 `Request failed` error object | plants-frontend logs the Boom (`errors.js:33`, test expects `Reference data unavailable`); ins-frontend / admin log the cause | Logs the cause (`errors.js:36`, test expects `connect ECONNREFUSED`) | INCONSISTENT (plants) |
| AC7 `Declaration refused` message | plants-frontend ✅ same message (`declaration/controller.js:66`) | ✅ `'Declaration refused'` (`declaration/controller.js:81`) | CONSISTENT (message) |
| AC7 `Backend refused request` | plants-frontend same message, no `tenantFields` (`send.js:58-61`); this repo spreads `tenantFields(otherIds)` (`send.js:65`) | Present | CONSISTENT for current callers (both pass `{ journeyId }` only) |

## Missing Changes

`parseFailureWithoutInput` lives in ins-frontend `log-fields.js:54-64` and is applied in `request-dependency.js:18` so a `SyntaxError` from `response.json()` cannot quote the body in `error.message`. This repo's `refusal-code.js:1-2` is `(await response.clone().json())?.code`, and `send.js:22-29` logs that parse failure as `{ err }`. Plants has the same gap.

## Unique Changes

- `userFields` (`log-fields.js:22-23`) used on the missing-organisationId sign-in (`auth/controller.js:35-37`). Intentional: INS frontend does the same; plants is the gap.
- `catchAll` goes through `journeyLogArguments` and unwraps `response.data?.cause`. Plants inlines and logs the Boom. Animals matches INS/admin on the cause; plants should follow.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/server/common/helpers/logging/journey-log-arguments.js:8-11` | `errorFieldsOf` skips an already-logged error with `isErrorLogged`. Plants `journey-log-arguments.js:8-12` does the same rule with `errFieldUnlessLogged`. Both helpers exist in each twin's `logged-error.js:8-11`. | One helper owns the already-logged decision in both journey frontends. | Both call `errFieldUnlessLogged`, or both call `isErrorLogged`. |
| `src/server/common/helpers/errors.js:36-47` | `catchAll` builds `Request failed` through `journeyLogArguments` with `err: response.data?.cause ?? response`. Plants `errors.js:31-39` inlines `errFieldUnlessLogged(response)` (the Boom) plus `eventFields` / `tenantFields`. Same event, two homes, and a different error object. | Both journey `catchAll`s use the same helper and log the cause when present. | Plants `catchAll` calls `journeyLogArguments` as this file does. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `src/server/app/docs/architecture.md:282-285` | The error page's `catchAll` and the save fallback "read the mark through `errFieldUnlessLogged`". | `catchAll` (`errors.js:36-47`) and `recoverableSave` (`kit.js:375-379`) go through `journeyLogArguments`, which uses `isErrorLogged` (`journey-log-arguments.js:6-11`). `errFieldUnlessLogged` is used on the copy-failed lines in `engine/journey.js:195` and `:209`. | The architecture doc names the helper those two lines actually call. | Say they skip a marked error through `journeyLogArguments`. |

*Also searched, no leftover hits in this clone: `journeyEventFields`, `messageNaming`, `journeyId` as a log field, dropped-field advice that tells people to use custom fields.*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 4 inconsistencies found
**Summary:** Animals has `userFields`, in-function nested-key and JSON token lists, and `'+'` metric joins, but disagrees with plants on the already-logged helper and the `Request failed` catchAll, and lacks INS frontend's parse-failure sanitiser.
