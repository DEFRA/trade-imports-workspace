# Consistency Check: trade-imports-ins-tests

**Ticket:** EUDPA-808
**All repos in scope:** trade-imports-address-book, trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-dynamics-gateway, trade-imports-ins-administration, trade-imports-ins-backend, trade-imports-ins-frontend, trade-imports-ins-tests, trade-imports-plants-backend, trade-imports-plants-frontend, trade-imports-reference-data, trade-imports-routing-proxy, trade-imports-workspace
**PR:** #184 | **Commit:** 0fc166f

PR #184 has no changed files. The question is whether the service PRs change anything an end-to-end spec in this repo observes, so that CLAUDE.md rule 2 ("a fix that needs two repos changes both, the tests repo included") would require a change here.

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| Log line messages and fields moved to ECS fields (`event.reference`, `event.reason`, `tenant.id`, `user.id`, `tenant.message`) | all service repos ✅ | No spec reads service logs: no `docker logs`, log file, pino or ECS field read anywhere in `tests/`, `adapters/`, `fixtures/`, `utils/` | EXPECTED |
| `@defra/cdp-log-pipeline` check in build or tests (AC 6) | every service repo ✅ | Not a service; it emits no service logs to CDP | EXPECTED |
| External-call log line (`ExternalCallRecorder`, outbound call logging) | Java backends ✅ | No spec asserts on it | EXPECTED |
| Error bodies (`ProblemDetail`) refactored onto `ProblemDetailsFactory` in animals-backend, ins-backend, reference-data | 3 backends ✅ | The only error-body assertion is `body.type === 'https://api.cdp.defra.cloud/problems/validation-error'` (`tests/ins/e2e/features/address-book/expected-api-refusal.ts:12`), against address-book, whose diff does not touch problem types. The types, titles and details in the refactored handlers keep their values (e.g. animals-backend `GlobalExceptionHandler` keeps `TYPE_VALIDATION_ERROR`, `"Malformed Request"` and the same detail text) | CONSISTENT |
| `traceId` property removed from inline `ProblemDetail` builds | animals-backend, ins-backend, reference-data, plants-backend (tests assert `doesNotContainKey("traceId")` in some) | No spec reads `traceId` from an error body. The only `traceId` assertions are on admin audit records (`tests/admin-animals/e2e/features/admin-notifications.spec.ts:105,220,252`), and no diff changes how audit records get their trace id; `TraceIdPropagationInterceptor` changes only its Javadoc | CONSISTENT |
| Outbox aggregate id (`Imports.Notification.GBN-AG.<ref>`) | animals-backend moves `buildAggregateId` to `OutboxAggregateIds.aggregateIdOf` with the same prefix | Outbox specs under `tests/admin-animals/e2e/features/outbox-event-*.spec.ts` see the same ids | CONSISTENT |
| User-visible frontend behaviour (views, copy, routes, status codes) | Node diffs touch no `.njk`, copy or route config; ins-administration's controller changes are log fields and comment removal only (`auth/controller.js`, `*/notifications/controller.js`) | No spec affected | CONSISTENT |
| Shared `eslint-rules/code-quality.js` (AGENTS.md: "same file as in the Node frontends ... change it there first and copy it across") | Not changed in any Node repo diff | Unchanged | CONSISTENT |

## Missing Changes

*None identified.* No service PR changes a response body, header, page, route, stored record or event that a spec here asserts on, and no spec reads log output, so the tests repo has nothing to change for this ticket.

## Unique Changes

*None identified.* (PR #184 is empty.)

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|

*None identified.*

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|

*None identified (searched: `logs`, `logger`, `pino`, `ecs`, `docker logs`, `event.action`, `event.reason`, `external call`, `outbound`, `traceId`, `problems/`, `Validation Error`, `Malformed Request`, `.detail`, `.title`, `errors`, `Log it with { err }` in `eslint-rules/code-quality.js`, `AGENTS.md`, `README.md`, `docs/*.md`).* The `no-message-only-error-log` and silent-catch messages in `eslint-rules/code-quality.js:151,223` ("Log ... { err } and the ids support searches by") remain true under the new `.claude/rules/code-quality.md` logging rules, which keep "Log the throwable (Java) or `{ err }` (pino)".

## Verdict

**Status:** CONSISTENT
**Issues:** 0 inconsistencies found
**Summary:** The service PRs change only log lines, log plumbing and refactors that keep the observable error bodies, ids and pages the e2e specs assert on, so an empty tests-repo PR is correct.
