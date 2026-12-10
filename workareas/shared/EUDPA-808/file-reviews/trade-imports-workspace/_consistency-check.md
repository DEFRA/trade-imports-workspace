# Consistency Check: trade-imports-workspace

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #406 | **Commit:** fe66270d (docs, rules, skills) · #426 | **Commit:** a8ab645f (dev compose start period) · #427 | **Commit:** 3559b4a7 (`tim build duplication`)

## Cross-Repo Pattern Analysis

The #406 docs were checked against the service diffs in `.diffs/` by grepping for each name and claim they make.

| PR | Pattern (as the docs state it) | Service repos | This Repo (docs) | Status |
|----|-------------------------------|---------------|------------------|--------|
| #406 | Node helpers `eventFields`, `tenantFields`, `userFields`, `responseStatusFields`, `mergeLineFields` in `log-fields.js`; `namedValuesText` in `named-values-text.js`; `recordRequestLogFields` | animals-fe ✅, plants-fe ✅, ins-fe ✅, ins-admin ✅, routing-proxy ✅ | ✅ pino-logging.md §4, logging.md, LOGGING.md | CONSISTENT |
| #406 | `eventFields({ journeyId, reason })` as the one signature | animals-fe ✅, plants-fe ✅; ins-fe, ins-admin, routing-proxy ❌ take `{ notificationReference, reason }` | ❌ only `journeyId` documented | INCONSISTENT (see Naming and Reuse) |
| #406 | `messageNaming`, `journeyEventFields`, `uploadFields`, `errFieldUnlessLogged` removed | removed in animals-fe and plants-fe (plants renames `message-naming.js` to `named-values-text.js`) | ✅ no hits left outside `workareas/` snapshots | CONSISTENT |
| #406 | `logDestination` in `logger-options.js` spied by `recordEcsLogLines` | animals-fe ✅, plants-fe ✅, ins-fe ✅, routing-proxy ✅ | ✅ NODE.md, frontend.md | CONSISTENT |
| #406 | `@defra/cdp-log-pipeline` `createPipeline()` in the Node test helpers, exact-pinned | all 5 Node repos ✅ | ✅ logging.md "How the check works"; ⚠️ LOGGING.md says only "In the animals frontend" | CONSISTENT (LOGGING.md understates) |
| #406 | Node test-helper path: `src/server/common/test-helpers/ecs-log-lines.js`, but `test-helpers/ecs-log-lines.js` in ins-admin and routing-proxy | matches ✅ | ✅ pino-logging.md | CONSISTENT |
| #406 | Java `NamedValuesText`, `LogFields.withReference`, `LogFields.withTenantMessage`, `LogFields.TRACE_ID`/`EVENT_REASON`/`HTTP_REQUEST_METHOD`/`URL_PATH` | animals-be ✅, plants-be ✅, ins-be ✅, address-book ✅, dynamics-gw ✅; reference-data has `NamedValuesText` but no `withReference` (it has no notification reference) | ✅ spring-boot.md §15 | CONSISTENT |
| #406 | Java external-call line message `External call completed` at INFO and WARN, cause attached with `setCause` | all 6 Java repos ✅ (address-book `ExternalCallRecorder` now `line.setCause(cause)`) | ✅ LOGGING.md "The line" and step 1; ❌ spring-boot.md still says `External call failed` and "no throwable attached"; ❌ LOGGING.md tables still say no stack trace in Java | INCONSISTENT (see Statements Made Untrue) |
| #406 | `target/ecs-logs/{unit,integration}.log` plus a `.github/scripts` pipeline check, `temp_log/logger` exception, step in `sonarcloud.yml` | all 6 Java repos ✅ | ✅ logging.md | CONSISTENT |
| #406 | `EcsEventEncoder` nests `event/tenant/user/http/url/trace` and warns through the status manager on an unmapped key | all 6 Java repos have the `addWarn` and `LogFields` constants | ✅ spring-boot.md, LOGGING.md step 2 | CONSISTENT |
| #426 | `start_period: 120s` on the dev-mode Node services (ports 3000, 3002, 3003, 3004, 3005) | n/a (workspace only) | ✅ all five dev Node services changed; `frontend.compose.yml` (published images) stays 30s on purpose | CONSISTENT |
| #427 | `tim build duplication` ignores package and import lines | n/a | ✅ `--help` text and tests; ❌ `tim/README.md` section not updated | MINOR GAP |

## Missing Changes

- **#427, `tim/README.md:1583-1597`** ("`tim build duplication` — test code a branch copies"). The command's `--help` now says "Package and import statements are not counted: two files that share only those are not a copy", but the README section that describes what the command finds was not given the same sentence. CLAUDE.md rule 8 makes `--help` and the README the tool's documentation. Must: the README describes the exclusion. One way: add the `--help` sentence after "Set-up used by two tests belongs in the shared test helper."

## Unique Changes

- #406's `docs/best-practices/logging.md` is new and workspace-only. This is intended: it is AC 2's mapping guide.
- #426 and #427 are workspace-only tooling changes made to support the service PRs. #426 gives the dev-mode Node services a longer boot window. #427 stops the shared import blocks the new logging test helpers add from being reported as copies. Neither needs a counterpart in another repo.

## Naming and Reuse

| PR | File:Line | Finding | Must | One way |
|----|-----------|---------|------|---------|
| #406 | `docs/best-practices/node/pino-logging.md:110`, `:169`, and every `eventFields({ journeyId … })` example in pino-logging.md, hapi.md, LOGGING.md, WALKER.md and file-review-schema.md | The service PRs give `eventFields`'s key two names. animals- and plants-frontend use `eventFields = ({ journeyId, reason } = {})`. ins-frontend, ins-administration and routing-proxy use `eventFields = ({ notificationReference, reason } = {}) => nestedUnlessEmpty('event', { reference: notificationReference, reason })`. pino-logging.md lists all five repos in its baseline but documents only `journeyId`. In the INS services, `eventFields({ journeyId })` drops `event.reference` without an error. The ticket names EUDPA-848's `referenceNumber` as the target name. | One key name for the notification reference across all five Node `log-fields.js`, and the docs show that name | Make all five take the same key (`referenceNumber` per EUDPA-848, or `journeyId` until then) and update the doc examples to match. Otherwise the doc must name both signatures and the repos each one is in |

## Statements Made Untrue

| PR | File:Line | Says | Now true | Must | One way |
|----|-----------|------|----------|------|---------|
| #406 | `docs/best-practices/java/spring-boot.md:904` | "`ExternalCallMetrics.measure` … The log line it writes has a fixed message, `External call failed` … `ExternalCallRecorder` in `trade-imports-address-book` … carries the cause's class name and message as the key-value pairs `error.type` and `error.message`, with no throwable attached" | No service's production code logs `External call failed` (it is only in encoder test fixtures). Every Java `ExternalCallRecorder` logs `External call completed` at WARN on a failure. Address-book's `logCall` now does `line.setCause(cause)` and its Javadoc reads "A failure's line also carries the throwable" | The paragraph states the current message and that the cause is attached | Use the message `External call completed` (WARN, `event.outcome` `failure`) and say the cause is attached with `setCause`, so the encoder writes `error.stack_trace` |
| #406 | `.claude/skills/service-observability/references/LOGGING.md:187` (test table, failed call) | address-book `ExternalCallRecorderTest`: "`error.type` and `error.message` from the cause, and no throwable" | The recorder attaches the throwable | The row states what the test now proves | "…with the cause attached as the throwable" |
| #406 | `.claude/skills/service-observability/references/LOGGING.md:188` (IT row) | A failed find writes "`error.type` and `error.message`, and no `error.stack_trace`" | With `setCause`, the ECS encoder writes `error.stack_trace` | The row matches the IT's assertion | Re-read `ExternalCallRecorderIT` and state its stack-trace assertion |
| #406 | `.claude/skills/service-observability/references/LOGGING.md:37` and `:90` | `error.stack_trace` "Written by: Node" only. "Java: … the external-call line writes only `error.type` and `error.message`" | Java external-call lines now attach the cause (step 1 of this same file, line 117-119), so they write `error.stack_trace` too | The table and the failure table agree with step 1 | Set "Every service" on the `error.stack_trace` row, and say the Java external-call line writes the stack trace |
| #406 | `.claude/skills/service-observability/references/LOGGING.md:114` | "(address-book's encoder still has the guard step 2 leaves out)" | Step 2 was rewritten. It now describes writing `error.*` pairs flat "when the line carries no throwable", which is the guard. Nothing is "left out" any more | The parenthetical goes, or says what differs now | Delete the parenthetical |
| #406 | `docs/best-practices/node/testing/frontend.md:143` (`saveFallbackLogged` row) | "journey id in `event`, the ids named in the message" | Both frontends now put the ids in `tenant` through `tenantFields(ids)` under the fixed `SAVE_FALLBACK_LOG_MESSAGE`. The `refusalLogged` row beside it was updated, but this row was not | The row says `tenant.message` | "…the ids in `tenant.message`" |
| #406 | `.claude/skills/service-observability/references/LOGGING.md` ("In the animals frontend, `recordEcsLogLines` … run each line … through `@defra/cdp-log-pipeline`") | Only the animals frontend runs the pipeline | All five Node repos call `createPipeline()` in their `ecs-log-lines.js` (logging.md and pino-logging.md already say so) | It names every Node service | "In every Node service…" |

Searched for (old terms, review clone outside `workareas/`): `messageNaming`, `message-naming`, `journeyEventFields`, `uploadFields`, `errFieldUnlessLogged`, `writeLogsTo`, `requestBindings`, `cdp-uploader.upload*`, `External call <x> … in … ms`, `MDC.get("traceId")`, `%X{traceId}`, `interface.id`, "named in the message", "after the fixed text", "message prefix", `no throwable`, `error.stack_trace`, `start_period`, `jscpd`/`duplication`. The only hits on the old helper names are point-in-time snapshots under `workareas/shared/design-release-2-1/`, which are expected.

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 9 inconsistencies found (#406: 1 naming and 7 statements made untrue; #427: 1 missing README line; #426: none)
**Summary:** The #406 guides match the service PRs on helper names, file paths, the pipeline check and the encoder. They still describe the Java external-call failure line as it was before (no throwable, `External call failed`), leave one frontend.md row on `messageNaming` wording, and document only `journeyId` for an `eventFields` that three INS services key as `notificationReference`.
