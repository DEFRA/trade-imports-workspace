# Code Review: EUDPA-808

**Ticket:** Structured ECS logging across all services
**Reviewer:** Claude Code Agent
**Date:** 10 December 2026
**Verdict:** CONCERNS
**Notes:** Two Critical items in plants-backend (#82, #88) block AC 5 and AC 7; AC 9 (fields visible in OpenSearch, nothing in cdp-broken-logs) can only be checked after each service deploys.

## Summary

Thirteen repos move their log lines onto the CDP log schema: a custom `EcsEventEncoder` in every Java service, ECS pino formatting and recorders in every Node service, a `@defra/cdp-log-pipeline` check in each repo's build or tests, and the workspace guides, house rules and skills that teach the mapping. The shared machinery is sound and largely the same across twins, but the review found 873 items. After merging those that share a root, within and across repos, 505 remain open. They are mostly field placement that drifts between twins, rules restated in several places, and log lines that no test checks against the pipeline.

## Repositories Analyzed

| Repository | PR | Commit | Files Changed | Verdict | Review |
|------------|-----|--------------|---------------|---------|--------|
| trade-imports-address-book | #42 | cb3dcd0 | 60 | NEEDS ATTENTION | [review.trade-imports-address-book.md](review.trade-imports-address-book.md) |
| trade-imports-animals-backend | #161 | 7785454 | 94 | NEEDS ATTENTION | [review.trade-imports-animals-backend.md](review.trade-imports-animals-backend.md) |
| trade-imports-animals-frontend | #539 | d3c2d7f | 96 | NEEDS ATTENTION | [review.trade-imports-animals-frontend.md](review.trade-imports-animals-frontend.md) |
| trade-imports-dynamics-gateway | #48 | f40e7ee | 77 | NEEDS ATTENTION | [review.trade-imports-dynamics-gateway.md](review.trade-imports-dynamics-gateway.md) |
| trade-imports-ins-administration | #10 | 6ca3965 | 55 | NEEDS ATTENTION | [review.trade-imports-ins-administration.md](review.trade-imports-ins-administration.md) |
| trade-imports-ins-backend | #49 | fba3748 | 77 | NEEDS ATTENTION | [review.trade-imports-ins-backend.md](review.trade-imports-ins-backend.md) |
| trade-imports-ins-frontend | #135 | ecb5ff0 | 78 | NEEDS ATTENTION | [review.trade-imports-ins-frontend.md](review.trade-imports-ins-frontend.md) |
| trade-imports-ins-tests | #184 | 0fc166f | 0 | SAFE | [review.trade-imports-ins-tests.md](review.trade-imports-ins-tests.md) |
| trade-imports-plants-backend | #34 | 2fdd931 | 64 | RISKY | [review.trade-imports-plants-backend.md](review.trade-imports-plants-backend.md) |
| trade-imports-plants-frontend | #191 | 8df2960 | 75 | NEEDS ATTENTION | [review.trade-imports-plants-frontend.md](review.trade-imports-plants-frontend.md) |
| trade-imports-reference-data | #57 | 96750a6 | 58 | NEEDS ATTENTION | [review.trade-imports-reference-data.md](review.trade-imports-reference-data.md) |
| trade-imports-routing-proxy | #18 | 8a7070c | 19 | NEEDS ATTENTION | [review.trade-imports-routing-proxy.md](review.trade-imports-routing-proxy.md) |
| trade-imports-workspace | #406, #426, #427 | fe66270, a8ab645, 3559b4a | 36 + 1 + 3 | NEEDS ATTENTION | [review.trade-imports-workspace.md](review.trade-imports-workspace.md) |

The workspace review's "Findings by PR" section names the PR of each workspace item: #406 has 49 items, #426 none, #427 three.

## Open items after merging

| Repo | Open | Critical | Major | Minor |
|---|---|---|---|---|
| trade-imports-address-book | 34 | 0 | 31 | 3 |
| trade-imports-animals-backend | 104 | 0 | 96 | 8 |
| trade-imports-animals-frontend | 59 | 0 | 55 | 4 |
| trade-imports-dynamics-gateway | 58 | 0 | 49 | 9 |
| trade-imports-ins-administration | 26 | 0 | 25 | 1 |
| trade-imports-ins-backend | 57 | 0 | 53 | 4 |
| trade-imports-ins-frontend | 53 | 0 | 52 | 1 |
| trade-imports-plants-backend | 20 | 2 | 15 | 3 |
| trade-imports-plants-frontend | 36 | 0 | 35 | 1 |
| trade-imports-reference-data | 20 | 0 | 19 | 1 |
| trade-imports-routing-proxy | 9 | 0 | 9 | 0 |
| trade-imports-workspace | 29 | 0 | 25 | 4 |
| **Total** | **505** | **2** | **464** | **39** |

113 cross-repo owner items hold rules found in several repos (for example `animals-backend#151`, no ThreadLocal side channel in `EcsEventEncoder`, across all six Java services). Each names its members, and every member points back with `merged into <repo>#<id>`.

## Acceptance Criteria Check

| # | Criterion | Met? | Notes |
|---|-----------|------|-------|
| 1 | CDP log schema analysed, each piece of context mapped to a field | Partial | The mapping exists in #406, but the workspace review finds places where the guides teach the wrong field or key (`workspace#54`, `eventFields` key name) |
| 2 | The mapping lives in one language-neutral guide | Partial | The field rule is restated in 7 places (`workspace#51`) |
| 3 | House rules, skills and other guides point to the mapping guide | Partial | Several guides still state the rule themselves, and some statements are now untrue (workspace consistency items #40 to #47) |
| 4 | Node services carry context only in mapped fields | Partial | ins-administration puts support data in the wrong fields; ins-frontend's `idm-sign-in.js` writes the Defra ID `sessionId` into an indexed field; `user.id` source differs between frontends (`ins-frontend#114`) |
| 5 | Backends carry context only in mapped fields | No | plants-backend `GlobalExceptionHandler` logs the ticket's own refusal scenario with its context only in the error text (Critical `plants-backend#82`); ins-backend's organisation filtering misses most notification lines |
| 6 | Each service runs sample lines through `@defra/cdp-log-pipeline` | Partial | Every repo has the check, but CI does not run the `.github/scripts` unit tests (`animals-backend#148`), and several written lines (routing-proxy start-up, 5xx, manifest failure) never reach it |
| 7 | Equivalent services log consistently | No | Request and response lines carry the status code differently in animals and plants backends (Critical `plants-backend#88`); the frontends differ on save-fallback level (`animals-frontend#101`) and `user.id` source |
| 8 | IDs only, no personal or sensitive data | At risk | animals-backend handlers can still log raw request values (`animals-backend#164`); the ins-frontend `sessionId` above |
| 9 | Fields show in OpenSearch, none reach cdp-broken-logs | Not checkable | Needs each service deployed to a CDP environment |

## Test Coverage Assessment

- **Unit Tests:** Present, with gaps. Every repo adds ECS recorders and line assertions, but many rewritten lines have no test, and several tests cannot fail (tokenizer escapes, `plants-frontend#75`; run-check failure path, `animals-backend#149`).
- **Integration Tests:** Partial. The Java `EcsLoggingIT` suites prove the encoder end to end; the production logback config and the DEBUG request line are unproven (`animals-backend#180`).

## Configuration & Environment

- **New Environment Variables:** `LOG_FORMAT` (`ecs`) in the Node test configs; routing-proxy also sets `LOG_ENABLED` for the whole unit suite (`routing-proxy#24`).
- **Database Changes:** None.

## Risk Matrix

| Category | Risk Level |
|----------|------------|
| Correctness | Medium |
| Code Quality | Medium |
| Security | Medium |
| Test Coverage | Medium |

## Conclusion

The shape of the change is right and consistent at its core, but it does not yet meet AC 5 and AC 7, and AC 8 needs the two data-exposure items closed before merge. Fix the two Critical plants-backend items and the cross-repo owners first: each fixes one rule in every repo at once. The full lists are in each `review.<repo>.md`.
