# Code Review: EUDPA-824

**Ticket:** Split the list on the Transporter details page into pages of 8
**Reviewer:** Claude Code Agent
**Date:** 2026-12-04
**Verdict:** FAIL
**Notes:** Before merge, a person must agree the changed and new transporter scenarios and date them `Signed off` (the page is `agreed`). Until then, keep all three PRs in draft.

## Summary
Paging, searching across every page, and carrying the chosen transporter are built in the frontend, the e2e suite and the spec. Most ACs are met. Two are broken: an invalid page number does not serve page 1 when a transporter is saved, and a choice made with JavaScript off is lost on a page change. The spec also changes a signed-off page without new sign-off dates, and the e2e paging tests depend on data that parallel tests share.

## Repositories Analyzed
| Repository | PR | Merge Commit | Files Changed | Verdict | Review |
|------------|-----|--------------|---------------|---------|--------|
| trade-imports-animals-frontend | #528 | 18c8ae5 (head) | 19 | RISKY | [review.trade-imports-animals-frontend.md](review.trade-imports-animals-frontend.md) |
| trade-imports-ins-tests | #166 | 1127caa (head) | 6 | RISKY | [review.trade-imports-ins-tests.md](review.trade-imports-ins-tests.md) |
| trade-imports-workspace | #381 | c0fc04a (head) | 2 | RISKY | [review.trade-imports-workspace.md](review.trade-imports-workspace.md) |

## Acceptance Criteria Check
| # | Criterion | Met? | Notes |
|---|-----------|------|-------|
| 1 | More than 8: first 8 shown with GOV.UK pagination, Next moves on | Yes | Controller, fit and e2e tests. The e2e tests are fragile under parallel data (ins-tests #18) |
| 2 | 8 or fewer: all shown, no pagination | Yes | |
| 3 | Search matches every transporter, starts at page 1, links keep the term | Yes | REQ-002 and REQ-011 both own the rule (workspace #6). One e2e test cannot tell page 1 from page 2 (ins-tests #12) |
| 4 | JS on: typing narrows across every page, paged at 8 from page 1 | Yes | Second fetch-and-swap mechanism beside multi-select-search (frontend #1) |
| 5 | Chosen transporter is the one saved after paging or searching | Partial | Lost with JavaScript off on a page change. The spec narrows 002-D to JavaScript on without anyone agreeing it (frontend #45, workspace #5, Critical) |
| 6 | Saved transporter: list opens at its page, radio checked | Yes | |
| 7 | Just added: first row of page 1, checked, under banner | Partial | Code and fit test meet it. SCN-007-A still says "the first row shown" (workspace #10) |
| 8 | Page below 1 / not a number → first page; above last → last | No | With a saved or `selected` transporter, an invalid page opens that transporter's page while the log says page 1 (frontend #42, Critical) |
| 9 | Paging and search work with JavaScript off | Partial | Paging and search work. The choice is not carried (see 5) |
| 10 | No serious or critical a11y violations with pagination shown | Yes | Fit a11y check with pagination shown |
| 11 | A person agreed the signed-off spec changes, with new Signed off dates | No | 8 contract scenarios have no Signed off line on an `agreed` page (workspace #3, Critical) |
| — | Spec and coverage represent the code | Partial | 011-C links JavaScript-on tests as JavaScript-off evidence (workspace #1, Critical). 002-C claims full on partial evidence (workspace #9) |

## Test Coverage Assessment
- **Unit Tests:** Present. Several titles claim more than their assertions prove. The invalid-page test misses the saved-transporter case.
- **Integration Tests:** Present (fit and e2e). The e2e tests share organisation data with parallel workers.

## Configuration & Environment
- **New Environment Variables:** None
- **Database Changes:** None

## Risk Matrix
| Category | Risk Level |
|----------|------------|
| Correctness | High |
| Code Quality | Medium |
| Security | Low |
| Test Coverage | Medium |

## Conclusion
Not ready to merge. Fix the invalid-page fallback and the JavaScript-off choice (or get the AC narrowed by agreement), make the e2e data per-test, and get the spec signed off. The rest are structure and naming findings: one way of paging shared with the party picker, one pagination locator in the page objects, and one home for the paging copy. Full lists are in each `review.{repo}.md`.
