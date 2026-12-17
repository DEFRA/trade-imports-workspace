# Code Review: EUDPA-808

**Ticket:** Structured ECS logging across all services
**Reviewer:** Claude Code Agent
**Date:** 2026-12-08
**Last Updated:** 2026-12-17 (refresh, plus a check of the 10 December PR comments)
**Verdict:** NEEDS MORE WORK
**Notes:** AC 9 (fields show in OpenSearch, nothing in cdp-broken-logs) can only be checked after each service deploys. Workspace PRs #426 and #427 carry the EUDPA-808 key but are not structured-logging work.

## Summary
Most of the 10 December review is dealt with. Of its 1,152 rows, 780 are fixed. 71 are partly fixed and 16 are not done, though the author's reply calls many of them fixed. 120 were declined with a reason, and 165 are out of ticket, confirmed against origin/main. The refresh re-reviewed all 951 PR files at the current heads and found 136 open items after merging shared roots. Almost all are Major code-quality items in test support and Javadoc, copied across the twin services. One Critical is open, in plants-backend #11: a reference that does not exist logs only "Resource not found", with the reference in `error.message` and not in `event.reference`.

## Repositories Analyzed
| Repository | PR | Head reviewed | Files Changed | Verdict | Review |
|------------|-----|--------------|---------------|---------|--------|
| trade-imports-address-book | #42 | f6508f14fa7c888e9d4484c718372fcb1d0819a6 | 83 | NEEDS ATTENTION | [review.trade-imports-address-book.md](review.trade-imports-address-book.md) |
| trade-imports-animals-backend | #161 | 9bbe3e7c17153b7dcb6520a80535e46b0cfe2905 | 111 | NEEDS ATTENTION | [review.trade-imports-animals-backend.md](review.trade-imports-animals-backend.md) |
| trade-imports-animals-frontend | #539 | f66bd0c5a1dcb4eab696b43a3b5b842379a97cc9 | 110 | NEEDS ATTENTION | [review.trade-imports-animals-frontend.md](review.trade-imports-animals-frontend.md) |
| trade-imports-dynamics-gateway | #48 | 25c1c085a47e21aa4bd99074969669bc59373950 | 95 | NEEDS ATTENTION | [review.trade-imports-dynamics-gateway.md](review.trade-imports-dynamics-gateway.md) |
| trade-imports-ins-administration | #10 | be84287701bc39a8c9293a9aaf5e7a9c3854cf89 | 66 | NEEDS ATTENTION | [review.trade-imports-ins-administration.md](review.trade-imports-ins-administration.md) |
| trade-imports-ins-backend | #49 | b19c1faad76086f544199a18e5d76fa2d67328ef | 95 | NEEDS ATTENTION | [review.trade-imports-ins-backend.md](review.trade-imports-ins-backend.md) |
| trade-imports-ins-frontend | #135 | 3baee97bc15f1d65197638281ed81b21374dda81 | 93 | NEEDS ATTENTION | [review.trade-imports-ins-frontend.md](review.trade-imports-ins-frontend.md) |
| trade-imports-ins-tests | #184 | dd2dbbcf159ac79b5ae97c315672da6b31c28691 | 0 | SAFE | [review.trade-imports-ins-tests.md](review.trade-imports-ins-tests.md) |
| trade-imports-plants-backend | #34 | ad245a3f9da7e6041df67a80101b58ecb75bf3a7 | 82 | RISKY | [review.trade-imports-plants-backend.md](review.trade-imports-plants-backend.md) |
| trade-imports-plants-frontend | #191 | 4f196690c7e3e385430400780cbcec8896b30f7b | 84 | NEEDS ATTENTION | [review.trade-imports-plants-frontend.md](review.trade-imports-plants-frontend.md) |
| trade-imports-reference-data | #57 | d2d8105afad0cb2dbb4bde39da42841e11b9e935 | 70 | NEEDS ATTENTION | [review.trade-imports-reference-data.md](review.trade-imports-reference-data.md) |
| trade-imports-routing-proxy | #18 | bfa4291c74f90f10c08797c353282cfe78d51b1a | 25 | NEEDS ATTENTION | [review.trade-imports-routing-proxy.md](review.trade-imports-routing-proxy.md) |
| trade-imports-workspace | #406 | 5ecce3402fb7dbb05da8c3e7f840e85023efe25b | 34 | NEEDS ATTENTION | [review.trade-imports-workspace.md](review.trade-imports-workspace.md) |

## PR comment check (amieljemei, 10 December)
| Repository | Rows | Fixed | Partly fixed | Not done | Declined | Out of ticket |
|---|---|---|---|---|---|---|
| address-book #42 | 99 | 64 | 12 | 1 | 10 | 12 |
| animals-backend #161 | 184 | 127 | 14 | 2 | 18 | 23 |
| animals-frontend #539 | 105 | 59 | 5 | 1 | 6 | 34 |
| dynamics-gateway #48 | 113 | 79 | 11 | 3 | 7 | 13 |
| ins-administration #10 | 80 | 45 | 2 | 0 | 11 | 22 |
| ins-backend #49 | 116 | 70 | 8 | 0 | 18 | 20 |
| ins-frontend #135 | 114 | 86 | 3 | 0 | 13 | 12 |
| plants-backend #34 | 91 | 68 | 7 | 5 | 8 | 3 |
| plants-frontend #191 | 81 | 56 | 4 | 1 | 7 | 13 |
| reference-data #57 | 79 | 54 | 3 | 2 | 15 | 5 |
| routing-proxy #18 | 36 | 27 | 2 | 0 | 4 | 3 |
| workspace #406 | 54 | 45 | 0 | 1 | 3 | 5 |
| **Total** | **1,152** | **780** | **71** | **16** | **120** | **165** |

Workspace #427: findings #37, #38 and #39 are all not done. The head is unchanged since the review, and the author has not replied. Workspace #426 had no findings. The row-by-row detail, including every author claim that does not hold, is in `comment-check/<repo>.md`. Every Partly fixed and Not done row that is this ticket's code is now a ledger item whose issue starts "PR comment #".

## Acceptance Criteria Check
| # | Criterion | Met? | Notes |
|---|-----------|------|-------|
| 1 | CDP schema analysed; context mapped | Yes | `docs/best-practices/logging.md` |
| 2 | Mapping lives in one language-neutral guide | Yes | workspace `docs/best-practices/logging.md`. Its "What the Java check cannot see" section gets the encoder's nesting rule wrong: `server.address` is mapped but dropped on Java lines (workspace item) |
| 3 | House rules and other guides point at it; no fields outside the schema | Partial | Each Java AGENTS.md, FILE_REVIEWER.md, IMPLEMENTOR.md and the refactorer cheat sheet still give the throwable rule without its rethrow exception (owner workspace#18) |
| 4 | Frontends: context only in mapped fields | Partial | The `signInIdsFields` tenant half can never be reached (animals and plants). The transporter start line has no `user.id` (ins-frontend #16, a "no new data" decision) |
| 5 | Backends: context only in mapped fields | Partial | A plants not-found reference sits only in `error.message` (plants-backend #11, Critical; animals has the same gap). The ins-backend address-lookup, Entra and STS lines have no `event.category`, `event.action` or `event.outcome` (ins-backend #29) |
| 6 | Each service runs sample lines through `cdp-log-pipeline` | Yes | Every service, routing-proxy now included. The log check's own tests still do not run in CI, which the author declined |
| 7 | Equivalent services log the same event with the same message and fields | Partial | The Node "no value" rule differs (`definedOnly` against `isNamed`, owner animals-frontend#34). The routing-proxy and ins-administration manifest messages differ. The `eventFields` key names differ (deferred to EUDPA-912, but this ticket's code) |
| 8 | Users and orgs by ID only; no credentials | Yes | Parser and `URI.create` input now goes through `ExceptionWithoutInput` stand-ins in all six backends |
| 9 | Fields show in OpenSearch; none in `cdp-broken-logs` | Not in PRs | An environment check after deploy |

## Scope (other tickets kept out)
- Merges of origin/main, which bring in EUDPA-874, 875, 879, 802, 855, 817, 847, 176, 134 and Dependabot changes, are not reviewed.
- Commits that name EUDPA-808 but are not logging work, still in the net diff: animals-frontend a9cc4a35 (transporters fit-test wait) and plants-frontend 4738739 (start-server httpProxy test isolation). Each has a Minor item saying it belongs in its own PR. The animals-frontend cross-spawn audit and test-timeout commits (62eb6010, 2d0426b6, 07d78951) are not in any reviewed file's net diff.
- Workspace #406's three earlier non-logging commits are reverted. They live on as #426 and #427, which carry the EUDPA-808 key but are not structured-logging work.
- Rows deferred to EUDPA-909, 911 or 912 count as out of ticket only where the lines are identical on origin/main. Where this branch wrote the code, they are counted as Declined.

## Test Coverage Assessment
- **Unit Tests:** Present on every service. Many new items are about test truth: `LoggedLine` drops the level and keys, warning checks read a shared status list, and the duplicate-key assertions cannot fail.
- **Integration Tests:** Present on the Java backends (`EcsLoggingIT`, `ExternalCallRecorderIT`).

## Configuration & Environment
- **New Environment Variables:** None
- **Database Changes:** None

## Risk Matrix
| Category | Risk Level |
|----------|------------|
| Correctness | Low |
| Code Quality | Medium |
| Security | Low |
| Test Coverage | Medium |

## Conclusion
The ticket is close. The open work is plants-backend #11 (Critical), the two Discuss items (animals-backend #7 and plants-backend #9, each overtaken by a later decision), and 32 owner items that each fix one rule once across the twins. The author's reply overstates its fixes in places: every repo has some "fixed" claims that do not hold, listed in `comment-check/<repo>.md` under "Author claims that do not hold".
