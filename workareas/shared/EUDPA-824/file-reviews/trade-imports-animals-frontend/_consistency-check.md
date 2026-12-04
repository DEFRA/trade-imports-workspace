# Consistency Check: trade-imports-animals-frontend

**Ticket:** EUDPA-824
**All repos in scope:** trade-imports-animals-frontend, trade-imports-ins-tests, trade-imports-workspace
**PR:** #528 | **Commit:** 18c8ae5

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| Eight transporters a page (`TRANSPORTERS_A_PAGE = 8`) | ins-tests ✅ (`domain/animals/constants/transporters.ts:29`), workspace spec REQ-TRANSPORTER-011 ✅ | ✅ `list-view-model.js:16` | CONSISTENT |
| Paging labels "Previous" / "Next" | ins-tests ✅ (`govuk-pagination.ts` matches `'Next'`/`'Previous'` exact) | ✅ `copy.en.js` `transporters.pagination` | CONSISTENT |
| Results count copy `Showing X out of Y results` | — | ✅ same wording as the address pickers' `resultsCount` (`addresses/copy/copy.en.js:74`) | CONSISTENT |
| Signed-off page: `maturity: 'agreed'` on `transportersPage` | workspace spec keeps `**Maturity**: agreed` but drops `**Signed off**` from SCN-002-C, 002-D and adds 011-A..E, 006-B with none | ✅ `transport/page.js` still `maturity: 'agreed'` (unchanged) | INCONSISTENT (see workspace check) |
| Coverage links to renamed/deleted tests | workspace `coverage.json` ✅ relinked every renamed `transporter-filter.test.js` title and dropped the deleted `rows.test.js` search-text test | ✅ | CONSISTENT |
| New fit / unit test titles linked in coverage | workspace ✅ | ✅ every new title in the diff found verbatim in `coverage.json` | CONSISTENT |
| Paging helpers extracted to `shared/paging.js` | plants twin `trade-imports-plants-frontend` (not in scope) still holds its own `servedPageOf`, `paginationLinks`, `addressesOnPage` and inline clamp logging in `address-book-picker/pagination.js`, `render.js:85-94`, `picker-routes.js:18-30` | ✅ moved | INCONSISTENT (twin drift) |

## Missing Changes

*None identified* against the other two repos in scope: every behaviour the frontend adds has its spec requirement (REQ-TRANSPORTER-011, SCN-006-B) and an e2e counterpart in ins-tests.

## Unique Changes

- `shared/paging.js` gains `pageAskedForLoggingInvalid`, `servedPageLoggingClamp`, `pageCountOf`, `servedPageOf`, `itemsOnPage`, `pageHoldingFirst`, `paginationLinks`, and the party picker now calls them. Intentional: the ticket asks transporter paging to "share one way of paging" with EUDPA-827.
- The transporter list opens on the page holding the saved transporter (`pageToOpen`). The address pickers open on page 1 (`party-picker.controller.js:43-48`). Intentional: the ticket's AC asks for it on this page only.
- `transporter-filter.js` now fetches the server-rendered results region and swaps it in. No other component in `src/client/javascripts/components/` does this, and the address pickers have no client-side script. Intentional: the Tech Notes give "the filter asks the server for each new term" as one of the two options.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `transport/transporters/list-view-model.js:56-70` | `listHref` copies `resultsHref` in `addresses/party-picker/view-model/results-href.js:5-23` line for line: the same `URLSearchParams`, the same `page > FIRST_PAGE` rule, the same `selected` param and the same `withTrail(pagePath(...))` ending. The only difference is the search key, `search` here and `q` there. So the page-link rule has two owners in one repo. | One href builder for a paged picker list, used by both features. | Move `resultsHref` to `shared/` with the search key as a named option (`{ searchParam: 'search' }`), or settle on one key. Then delete `listHref`. |
| `transport/transporters/list-view-model.js:58` vs `party-picker/view-model/results-href.js:12` | One concept, the search term in a picker list's page link, has two query names: `search` on the transporter list and `q` on the address pickers. | One name for the search term across the paged lists, or a stated reason why they differ. | Settle on one key when the builder above is shared. The transporter form field is already `search`, so a rename touches the pickers' `q`. |
| `party-picker/view-model/pagination.js:1-14` | `pageCountOf` now names two functions in one repo: `shared/paging.js:60` `pageCountOf(foundCount, pageSize)` and the picker's `pageCountOf(addressesFoundCount)`. The picker imports the shared one under another name, `pageCountOf as pageCountFor`, to avoid the clash. | One name per function. | Have `view-model/index.js` call the shared `pageCountOf(found.length, ADDRESSES_A_PAGE)` and delete the picker's wrapper and alias. Or name the wrapper for what it fixes, e.g. `addressPageCountOf`. |
| `transport/fit/transporters.fit.spec.js:689`, `transport/transporters/transporters.controller.test.js:1832` (diff) | `TRANSPORTERS_A_PAGE = 8` is typed again in two test files instead of imported from `list-view-model.js`, where it is exported. The peer `addresses/fit/hub-picker.fit.spec.js:38` imports `ADDRESSES_A_PAGE` from its module. | Import the value from its home. | `import { TRANSPORTERS_A_PAGE } from '../transporters/list-view-model.js'` in both files, and delete the local constants. |
| `shared/paging.js` vs twin `trade-imports-plants-frontend` `address-book-picker/pagination.js`, `render.js:85-94`, `picker-routes.js:18-30` (on `origin/main`) | The paging rules (page clamp, page count, numbered items with ellipses, and the two "Address picker page is …" logs) now live in `shared/paging.js` here. The plants twin keeps its own copies. The code-quality rule says one owner, "mirrored in each twin repo". | The twin mirrors the shared paging module, in this change or in a follow-up ticket named in the PR. | Raise a plants follow-up that moves its picker onto a matching `shared/paging.js`. Plants is outside this ticket's scope, so a ticket is enough. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `transport/fit/transporters.fit.spec.js:641` | Test title "says so and hides the table when nothing matches" | The template no longer renders a table when nothing matches (`transporters.njk` `{% if transporterRows.length %}…{% else %}`). Nothing is hidden. | The title states the new behaviour. | "says so in place of the table when nothing matches" |
| `transport/fit/transporters.fit.spec.js:668` | Test title "saves the transporter ticked before the list was filtered to hide it" | Rows are no longer hidden in the page. The search fetches a new results region, and the tick travels in `selected`. | The title states the new behaviour. | "saves the transporter ticked before a search left it off the list" |
| `transport/fit/transporters.fit.spec.js:606` | Test title "shows a row hidden by the previous term when …" | No row is hidden. The previous term's results are replaced. | The title states the new behaviour. | "shows a transporter the previous term left off when a different term is typed after the search button is pressed" |

Searched for these terms outside the changed lines in `src/**`, `README.md`, `AGENTS.md`, and the repo's `*.md` docs: `shownCount`, `shownMessages`, `data-shown-messages`, `data-transporter-table`, `data-transporter-no-matches`, `data-search-text`, `searchText`, `transporters shown`, `filter(s) in place`, `hides rows`, `filtered out of view`, `already holds the whole list`, `needs no endpoint`, `servedPageOf`, `paginationLinks`, `addressesOnPage`, `paging.js`, `pagination.js`. The only hits left are the three test titles above, plus `searchTextOf` in `rows.js:26`, which still drives `matchingTransporters`, so it is correct.

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 8 inconsistencies found (1 cross-repo sign-off gap, 4 naming and reuse findings, 3 stale test titles), plus the plants twin drift to ticket
**Summary:** The frontend matches its spec and e2e counterparts, but `listHref` duplicates the address pickers' `resultsHref` under a different search key, `pageCountOf` now names two functions, the page size is typed again in two tests, the plants twin has not followed the paging extraction, and three fit titles still describe hiding rows.
