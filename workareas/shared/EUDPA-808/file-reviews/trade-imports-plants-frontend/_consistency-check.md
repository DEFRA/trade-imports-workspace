# Consistency Check: trade-imports-plants-frontend

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #191 | **Commit:** f8cf1ad1019ddcf7fdfaaeace7a1c2b70bc4d3a3

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| `userFields` on missing-organisationId sign-in | animals-frontend ✅ (`auth/controller.js:35-37`, `log-fields.js:22-23`); ins-frontend ✅ (`auth/controller.js:57-59`, `log-fields.js:22-23`) | ❌ No `userFields` in `log-fields.js`; sign-in logs the message only (`auth/controller.js:36-38`) | INCONSISTENT |
| already-logged helper in `journeyLogArguments` | animals-frontend uses `isErrorLogged` (`journey-log-arguments.js:6-11`) | `errFieldUnlessLogged` (`journey-log-arguments.js:6-12`) | INCONSISTENT |
| `catchAll` `Request failed` line | animals-frontend `journeyLogArguments` with cause (`errors.js:36-47`) | Inlines `errFieldUnlessLogged(response)` (`errors.js:31-39`) | INCONSISTENT |
| `logDestination` always exported | animals-frontend ✅, ins-frontend ✅ (`logger-options.js:78-81`) | ✅ Always (`logger-options.js:78-81`) | CONSISTENT |
| `NESTED_KEYS_JOINED_ONE_LEVEL_DEEP` inside `mergeLineFields` | animals-frontend ✅ (`log-fields.js:31`); ins-frontend / admin module-scope | ✅ Inside (`log-fields.js:28`) | CONSISTENT with animals |
| publish-metrics join | animals-frontend `'+'` (`publish-metrics.js:32`); ins-frontend `', '` | `'+'` (`publish-metrics.js:32`) | CONSISTENT with animals |
| `parseFailureWithoutInput` | ins-frontend ✅ (`log-fields.js:54`, `request-dependency.js:18`) | ❌ Same as animals: `refusal-code.js:1-2` plus `send.js:22-29` logs `{ err }` | INCONSISTENT |
| `ecs-log-lines` `JSON_TOKENS` inside `topLevelKeysOf` | animals-frontend ✅ (`ecs-log-lines.js:59`); admin module-scope | ✅ Inside (`ecs-log-lines.js:59`) | CONSISTENT |
| AC7 same message `Declaration refused` | animals-frontend ✅ (`declaration/controller.js:81`) | ✅ (`declaration/controller.js:66`) | CONSISTENT (message) |
| AC7 `Request failed` fields | animals-frontend logs the cause (`errors.js:36`, test `connect ECONNREFUSED`) | Logs the Boom (`errors.js:33`, test `Reference data unavailable`) | INCONSISTENT |

## Missing Changes

- `userFields` is in animals `log-fields.js:22-23` and INS frontend `log-fields.js:22-23`. Plants `log-fields.js` has `eventFields`, `tenantFields`, `responseStatusFields` and `mergeLineFields` only. The missing-organisationId sign-in (`auth/controller.js:36-38`) logs `'Sign-in rejected: missing organisationId in Defra ID token'` with no `user.id`. Animals `auth/controller.js:35-37` logs `userFields({ userId: profile.sub })`; INS frontend `auth/controller.js:57-59` logs `userFields({ userId: profile.crn })`. The plants test (`auth/controller.test.js:228-238`) asserts the line with no `user`.
- `catchAll` should go through `journeyLogArguments` with the cause, as animals `errors.js:36-47`.
- `parseFailureWithoutInput` (INS frontend `log-fields.js:54`) for the JSON parse in `refusal-code.js:1-2`.

## Unique Changes

- `catchAll` inlines field helpers instead of `journeyLogArguments`. Not justified: plants already has `journeyLogArguments.js` and uses it on declaration, delete, dashboard and kit.
- Architecture logging example still spreads `eventFields` / `tenantFields` rather than `journeyLogArguments`. Not justified: `declaration/controller.js:59-67` already calls `journeyLogArguments`.
- No `userFields`. Not justified: the same sign-in refusal exists here (`auth/controller.js:35-42`).

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `src/server/auth/controller.js:36-38` | Missing-organisationId sign-in logs only the fixed message. Animals `auth/controller.js:35-37` puts `user.id` through `userFields({ userId: profile.sub })` on the same message; INS frontend `auth/controller.js:57-59` puts `user.id` through `userFields({ userId: profile.crn })`. Plants `log-fields.js` has no `userFields` (animals `log-fields.js:22-23` does). | The plants line carries `user.id` as the twins do. | Add `userFields` to `log-fields.js` and log `userFields({ userId: profile.sub })`. |
| `src/server/common/helpers/logging/journey-log-arguments.js:8-12` | `errorFieldsOf` skips an already-logged error with `errFieldUnlessLogged`. Animals `journey-log-arguments.js:8-11` uses `isErrorLogged`. Both helpers exist in each twin's `logged-error.js:8-11`. | One helper owns the already-logged decision in both journey frontends. | Both call `errFieldUnlessLogged`, or both call `isErrorLogged`. |
| `src/server/common/helpers/errors.js:31-39` | `catchAll` inlines `errFieldUnlessLogged(response)`, `eventFields` and `tenantFields` for `Request failed`. Animals `errors.js:36-47` calls `journeyLogArguments` with `err: response.data?.cause ?? response`. Plants logs the Boom; animals logs the cause. | Both journey `catchAll`s use the same helper and log the cause when present. | Call `journeyLogArguments` as animals `errors.js:36-47` does. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `src/server/app/docs/architecture.md:303-310` | The canonical declaration refusal is `request.logger.info({ ...eventFields({ journeyId, reason }), ...tenantFields({ concurrencyToken }) }, 'Declaration refused')`. | `declaration/controller.js:59-67` calls `journeyLogArguments({ journeyId, reason, concurrencyToken }, 'Declaration refused')`. Animals `architecture.md:294-305` already shows that helper. | The example is the call the controller makes. | Copy the animals `architecture.md` `journeyLogArguments` block. |

*Also searched, no leftover hits in this clone: `journeyEventFields`, `messageNaming`, `journeyId` as a log field, dropped-field advice that tells people to use custom fields. `architecture.md` no longer names `journeyEventFields`; the example still uses the pre-helper spread.*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 5 inconsistencies found
**Summary:** Plants is missing `userFields` on the shared sign-in refusal, inlines `catchAll` instead of `journeyLogArguments`, disagrees with animals on the already-logged helper, and its architecture example still shows the old field spread.
