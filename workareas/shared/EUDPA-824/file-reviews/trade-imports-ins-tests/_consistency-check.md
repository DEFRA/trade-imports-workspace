# Consistency Check: trade-imports-ins-tests

**Ticket:** EUDPA-824
**All repos in scope:** trade-imports-animals-frontend, trade-imports-ins-tests, trade-imports-workspace
**PR:** #166 | **Commit:** 1127caa

## Cross-Repo Pattern Analysis

| Pattern | Other Repos | This Repo | Status |
|---------|-------------|-----------|--------|
| Page size named `TRANSPORTERS_A_PAGE = 8` | frontend ✅ `list-view-model.js:16`; spec REQ-TRANSPORTER-011 "eight a page" ✅ | ✅ `domain/animals/constants/transporters.ts:29` | CONSISTENT |
| Paging link names "Next" / "Previous", with no " page" suffix because the copy sets custom text | frontend ✅ `copy.en.js` `transporters.pagination` | ✅ `page-objects/shared/govuk-pagination.ts:8,12` | CONSISTENT |
| E2E titles linked in workspace `coverage.json` | workspace ✅: all five paging titles in `tests/animals/e2e/pages/transporter.spec.ts` are linked (SCN-002-C, 002-D, 011-A, 011-C, 011-D) | ✅ | CONSISTENT |
| `@duplicated-in-frontend` tag on specs mirrored by fit specs | frontend fit has `paging the transporter list` and `… without JavaScript` describes | ✅ both new describes carry the tag | CONSISTENT |
| No-JS paging | frontend fit ✅ (3 tests) | ✅ 1 test (`moves to the next page on the server`) | CONSISTENT |
| Axe scan with pagination shown (SCN-006-B) | frontend fit ✅ | ❌ no a11y spec under `tests/animals/a11y` for the paged transporter list | EXPECTED: coverage links only the fit test, and the fit test proves it |

## Missing Changes

*None identified.* Every new scenario that needs the stack (011-A, 011-C, 011-D, 002-C, 002-D) has an e2e test linked from coverage. 011-B (eight or fewer, no pagination) is covered through the search case in `searches the transporters on every page and shows no paging links when eight or fewer match`. 011-E (out-of-range page) is unit-only, which is expected for a server clamp.

## Unique Changes

- `page-objects/shared/govuk-pagination.ts` is a new shared helper. `dashboard-page.ts` moves its inline locators onto it and `transporter-page.ts` uses it. A good use of reuse within this change.
- `addressBookCommercialTransporter` moves from a local in `transporter-added-via-address-book.spec.ts` into `domain/animals/constants/transporters.ts`, so the new paging spec and the address-book spec share it. Good promotion of a helper: the local copy is deleted.

## Naming and Reuse

| File:Line | Finding | Must | One way |
|-----------|---------|------|---------|
| `page-objects/shared/govuk-pagination.ts:3-13` vs `page-objects/shared/base-page.ts:105-115` | `BasePage` already owns the pagination locators (`pagination` by `navigation` role named "Pagination", and `nextPageLink` / `previousPageLink` named "Next page" / "Previous page"). The new module is a second mechanism beside it. It finds the same element by CSS `.govuk-pagination`, and two page objects override all three getters to use it. Pagination is one concept with two locator strategies, and the shared base class is left behind. | Extend the mechanism that exists: one place decides how pagination is found, and the "custom labels" case is a variation of it, not a parallel module. | Give `BasePage` a `paginationLinkNames` property, defaulting to `{ next: 'Next page', previous: 'Previous page' }`, that the getters read. `AnimalsDashboardPage` and `AnimalsTransporterPage` set it to `{ next: 'Next', previous: 'Previous' }`. Then delete `govuk-pagination.ts` and the six overrides. Keep the role-based `pagination` locator for every page. |

## Statements Made Untrue

| File:Line | Says | Now true | Must | One way |
|-----------|------|----------|------|---------|
| `tests/animals/e2e/pages/transporter.spec.ts:75` | Test title "saves a transporter ticked before the list was filtered to hide it" | The browser no longer hides rows. A search fetches a new results region from the server, and the tick travels in the `selected` field. | The title states the new behaviour. | "saves a transporter ticked before a search left it off the list" (matches the fit twin, frontend `transporters.fit.spec.js:668`) |

Searched `tests/`, `page-objects/`, `flows/`, `domain/`, `README.md` and `AGENTS.md` for `filtered to hide`, `hidden`, `in place`, `whole list`, `every transporter`, `.govuk-pagination` and `name: 'Next'`. The only stale hit is the title above. The dashboard page object's old inline locators are fully replaced.

## Verdict

**Status:** INCONSISTENCIES FOUND
**Issues:** 2 inconsistencies found
**Summary:** The ins-tests changes match the frontend and the spec on page size, labels and coverage links. But the new `govuk-pagination.ts` helper adds a second pagination locator mechanism beside `BasePage`'s, and one test title still describes the old in-page hiding.
