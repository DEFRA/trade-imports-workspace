# Consistency Check: trade-imports-workspace

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #406 | **Commit:** a2e789b9a681557a2b28ee3c585044b5f18efb16

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| Mapping guide names every Java encoder | Every Java twin has `EcsEventEncoder` (animals, plants, INS, gateway, address-book, reference-data) | `docs/best-practices/logging.md:110` still says "the animals backend's `EcsEventEncoder`" | INCONSISTENT |
| Pino guide names every Node service | animals-frontend, plants-frontend, ins-frontend, ins-administration all use ecsFormat + `log-fields` + `ecs-log-lines` pipeline check | `docs/best-practices/node/pino-logging.md:3` lists animals-frontend, plants-frontend and ins-administration; omits ins-frontend. `:179` names animals, plants or ins frontend; omits administration | INCONSISTENT |
| Java external-call how-to matches code | plants `ExternalCallRecorder.java:77` uses `setCause(cause)`; animals `ExternalCallRecorder.java:141-142` still adds `error.type` / `error.message` key-values | `.claude/skills/service-observability/references/LOGGING.md:123-134` still teaches the flat `error.*` key-values and no `setCause`; `:137` says copy animals-backend's encoder | INCONSISTENT |
| Catch-all helper named in guides | animals-frontend `errors.js:36-47` uses `journeyLogArguments` / `isErrorLogged`; plants-frontend `errors.js:31-39` uses `errFieldUnlessLogged(response)` | `LOGGING.md:89` says both journey catchAlls leave `err` off through `errFieldUnlessLogged`; `hapi.md:247-249` shows `errFieldUnlessLogged(response)` as the catch-all | INCONSISTENT |
| Test-helper table after the field move | animals / plants `kit.logRefusal` puts details in `tenant.message` via `journeyLogArguments` | `docs/best-practices/node/testing/frontend.md:142-143` still says details and ids are "named in the message" | INCONSISTENT |

## Missing Changes

- `pino-logging.md:3` should name `trade-imports-ins-frontend` (pinned `logger-options.js` uses the same ecsFormat / `logDestination` / `log-fields` shape). Routing-proxy is empty-diff / out of logging work; omitting it is expected.
- `pino-logging.md:179` should name ins-administration: its `test-helpers/ecs-log-lines.js:1` runs `createPipeline`.
- `logging.md:110` should name the Java encoder as every service's encoder.
- `LOGGING.md` Java how-to should attach the throwable (`setCause`) rather than writing flat `error.type` / `error.message` key-values.
- `testing/frontend.md:142-143` should say `tenant.message`, matching `logging.md`.

## Unique Changes

The language-neutral mapping guide (`docs/best-practices/logging.md`) and the house-rule pointers. Intentional (AC2, AC3). The findings below are leftover sentences in those guides, not extra services.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `docs/best-practices/logging.md:110` | The Java pipeline exception is explained as "the nested `log.logger` that the animals backend's `EcsEventEncoder` writes". Every Java twin now has that encoder (plants, INS, gateway, address-book, reference-data). | The guide names the encoder as the Java services' encoder, not animals-only. | "the nested `log.logger` each Java `EcsEventEncoder` writes". |
| `docs/best-practices/node/pino-logging.md:3` | Baseline sentence names `trade-imports-animals-frontend`, `trade-imports-plants-frontend` and `trade-imports-ins-administration`, and omits `trade-imports-ins-frontend`, which uses the same ecsFormat, `log-fields` and pipeline check (`ins-frontend` `logger-options.js:1-81`). Line 179 then names "an animals, plants or ins frontend" for the pipeline check and omits administration (`ins-administration` `test-helpers/ecs-log-lines.js:1`). | The guide names every Node service that uses this logging shape. | List animals-frontend, plants-frontend, ins-frontend and ins-administration in the baseline sentence and in the pipeline-check sentence. |
| `.claude/skills/service-observability/references/LOGGING.md:123-134` | The Java how-to still adds `error.type` and `error.message` as key-value pairs and does not `setCause`. `logging.md:37` says log the throwable so the logger writes `error.*`. Plants `ExternalCallRecorder.java:77` uses `setCause(cause)`. Animals `ExternalCallRecorder.java:141-142` still uses this dropped-key pattern. Line 137 says "Copy animals-backend's `EcsEventEncoder`". | The Java external-call how-to attaches the throwable with `setCause` and does not add `error.type` or `error.message` key-values, and names the encoder as every Java service's copy. | Copy plants `ExternalCallRecorder.recordFailure`; say copy the service's `EcsEventEncoder`. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `docs/best-practices/logging.md:110` | The dropped `temp_log/logger` path is a copy of `log.logger` "that the animals backend's `EcsEventEncoder` writes as this guide requires". | Every in-scope Java service writes that nested `log.logger` through its own `EcsEventEncoder`. | The sentence names the shared encoder, not animals. | "each Java `EcsEventEncoder` writes". |
| `docs/best-practices/node/pino-logging.md:3` | Pino ECS is used in animals-frontend, plants-frontend and ins-administration. | INS frontend uses the same stack (`logger-options.js:1-81`, `ecs-log-lines.js:1`). | The baseline lists every Node service that follows this guide. | Add `trade-imports-ins-frontend`. |
| `docs/best-practices/node/pino-logging.md:179` | An animals, plants or ins frontend test that records a dropped field fails. | Administration's `recordEcsLogLines` also runs `createPipeline` (`test-helpers/ecs-log-lines.js:1`). | The pipeline-check sentence names administration too. | "An animals, plants, ins frontend or ins-administration test". |
| `.claude/skills/service-observability/references/LOGGING.md:89` | The journey error page's `Request failed` line and the save fallback leave `err` off a marked error "through `errFieldUnlessLogged`". | Plants `errors.js:33` and plants `journey-log-arguments.js:6-12` do use `errFieldUnlessLogged`. Animals `errors.js:36-47` and `kit.js:375-379` go through `journeyLogArguments`, which uses `isErrorLogged` (`journey-log-arguments.js:6-11`). | The skill names the helper each twin actually calls, or names the shared mark without picking one helper. | "through the already-logged mark on `logged-error.js`". |
| `.claude/skills/service-observability/references/LOGGING.md:123-134` | A failed external call logs the cause as flat `error.type` / `error.message` key-values and does not attach the throwable. | `logging.md:37` says log the throwable. Plants `ExternalCallRecorder.java:77` uses `setCause`. | The how-to matches `logging.md` and the plants recorder. | `line.setCause(cause)` and no `error.*` key-values. |
| `docs/best-practices/node/testing/frontend.md:142` | `refusalLogged` puts "other details and error codes named in the message". | Animals / plants `kit.logRefusal` put those values in `tenant.message` through `journeyLogArguments` (animals `kit.js:167-175`, plants `kit.js:180-188`). | The table states the new field. | "named in `tenant.message`". |
| `docs/best-practices/node/testing/frontend.md:143` | `saveFallbackLogged` puts "the ids named in the message". | The same helpers put ids in `tenant.message` (animals `kit.js:376-378`, plants `kit.js:334-337`). | The table states the new field. | "the ids named in `tenant.message`". |
| `docs/best-practices/node/hapi.md:247-249` | The catch-all logs `{ ...errFieldUnlessLogged(response), ...responseStatusFields(statusCode) }`. | Animals `errors.js:36-47` uses `journeyLogArguments` with `response.data?.cause ?? response`. Plants `errors.js:31-39` matches this example (the Boom, not the cause). | The worked example is one real catch-all, or shows both twins. | Show animals' `journeyLogArguments` call with the cause, which INS frontend and admin also unwrap (`ins-frontend` `errors.js:28`, admin `errors.js:32`). |
| `docs/best-practices/node/hapi.md:257` | Bad example: "`src/server/common/helpers/errors.js` in the animals frontend" writes two lines, a bare stack string then a cause message. | Animals `errors.js:36-47` writes one `Request failed` line through `journeyLogArguments`. | The bad example is not attributed to code that no longer does it. | Drop the animals path, or show a generic two-line anti-pattern. |

*Also searched, no leftover hits: `journeyEventFields`, `messageNaming`, `journeyId` in a Java log line, dropped-field advice that tells people to use custom fields (guides now say `tenant.message` or "never a field of its own"). `docs/.claude/skills/service-observability/references/LOGGING.md` is a same-size copy of the `.claude` file; the same untrue sentences sit there.*

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 9 inconsistencies found
**Summary:** The mapping guide and pino guide still talk as if animals owns the Java encoder and INS frontend is not a Pino ECS service, and observability plus testing/hapi guides still teach flat `error.*` key-values, `errFieldUnlessLogged` for both journey catchAlls, and details "named in the message".
