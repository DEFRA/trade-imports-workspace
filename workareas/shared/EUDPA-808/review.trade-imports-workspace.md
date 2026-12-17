# Repository Review: trade-imports-workspace

**PR:** #406
**Commit reviewed:** a2e789b9a681557a2b28ee3c585044b5f18efb16
**Files Changed:** 46

## Summary
The language-neutral mapping guide, house rules and skill pointers landed (AC1–AC3). Several sentences still treat animals as the only Java encoder owner, omit ins-frontend from the pino baseline, teach flat error.* key-values without setCause, and say refusal details are named in the message. spring-boot.md's AdminSecretFilter prose contradicts its isBlank example.

## File Analysis Summary

| File | Verdict | Critical | Major | Minor |
|------|---------|----------|-------|-------|
| `.claude/rules/code-quality.md` | SAFE | 0 | 0 | 0 |
| `.claude/rules/java.md` | SAFE | 0 | 0 | 0 |
| `.claude/rules/node.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/code-style/assets/file-style-schema.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/frontend-change/SKILL.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/frontend-change/decisions.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/prototype/references/house-conventions.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/requirements-pipeline/workflow/codex/fix.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/requirements-pipeline/workflow/codex/implement.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/requirements-pipeline/workflow/codex/review.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/requirements-pipeline/workflow/increment-build-loop.js` | SAFE | 0 | 0 | 0 |
| `.claude/skills/review/SKILL.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/review/assets/file-review-schema.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/review/assets/routing.json` | SAFE | 0 | 0 | 0 |
| `.claude/skills/review/references/FILE_REVIEWER.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/review/references/WALKER.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/service-observability/SKILL.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/service-observability/references/LOGGING.md` | NEEDS ATTENTION | 0 | 1 | 0 |
| `.claude/skills/service-observability/references/METRICS.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/service-observability/references/NODE.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/ticket/assets/plan-review-checklist.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/ticket/assets/refactorer-cheat-sheet.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/ticket/references/IMPLEMENTOR.md` | SAFE | 0 | 0 | 0 |
| `.claude/skills/ticket/references/PLANNER.md` | SAFE | 0 | 0 | 0 |
| `docker/stack/dev.compose.yml` | SAFE | 0 | 0 | 0 |
| `docs/best-practices/java/aws-sdk-v2.md` | SAFE | 0 | 0 | 0 |
| `docs/best-practices/java/modern-java.md` | SAFE | 0 | 0 | 0 |
| `docs/best-practices/java/spring-boot.md` | NEEDS ATTENTION | 0 | 1 | 0 |
| `docs/best-practices/java/testing/integration.md` | SAFE | 0 | 0 | 0 |
| `docs/best-practices/java/testing/unit.md` | SAFE | 0 | 0 | 0 |
| `docs/best-practices/logging.md` | NEEDS ATTENTION | 0 | 1 | 0 |
| `docs/best-practices/node/code-style.md` | SAFE | 0 | 0 | 0 |
| `docs/best-practices/node/hapi.md` | SAFE | 0 | 0 | 0 |
| `docs/best-practices/node/pino-logging.md` | NEEDS ATTENTION | 0 | 1 | 0 |
| `docs/best-practices/node/testing/frontend.md` | SAFE | 0 | 0 | 0 |
| `tim/README.md` | SAFE | 0 | 0 | 0 |
| `tim/src/backlog/__fixtures__/standards/__golden__/detect-tech.json` | SAFE | 0 | 0 | 0 |
| `tim/src/backlog/standards/rules.test.js` | SAFE | 0 | 0 | 0 |
| `tim/src/build/duplication.js` | SAFE | 0 | 0 | 0 |
| `tim/src/build/duplication.test.js` | SAFE | 0 | 0 | 0 |
| `tim/src/clients/sonar-client.js` | SAFE | 0 | 0 | 0 |
| `tim/src/clients/sonar-client.test.js` | SAFE | 0 | 0 | 0 |
| `tim/src/commands/build/duplication.js` | SAFE | 0 | 0 | 0 |
| `tim/src/commands/sonar/index.js` | SAFE | 0 | 0 | 0 |
| `tim/src/commands/sonar/index.test.js` | SAFE | 0 | 0 | 0 |
| `tim/src/test-support/fixtures/sonar/new-coverage-pull-request.json` | SAFE | 0 | 0 | 0 |

## Positive Observations
docs/best-practices/logging.md exists as the one mapping guide. House rules and review/ticket skills point at it. The CDP schema table is the source of kept fields.

## Test Coverage
- Unit tests: Present for tim duplication and sonar helpers touched by the branch
- Integration tests: N/A for the guides

## Risk Assessment
**Overall Risk:** Medium
**Rationale:** A later service copied from LOGGING.md would still write dropped error.* keys; AC3 is not fully met until those sentences match the code.

| # | File | Line | Severity | Category | Issue | Must | One way | Disposition | Status | Notes |
|---|------|------|----------|----------|-------|------|---------|-------------|--------|-------|
| 1 | .claude/skills/service-observability/references/LOGGING.md | 123 | Major | comments | The Java how-to still adds error.type and error.message as key-value pairs and does not setCause (LOGGING.md:123-134). logging.md says log the throwable so CDP keeps nested error fields; plants ExternalCallRecorder.java:77 uses setCause. Animals ExternalCallRecorder still uses this dropped-key pattern and is RISKY on this review. | the Java external-call how-to attaches the throwable with setCause and does not add error.type or error.message key-values. | copy plants ExternalCallRecorder.recordFailure. | Fix | Done | d6d3b71b |
| 2 | docs/best-practices/java/spring-boot.md | 705 | Major | comments | The AdminSecretFilter example now refuses when adminSecret.isBlank (line 660) but the load-bearing list still says start-up validation owns that case so the filter needs no blank check of its own. | the prose matches the example. | delete the no-blank-check sentence, or drop the isBlank branch from the example. | Fix | Done | 4f49d03a |
| 3 | docs/best-practices/logging.md | 110 | Major | comments | The Java check exception is explained as the animals backend's EcsEventEncoder writing log.logger (logging.md:110). Every Java twin now has that encoder (plants, INS, gateway, address-book, reference-data). The sentence names one service as owner of a shared contract. | the guide names the encoder as the Java services' encoder, not animals-only. | 'the nested log.logger each Java EcsEventEncoder writes'. | Fix | Done | c73ac21c |
| 4 | docs/best-practices/node/pino-logging.md | 3 | Major | comments | The baseline sentence names animals-frontend, plants-frontend and ins-administration, and omits ins-frontend which now uses the same ecsFormat, log-fields and pipeline check. Line 179 then names animals, plants or ins frontend for the pipeline check and omits administration, which has createPipeline in test-helpers/ecs-log-lines.js:1. | the guide names every Node service that uses this logging shape. | list animals-frontend, plants-frontend, ins-frontend and ins-administration in the baseline sentence and in the pipeline-check sentence. | Fix | Done | c0a774cb |
| 5 | .claude/skills/service-observability/references/LOGGING.md | 89 | Major | comments | Says both journey catchAlls leave err off a marked error through errFieldUnlessLogged. Animals errors.js:36-47 and kit.js go through journeyLogArguments, which uses isErrorLogged. | the skill names the helper each twin actually calls, or names the shared mark without picking one helper. | through the already-logged mark on logged-error.js. | Fix | Done | d5addbb5 |
| 6 | docs/best-practices/node/testing/frontend.md | 142 | Major | comments | refusalLogged details still 'named in the message'. Animals / plants kit.logRefusal put those values in tenant.message through journeyLogArguments. | the table states the new field. | named in tenant.message. | Fix | Done | a5696e12 |
| 7 | docs/best-practices/node/testing/frontend.md | 143 | Major | comments | saveFallbackLogged ids still 'named in the message'. The helpers put ids in tenant.message (animals kit.js:376-378, plants kit.js:334-337). | the table states the new field. | the ids named in tenant.message. | Merged | — | merged into #6 |
| 8 | docs/best-practices/node/hapi.md | 247 | Major | comments | The catch-all example is errFieldUnlessLogged(response). Animals errors.js:36-47 uses journeyLogArguments with the cause. Plants errors.js:31-39 matches this example (the Boom, not the cause). | the worked example is one real catch-all, or shows both twins. | show animals journeyLogArguments call with the cause, which INS frontend and admin also unwrap. | Fix | Done | 08764a4b |
| 9 | docs/best-practices/node/hapi.md | 257 | Major | comments | Bad example still attributes a two-line catch-all to animals errors.js. That file now writes one Request failed line through journeyLogArguments. | the bad example is not attributed to code that no longer does it. | drop the animals path, or show a generic two-line anti-pattern. | Fix | Done | 4428efc2 |
| 10 | docker/stack/dev.compose.yml | 20 | Major | structure | eb179273 changes the dev-stack Node healthcheck start_period from 30s to 120s, which is not structured logging | this healthcheck change is not on the EUDPA-808 branch. | revert it here and open it on its own pull request. | Fix | Done | Reverted on the logging branch. Kept on chore/EUDPA-808-dev-stack-health-and-tim-tools.; c5771a26 |
| 11 | tim/src/build/duplication.js | 92 | Major | structure | 08601e76 makes tim build duplication ignore package and import lines, which is not structured logging | this duplication change is not on the EUDPA-808 branch. | revert it here and open it on its own pull request. | Fix | Done | Reverted on the logging branch. Kept on chore/EUDPA-808-dev-stack-health-and-tim-tools.; 04164de2 |
| 12 | tim/src/commands/sonar/index.js | 259 | Major | structure | c65c7e88 adds tim sonar coverage, which is not structured logging | this sonar coverage command is not on the EUDPA-808 branch. | revert it here and open it on its own pull request. | Fix | Done | Reverted on the logging branch. Kept on chore/EUDPA-808-dev-stack-health-and-tim-tools.; 5a026644 |
| 13 | docs/best-practices/node/pino-logging.md | 179 | Major | comments | The pipeline-check path is wrong for administration and the guide omits the routing proxy | the guide names each service's real helper path, including test-helpers/ecs-log-lines.js for administration and the routing proxy. | name the administration path separately and add the routing proxy to lines 3 and 179. | Fix | Done | Guide names the administration and routing-proxy helper path.; 41f858e2 |
| 14 | docs/best-practices/java/spring-boot.md | 707 | Major | comments | The guide says the example tracing filter puts method, path and trace id in the MDC, but the example only puts trace.id | the section 13 example matches the prose and the live animals filter: it runs first and puts method, path and trace id in the MDC. | change the example's order and MDC keys to match the live filter. | Fix | Done | Tracing filter example puts method, path and trace id and runs first.; 41f858e2 |
| 15 | docs/best-practices/java/testing/unit.md | 543 | Minor | correctness | PR comment #25 (amieljemei): the EcsEventEncoderTest row says 19 tests, but animals-backend's EcsEventEncoderTest has 21 since 87a7180 (B-3) added two warn-on-dropped-key tests, which the Proves cell does not name either | the row's test count matches animals-backend's EcsEventEncoderTest. | change 19 to 21 and add 'a status warning naming each key it does not write' to the Proves cell |  |  |  |
| 16 | .claude/skills/review/references/FILE_REVIEWER.md | 299 | Major | duplication | 4b85a84f gave code-quality.md's throwable rule an exception: a rethrown failure's line may carry only error.type and error.message (the W-2 ExternalCallRecorder line). The restatements were not updated: FILE_REVIEWER.md:299-300 'Lost cause. getMessage() or err.message logged in place of the throwable', IMPLEMENTOR.md:115-116 'Log the throwable or { err }, never only getMessage()', refactorer-cheat-sheet.md:74 'getMessage() logged instead of the throwable'. A reviewer or implementor following them raises or 'fixes' a lost cause on every Java ExternalCallRecorder failure line, which the house rule now allows. | every skill line that restates the lost-cause rule carries the same rethrow exception as code-quality.md, or points to code-quality.md instead of restating it. | append 'unless the failure is rethrown and logged in full where it is handled (code-quality.md, Logging and errors)' to FILE_REVIEWER.md:299, IMPLEMENTOR.md:115 and refactorer-cheat-sheet.md:74. | Merged | — | merged into #18 |
| 17 | docs/best-practices/logging.md | 123 | Major | comments | The new 'What the Java check cannot see' list says the encoder leaves off a key 'that has none of the prefixes this guide maps' (:123), and :135 tells authors a key is safe once 'this guide maps it'. That is not the encoder's rule: every EcsEventEncoder (e.g. animals EcsEventEncoder.java:42, :103-110, :124) nests only event./tenant./user./http./url./trace. and error.code, so server.address, which this guide maps at :33, is dropped from a Java line with only a status-manager warning while passing the doc's own check. Bullet 2 (:124) also misses that error.code is kept on a line with a throwable (isNested runs first). | the list and the advice at :135 state the prefixes the Java encoder actually writes, so a mapped field the Java encoder drops (server.address) is named as lost, and error.code is excepted from the throwable bullet. | name the six nested prefixes plus error.* (flat) and error.code (nested, kept beside a throwable) instead of 'the prefixes this guide maps', and say server.address is Node-only until an encoder nests server. |  |  |  |
| 18 | .claude/rules/code-quality.md | — | Major | duplication | One rule, 6 findings across 6 repos: trade-imports-address-book#14, trade-imports-animals-backend#28, trade-imports-ins-backend#13, trade-imports-plants-backend#21, trade-imports-reference-data#16, trade-imports-workspace#16 — the throwable-logging rule (log the throwable, unless a rethrown failure's line carries only error.type and error.message) is restated without its rethrow exception in each Java repo's AGENTS.md and in FILE_REVIEWER.md, IMPLEMENTOR.md and the refactorer cheat sheet | one owner holds the throwable-logging rule, its rethrow exception included; every restatement points to it or says the same thing, and none says 'never only getMessage()' with no exception. | keep code-quality.md 'Logging and errors' as the owner, and in each AGENTS.md logging bullet and each review persona replace the restated rule with a pointer to that bullet (or copy its wording exactly, exception included). |  |  |  |

## Repository Verdict
**Status:** NEEDS ATTENTION

## Refresh Summary (2026-12-17)

**Commit reviewed:** 5ecce3402fb7dbb05da8c3e7f840e85023efe25b
**Files refreshed:** 25 (PR files changed since the last review, plus coverage gaps; files brought in only by merges of origin/main were left out)
**New items added:** 2, before findings that share a root were merged into owner items
**Open items now:** 3 (pending, Discuss, or Fix not done)
**Reviewer PR comments (amieljemei, 10 Dec), checked against this commit:** Fixed 45, Partly fixed 0, Not done 1, Declined 3, Out of ticket 5 (of 54 rows). Detail: [comment-check/trade-imports-workspace.md](comment-check/trade-imports-workspace.md)

Scope: EUDPA-808 only. Lines identical on origin/main, or deferred to EUDPA-909, 911 or 912 and confirmed older than this branch, are out of ticket and raise no item.
